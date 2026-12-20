import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarHeart,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Crosshair,
  Download,
  FilePlus2,
  FileSpreadsheet,
  GitFork,
  Hand,
  HelpCircle,
  Inbox,
  Menu,
  MousePointer2,
  Pencil,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Undo2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  FamilyTreeData,
  Gender,
  RoleMode,
  Suggestion,
  TitlePrefix,
  UnionStatus,
} from './types/family';
import { SAMPLE_FAMILY_DATA } from './data/sampleFamily';
import {
  buildPrintPages,
  composeTreeTitle,
  computeBranchThemes,
  computeGenerations,
  computeSelectionContext,
  computeTreeLayout,
  formatFullName,
  getUnionsForPerson,
  normalizeSearchName,
  setCompactCards,
  getStartFoldedUnionIds,
  BIG_FAMILY_SIZE,
} from './utils/lineage';
import {
  SavedFormDraft,
  clearFormDraft,
  cloneTree,
  dismissEncouragement,
  exportTreeJson,
  generateId,
  getEarnedEncouragement,
  incrementEncouragementAction,
  isValidTreeData,
  loadFormDraft,
  loadLastSelectedId,
  loadRoleMode,
  loadSuggestions,
  loadTreeData,
  sanitizeText,
  saveFormDraft,
  saveLastSelectedId,
  saveRoleMode,
  saveSuggestions,
  saveTreeData,
  trackEncouragementVisit,
  loadNamesOnly,
  saveNamesOnly,
  loadFoldedBranches,
  saveFoldedBranches,
  loadPreparedFor,
  savePreparedFor,
} from './utils/storage';
import { CanvasTool, TreeCanvas } from './components/TreeCanvas';
import { MemberDrawer } from './components/MemberDrawer';
import {
  AddChildrenModal,
  AddParentsModal,
  AddSpouseModal,
  ChildDraft,
  FeedbackModal,
  MemberFormModal,
  MemberFormPayload,
  PrintPreviewModal,
  SuggestionsModal,
} from './components/Modals';
import { PrintView } from './components/PrintView';
import { GuidePage } from './components/GuidePage';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { AvatarCircle } from './components/AvatarCircle';
import { SpreadsheetImportModal } from './components/SpreadsheetImportModal';
import { ApnaParivarLogo } from './components/ApnaParivarLogo';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { DownloadConfirmModal } from './components/DownloadConfirmModal';
import { QuickAddFromSearchModal, QuickConnectionMode } from './components/QuickAddFromSearchModal';
import { FamilyToolsModal } from './components/FamilyToolsModal';
import {
  clearGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogle,
  signOutGoogle,
} from './utils/googleAuth';
import { downloadFamilyTreePng } from './utils/pngExport';
import { downloadFamilyTreePdf } from './utils/pdfExport';
import { QuickStartModal } from './components/QuickStartModal';
import { MobileTreeView } from './components/MobileTreeView';
import { StarterTreeWizardModal } from './components/StarterTreeWizardModal';
import { MobileMenuDrawer } from './components/MobileMenuDrawer';

const DEFAULT_DOC_TITLE = 'ApnaParivar: Family Tree Maker — Free & Printable';

type ActiveModal =
  | { type: 'none' }
  | { type: 'createMember'; draft?: Record<string, unknown> }
  | { type: 'editMember'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addParents'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addSpouse'; personId: string; draft?: Record<string, unknown> }
  | { type: 'addChildren'; personId: string; draft?: Record<string, unknown> }
  | { type: 'printPreview'; scope: 'full' | 'direct' }
  | { type: 'downloadConfirm' }
  | { type: 'googleSheets' }
  | { type: 'quickAddSearch'; initialName: string }
  | { type: 'familyTools'; tab: 'relationship' | 'dates' }
  | { type: 'suggestions' }
  | { type: 'spreadsheetImport' }
  | { type: 'starterWizard' }
  | { type: 'feedback' };

export default function App() {
  const [data, setData] = useState<FamilyTreeData>(() => loadTreeData());
  const [past, setPast] = useState<FamilyTreeData[]>([]);
  const [future, setFuture] = useState<FamilyTreeData[]>([]);
  const [roleMode, setRoleMode] = useState<RoleMode>(() => loadRoleMode());
  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => loadSuggestions());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [directLineOnly, setDirectLineOnly] = useState(false);
  // Folded branches: reopen the way they were left; otherwise big families (60+) start at the top 3 generations
  const [collapsedUnionIds, setCollapsedUnionIds] = useState<Set<string>>(() => {
    const saved = loadFoldedBranches();
    if (saved) return new Set(saved.filter((id) => Boolean(data.unions[id])));
    return getStartFoldedUnionIds(data);
  });
  useEffect(() => {
    saveFoldedBranches(Array.from(collapsedUnionIds));
  }, [collapsedUnionIds]);
  const isBigFamily = Object.keys(data.people).length >= BIG_FAMILY_SIZE;
  // "Names only" compact chips: big families start with it on; the person's own choice is remembered
  const [namesOnlyChoice, setNamesOnlyChoice] = useState<boolean | null>(() => loadNamesOnly());
  const namesOnly = namesOnlyChoice ?? isBigFamily;
  setCompactCards(namesOnly);
  const [preparedFor, setPreparedFor] = useState<string>(() => loadPreparedFor());
  const [tool, setTool] = useState<CanvasTool>('select');
  const [showGuide, setShowGuide] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmResetInMenu, setConfirmResetInMenu] = useState(false);

  // Smooth skeleton transition overlay when switching View only <-> Edit Mode
  const [modeTransition, setModeTransition] = useState<'toEdit' | 'toView' | null>(null);

  // Unfinished draft resume banner ("Continue where you left off?")
  const [pendingResumeDraft, setPendingResumeDraft] = useState<SavedFormDraft | null>(() => loadFormDraft());
  const [pendingResumePersonId, setPendingResumePersonId] = useState<string | null>(() => {
    if (loadFormDraft()) return null;
    const lastId = loadLastSelectedId();
    return lastId && loadTreeData().people[lastId] ? lastId : null;
  });

  // Removed-person quick Undo notice
  const [removedToast, setRemovedToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: 'none' });
  const [printScope, setPrintScope] = useState<'full' | 'direct'>('full');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ personId: string | null; nonce: number } | null>(null);
  const [isViewOffCenter, setIsViewOffCenter] = useState(false);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [encouragementState, setEncouragementState] = useState(() => trackEncouragementVisit());
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [confirmBackupInMenu, setConfirmBackupInMenu] = useState(false);
  const [confirmBlankInMenu, setConfirmBlankInMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [highlightSignIn, setHighlightSignIn] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [installAppFn, setInstallAppFn] = useState<(() => void) | null>(null);
  const [showQuickStart, setShowQuickStart] = useState(() => {
    try {
      return !localStorage.getItem('family_tree_v1_quickstart_seen');
    } catch {
      return false;
    }
  });
  const [pulseSettingsBtn, setPulseSettingsBtn] = useState(false);
  const [showTapHint, setShowTapHint] = useState(() => {
    try {
      return !localStorage.getItem('family_tree_v1_tap_hint_seen');
    } catch {
      return true;
    }
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const removedTimerRef = useRef<number | null>(null);
  const modeTimerRef = useRef<number | null>(null);
  const signInHintTimerRef = useRef<number | null>(null);
  const allowingExitRef = useRef(false);
  const backGuardRef = useRef({
    showExitConfirm: false,
    hasModal: false,
    mobileMenuOpen: false,
    settingsOpen: false,
    showGuide: false,
    selectedId: null as string | null,
  });

  const isEditMode = roleMode === 'master';
  const peopleCount = Object.keys(data.people).length;
  const showDemoBanner = useMemo(
    () =>
      !googleUser &&
      Boolean(
        data.people['p_harish'] &&
          data.people['p_kamla'] &&
          data.treeTitle === SAMPLE_FAMILY_DATA.treeTitle
      ),
    [googleUser, data]
  );

  const showNotice = useCallback((msg: string) => {
    setSaveNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSaveNotice(null), 2800);
  }, []);

  const triggerHighlightSignIn = useCallback(() => {
    setHighlightSignIn(true);
    if (signInHintTimerRef.current) window.clearTimeout(signInHintTimerRef.current);
    signInHintTimerRef.current = window.setTimeout(() => setHighlightSignIn(false), 2800);
  }, []);

  // Auto-save every change safely on this device
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const res = saveTreeData(data);
    if (res.ok) {
      setSaveError(null);
      showNotice('Saved');
    } else {
      setSaveError(res.error || 'Could not save your changes right now.');
    }
  }, [data, showNotice]);

  useEffect(() => {
    saveRoleMode(roleMode);
  }, [roleMode]);

  useEffect(() => {
    saveSuggestions(suggestions);
  }, [suggestions]);

  useEffect(() => {
    saveLastSelectedId(selectedId);
    if (selectedId && showTapHint) {
      setShowTapHint(false);
      try {
        localStorage.setItem('family_tree_v1_tap_hint_seen', '1');
      } catch {
        // ignore
      }
    }
  }, [selectedId, showTapHint]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth((session) => {
      setGoogleUser(session?.user || null);
      setGoogleToken(session?.accessToken || null);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
        setConfirmResetInMenu(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [settingsOpen]);

  const dataRef = useRef(data);
  dataRef.current = data;

  const switchModeSmoothly = useCallback(
    (nextMode: RoleMode, afterSwitch?: () => void, customNotice?: string) => {
      if (modeTimerRef.current) window.clearTimeout(modeTimerRef.current);
      setModeTransition(nextMode === 'master' ? 'toEdit' : 'toView');
      modeTimerRef.current = window.setTimeout(() => {
        setRoleMode(nextMode);
        setModeTransition(null);
        // Always recenter neatly when switching between Edit Mode and View only
        if (!afterSwitch) {
          setRecenterNonce((n) => n + 1);
        }
        showNotice(
          customNotice || (nextMode === 'master' ? 'You are editing' : 'Switched to View only')
        );
        afterSwitch?.();
      }, 550);
    },
    [showNotice]
  );

  const ensureEditModeThen = useCallback(
    (action: () => void) => {
      if (roleMode === 'master') {
        action();
      } else {
        switchModeSmoothly('master', action, 'You are editing');
      }
    },
    [roleMode, switchModeSmoothly]
  );

  const commitChange = useCallback((updater: (draft: FamilyTreeData) => void) => {
    const prev = dataRef.current;
    const next = cloneTree(prev);
    updater(next);
    setPast((h) => [...h.slice(-24), prev]);
    setFuture([]);
    setData(next);
    setEncouragementState(incrementEncouragementAction());
  }, []);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [data, ...f.slice(0, 24)]);
    setData(previous);
    setRemovedToast(null);
    showNotice('Undid last change');
  }, [past, data, showNotice]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h.slice(-24), data]);
    setData(next);
    showNotice('Redid change');
  }, [future, data, showNotice]);

  const generations = useMemo(() => computeGenerations(data), [data]);
  const branchThemes = useMemo(
    () => computeBranchThemes(data, generations),
    [data, generations]
  );
  const selection = useMemo(
    () => computeSelectionContext(data, selectedId, generations),
    [data, selectedId, generations]
  );
  const layout = useMemo(
    () =>
      computeTreeLayout(
        data,
        generations,
        collapsedUnionIds,
        directLineOnly,
        selection,
        branchThemes
      ),
    [data, generations, collapsedUnionIds, directLineOnly, selection, branchThemes, namesOnly]
  );

  useEffect(() => {
    if (selectedId && !data.people[selectedId]) {
      setSelectedId(null);
      setDirectLineOnly(false);
    }
  }, [selectedId, data.people]);

  // Smart Search: strips Mr./Mrs./Miss/Late/Dr. and puts names STARTING with query first!
  const searchResults = useMemo(() => {
    const qRaw = searchQuery.trim().toLowerCase();
    if (!qRaw) return [];
    const q = normalizeSearchName(qRaw) || qRaw;
    const scored = Object.values(data.people)
      .map((p) => {
        const cleanName = normalizeSearchName(p.name);
        const firstWord = cleanName.split(' ')[0] || '';
        const nick = (p.nickname || '').toLowerCase();
        const city = (p.hometown || '').toLowerCase();
        const full = formatFullName(p).toLowerCase();
        let score = 0;
        if (firstWord.startsWith(q)) score = 100;
        else if (cleanName.startsWith(q)) score = 85;
        else if (cleanName.split(' ').some((w) => w.startsWith(q))) score = 70;
        else if (nick.startsWith(q)) score = 60;
        else if (qRaw === 'late' && p.isLate) score = 55;
        else if (cleanName.includes(q) || nick.includes(q) || city.includes(q) || full.includes(qRaw)) score = 35;
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
    return scored.slice(0, 10).map((x) => x.p);
  }, [data.people, searchQuery]);

  // Clicking a person smoothly zooms IN; clearing / Esc smoothly zooms back OUT to fit!
  const focusPerson = useCallback((personId: string | null) => {
    setSelectedId(personId);
    setFocusRequest({ personId, nonce: Date.now() });
    if (!personId) setDirectLineOnly(false);
  }, []);

  const handleSelectSearch = (personId: string) => {
    setSearchOpen(false);
    setSearchQuery('');
    setShowGuide(false);
    // Open only the folded branches on this person's line so they become visible
    setCollapsedUnionIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      let cur: FamilyTreeData['people'][string] | undefined = data.people[personId];
      // Married into the family: follow their spouse's line instead
      if (cur && !cur.parentUnionId) {
        const spouseUnion = Object.values(data.unions).find((u) => u.partnerIds.includes(personId));
        const spouseId = spouseUnion?.partnerIds.find((pid) => pid !== personId);
        if (spouseId && data.people[spouseId]) cur = data.people[spouseId];
      }
      let guard = 0;
      while (cur && cur.parentUnionId && guard++ < 60) {
        next.delete(cur.parentUnionId);
        const parentId: string | undefined = data.unions[cur.parentUnionId]?.partnerIds.find((pid) => data.people[pid]?.parentUnionId)
          || data.unions[cur.parentUnionId]?.partnerIds[0];
        cur = parentId ? data.people[parentId] : undefined;
      }
      return next;
    });
    focusPerson(personId);
  };

  // Global keyboard shortcuts (disabled while typing in fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (showExitConfirm) {
          setShowExitConfirm(false);
        } else if (activeModal.type !== 'none') {
          // ModalFrame handles its own Esc (including Discard guard!)
          return;
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
          setConfirmResetInMenu(false);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (showGuide) {
          setShowGuide(false);
        } else if (selectedId) {
          focusPerson(null);
        }
        return;
      }

      if (isTyping) return;

      const key = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        setShowGuide(false);
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (key === 'v') {
          setTool('select');
          return;
        }
        if (key === 'h') {
          setTool('hand');
          return;
        }
      }

      if (isEditMode && (e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (isEditMode && (e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExitConfirm, activeModal.type, mobileMenuOpen, settingsOpen, searchOpen, showGuide, selectedId, isEditMode, handleUndo, handleRedo, focusPerson]);

  // Keep latest UI overlay state accessible inside our single popstate guard listener
  useEffect(() => {
    backGuardRef.current = {
      showExitConfirm,
      hasModal: activeModal.type !== 'none',
      mobileMenuOpen,
      settingsOpen,
      showGuide,
      selectedId,
    };
  }, [showExitConfirm, activeModal.type, mobileMenuOpen, settingsOpen, showGuide, selectedId]);

  // Smart phone Back button guard: close overlays step-by-step, then ask before exiting
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const state = window.history.state as { apnaParivarGuard?: boolean } | null;
    if (!state?.apnaParivarGuard) {
      window.history.pushState({ apnaParivarGuard: true }, '');
    }

    const onPopState = () => {
      if (allowingExitRef.current) return;
      const snap = backGuardRef.current;

      if (snap.showExitConfirm) {
        setShowExitConfirm(false);
      } else if (snap.hasModal) {
        setActiveModal({ type: 'none' });
      } else if (snap.mobileMenuOpen) {
        setMobileMenuOpen(false);
      } else if (snap.settingsOpen) {
        setSettingsOpen(false);
        setConfirmResetInMenu(false);
      } else if (snap.showGuide) {
        setShowGuide(false);
      } else if (snap.selectedId) {
        focusPerson(null);
      } else {
        setShowExitConfirm(true);
      }

      window.history.pushState({ apnaParivarGuard: true }, '');
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (signInHintTimerRef.current) window.clearTimeout(signInHintTimerRef.current);
    };
  }, [focusPerson]);

  // Synchronous print call (no 120ms delay that browsers block!)
  const triggerPrintNow = useCallback(
    (scope: 'full' | 'direct') => {
      setPrintScope(scope);
      const { pdfTitle } = buildPrintPages(data, generations, selection, scope);
      const prevTitle = document.title;
      document.title = pdfTitle;

      const restoreTitle = () => {
        document.title = prevTitle || DEFAULT_DOC_TITLE;
        window.removeEventListener('afterprint', restoreTitle);
      };
      window.addEventListener('afterprint', restoreTitle);
      window.print();
      window.setTimeout(restoreTitle, 1800);
    },
    [data, generations, selection]
  );

  const openPrintPreview = useCallback(
    (scope: 'full' | 'direct') => {
      setPrintScope(scope);
      setActiveModal({ type: 'printPreview', scope });
    },
    []
  );

  // Save unfinished form drafts safely on this device
  const handleSaveDraft = useCallback(
    (
      modalType: SavedFormDraft['modalType'],
      personId: string | undefined,
      values: Record<string, unknown>
    ) => {
      saveFormDraft({
        modalType,
        personId,
        values,
        savedAt: new Date().toISOString(),
      });
    },
    []
  );

  const handleResumeDraft = () => {
    if (pendingResumeDraft) {
      const d = pendingResumeDraft;
      setPendingResumeDraft(null);
      ensureEditModeThen(() => {
        if (d.modalType === 'createMember') {
          setActiveModal({ type: 'createMember', draft: d.values });
        } else if (d.personId && dataRef.current.people[d.personId]) {
          focusPerson(d.personId);
          setActiveModal({ type: d.modalType, personId: d.personId, draft: d.values } as ActiveModal);
        } else {
          clearFormDraft();
        }
      });
      return;
    }
    if (pendingResumePersonId && data.people[pendingResumePersonId]) {
      const id = pendingResumePersonId;
      setPendingResumePersonId(null);
      focusPerson(id);
    }
  };

  // Mutations
  const handleRenameTreeTitle = (nextTitle: string) => {
    const clean = composeTreeTitle(sanitizeText(nextTitle, 60));
    if (clean === dataRef.current.treeTitle) return;
    commitChange((draft) => {
      draft.treeTitle = clean;
    });
  };

  const handleQuickUpdatePhoto = (personId: string, dataUrl: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.photoUrl = dataUrl;
      });
      showNotice('Photo updated');
    });
  };

  const handleQuickUpdateCover = (personId: string, dataUrl: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.coverUrl = dataUrl;
      });
      showNotice('Cover photo updated');
    });
  };

  const handleQuickRename = (personId: string, nextName: string) => {
    ensureEditModeThen(() => {
      commitChange((draft) => {
        const p = draft.people[personId];
        if (!p) return;
        p.name = nextName;
      });
      showNotice('Name updated');
    });
  };

  const handleCreateMember = (payload: MemberFormPayload) => {
    const newId = generateId('p');
    commitChange((draft) => {
      draft.people[newId] = {
        id: newId,
        ...payload,
        nameHi: '',
        album: [],
        parentUnionId: null,
        birthOrder: Object.keys(draft.people).length,
      };
    });
    setActiveModal({ type: 'none' });
    window.setTimeout(() => focusPerson(newId), 80);
  };

  const handleEditMember = (personId: string, payload: MemberFormPayload) => {
    commitChange((draft) => {
      const existing = draft.people[personId];
      if (!existing) return;
      draft.people[personId] = {
        ...existing,
        ...payload,
      };
    });
    setActiveModal({ type: 'none' });
  };

  const handleAddParents = (
    childId: string,
    payload: { fatherName: string; fatherLate: boolean; motherName: string; motherLate: boolean }
  ) => {
    commitChange((draft) => {
      const child = draft.people[childId];
      if (!child || child.parentUnionId) return;
      const partnerIds: string[] = [];
      if (payload.fatherName) {
        const fid = generateId('p');
        draft.people[fid] = {
          id: fid,
          title: 'Mr.',
          name: payload.fatherName,
          nameHi: '',
          nickname: '',
          gender: 'male',
          isLate: payload.fatherLate,
          maritalStatus: payload.motherName ? 'married' : 'widowed',
          album: [],
          parentUnionId: null,
          birthOrder: 0,
        };
        partnerIds.push(fid);
      }
      if (payload.motherName) {
        const mid = generateId('p');
        draft.people[mid] = {
          id: mid,
          title: 'Mrs.',
          name: payload.motherName,
          nameHi: '',
          nickname: '',
          gender: 'female',
          isLate: payload.motherLate,
          maritalStatus: payload.fatherName ? 'married' : 'widowed',
          album: [],
          parentUnionId: null,
          birthOrder: 0,
        };
        partnerIds.push(mid);
      }
      const unionId = generateId('u');
      draft.unions[unionId] = {
        id: unionId,
        partnerIds,
        order: 1,
        status: payload.fatherLate || payload.motherLate ? 'widowed' : 'active',
        childrenIds: [childId],
      };
      child.parentUnionId = unionId;
    });
    setActiveModal({ type: 'none' });
    setFocusRequest({ personId: null, nonce: Date.now() });
    showNotice('Parents added');
  };

  const handleAddSpouse = (
    targetId: string,
    payload: {
      title: TitlePrefix;
      name: string;
      nickname: string;
      gender: Gender;
      isLate: boolean;
      deathYear: string;
      prevUnionStatus?: UnionStatus;
    }
  ) => {
    commitChange((draft) => {
      const target = draft.people[targetId];
      if (!target) return;
      const existingUnions = getUnionsForPerson(draft, targetId);
      if (existingUnions.length >= 2) return;

      const spouseId = generateId('p');
      const unionId = generateId('u');
      const nextOrder: 1 | 2 = existingUnions.length === 0 ? 1 : 2;

      if (existingUnions.length === 1 && payload.prevUnionStatus) {
        draft.unions[existingUnions[0].id].status = payload.prevUnionStatus;
      }

      draft.people[spouseId] = {
        id: spouseId,
        title: payload.title,
        name: payload.name,
        nameHi: '',
        nickname: payload.nickname,
        gender: payload.gender,
        isLate: payload.isLate,
        deathYear: payload.deathYear,
        maritalStatus: payload.prevUnionStatus === 'widowed' ? 'widowed' : 'married',
        album: [],
        parentUnionId: null,
        birthOrder: 0,
      };

      draft.unions[unionId] = {
        id: unionId,
        partnerIds: [targetId, spouseId],
        order: nextOrder,
        status: payload.isLate ? 'widowed' : 'active',
        childrenIds: [],
      };

      draft.people[targetId].maritalStatus = nextOrder === 2 ? 'married_twice' : 'married';
    });
    setActiveModal({ type: 'none' });
    showNotice('Spouse added');
  };

  const handleAddChildren = (parentPersonId: string, targetUnionId: string | null, children: ChildDraft[]) => {
    let resolvedUnionId = targetUnionId;
    commitChange((draft) => {
      let unionId = targetUnionId;
      if (!unionId || !draft.unions[unionId]) {
        unionId = generateId('u');
        draft.unions[unionId] = {
          id: unionId,
          partnerIds: [parentPersonId],
          order: 1,
          status: 'active',
          childrenIds: [],
        };
      }
      resolvedUnionId = unionId;
      const union = draft.unions[unionId];
      const baseIndex = union.childrenIds.length;

      children.forEach((child, idx) => {
        const cid = generateId('p');
        const fullName = [child.firstName, child.lastName].filter(Boolean).join(' ');
        draft.people[cid] = {
          id: cid,
          title: child.title,
          name: fullName,
          nameHi: '',
          nickname: child.nickname,
          gender: child.gender,
          isLate: false,
          maritalStatus: 'unmarried',
          album: [],
          parentUnionId: unionId,
          birthOrder: baseIndex + idx,
        };
        union.childrenIds.push(cid);
      });
    });
    if (resolvedUnionId) {
      const idToExpand = resolvedUnionId;
      setCollapsedUnionIds((prev) => {
        if (!prev.has(idToExpand)) return prev;
        const next = new Set(prev);
        next.delete(idToExpand);
        return next;
      });
    }
    setActiveModal({ type: 'none' });
    showNotice(`Added ${children.length} ${children.length === 1 ? 'child' : 'children'}`);
  };

  const handleDuplicateSibling = (personId: string) => {
    const source = dataRef.current.people[personId];
    if (!source) return;
    const newId = generateId('p');
    const nameParts = source.name.trim().split(/\s+/);
    const copiedName = nameParts.length >= 2 ? nameParts[nameParts.length - 1] : `Copy of ${source.name}`;

    commitChange((draft) => {
      const src = draft.people[personId];
      if (!src) return;
      draft.people[newId] = {
        id: newId,
        title: src.title,
        name: copiedName,
        nameHi: '',
        nickname: '',
        gender: src.gender,
        isLate: false,
        birthDate: '',
        deathYear: '',
        maritalStatus: 'unmarried',
        hometown: src.hometown || '',
        notes: '',
        photoUrl: undefined,
        album: [],
        parentUnionId: src.parentUnionId,
        birthOrder: src.birthOrder + 1,
      };
      if (src.parentUnionId && draft.unions[src.parentUnionId]) {
        const union = draft.unions[src.parentUnionId];
        const idx = union.childrenIds.indexOf(personId);
        if (idx >= 0) union.childrenIds.splice(idx + 1, 0, newId);
        else union.childrenIds.push(newId);
        union.childrenIds.forEach((cid, i) => {
          if (draft.people[cid]) draft.people[cid].birthOrder = i;
        });
      }
    });

    if (source.parentUnionId) {
      const unionToExpand = source.parentUnionId;
      setCollapsedUnionIds((prev) => {
        if (!prev.has(unionToExpand)) return prev;
        const next = new Set(prev);
        next.delete(unionToExpand);
        return next;
      });
    }

    setSelectedId(newId);
    setActiveModal({ type: 'editMember', personId: newId });
    showNotice('Copied — just type their first name');
  };

  const handleDeletePerson = (personId: string) => {
    const removedName = dataRef.current.people[personId]
      ? formatFullName(dataRef.current.people[personId])
      : 'Person';
    commitChange((draft) => {
      const target = draft.people[personId];
      if (!target) return;
      if (target.parentUnionId && draft.unions[target.parentUnionId]) {
        draft.unions[target.parentUnionId].childrenIds = draft.unions[
          target.parentUnionId
        ].childrenIds.filter((id) => id !== personId);
      }
      for (const u of Object.values(draft.unions)) {
        if (u.partnerIds.includes(personId)) {
          u.partnerIds = u.partnerIds.filter((id) => id !== personId);
          if (u.partnerIds.length === 0 && u.childrenIds.length === 0) {
            delete draft.unions[u.id];
          }
        }
      }
      delete draft.people[personId];
    });
    focusPerson(null);
    setRemovedToast(removedName);
    if (removedTimerRef.current) window.clearTimeout(removedTimerRef.current);
    removedTimerRef.current = window.setTimeout(() => setRemovedToast(null), 6500);
  };

  const handleAddAlbumPhoto = (personId: string, dataUrl: string, caption: string, year: string) => {
    commitChange((draft) => {
      const p = draft.people[personId];
      if (!p) return;
      p.album.push({ id: generateId('ph'), dataUrl, caption, year });
    });
  };

  const handleRemoveAlbumPhoto = (personId: string, photoId: string) => {
    commitChange((draft) => {
      const p = draft.people[personId];
      if (!p) return;
      p.album = p.album.filter((item) => item.id !== photoId);
    });
  };

  const handleSubmitSuggestion = (personId: string, author: string, message: string) => {
    const p = data.people[personId];
    if (!p) return;
    const item: Suggestion = {
      id: generateId('sug'),
      personId,
      personName: formatFullName(p),
      author,
      message,
      createdAt: new Date().toISOString(),
      status: 'open',
    };
    setSuggestions((prev) => [item, ...prev]);
  };

  const handleApproveSuggestion = (id: string) => {
    const found = suggestions.find((s) => s.id === id);
    if (!found) return;
    commitChange((draft) => {
      const p = draft.people[found.personId];
      if (p) {
        const line = `${found.message} (noted by ${found.author})`;
        p.notes = p.notes ? `${p.notes}\n${line}` : line;
      }
    });
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'approved' } : s)));
  };

  const handleDismissSuggestion = (id: string) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'dismissed' } : s)));
  };

  const handleImportTree = async (file: File) => {
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidTreeData(parsed)) {
        setSaveError('This file does not look like a saved copy from this app.');
        return;
      }
      setPast((h) => [...h.slice(-24), data]);
      setFuture([]);
      setData(parsed);
      focusPerson(null);
      setSaveError(null);
      showNotice('Saved copy restored');
    } catch {
      setSaveError('Could not open that file. Only use a backup file downloaded from this app.');
    }
  };

  const handleImportSpreadsheetTree = (nextTree: FamilyTreeData) => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(nextTree);
    setCollapsedUnionIds(getStartFoldedUnionIds(nextTree));
    focusPerson(null);
    setSaveError(null);
    if (roleMode !== 'master') {
      setRoleMode('master');
    }
    showNotice('Spreadsheet imported — Undo anytime');
  };

  const handleCreateStarterTree = (nextTree: FamilyTreeData) => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(nextTree);
    setCollapsedUnionIds(new Set());
    focusPerson(null);
    setSaveError(null);
    setRoleMode('master');
    setRecenterNonce((n) => n + 1);
    setActiveModal({ type: 'none' });
    showNotice('Starter tree created — tap + to add more!');
  };

  const handleMakeOwnCopy = () => {
    exportTreeJson({
      ...cloneTree(data),
      treeTitle: `${data.treeTitle} Copy`,
    });
    showNotice('Editable backup copy downloaded');
  };

  const handleQuickAddFromSearch = (payload: {
    name: string;
    title: TitlePrefix;
    gender: Gender;
    nickname: string;
    connection: QuickConnectionMode;
    targetId: string;
  }) => {
    const newId = generateId('p');
    commitChange((draft) => {
      draft.people[newId] = {
        id: newId,
        title: payload.title,
        name: payload.name,
        nameHi: '',
        nickname: payload.nickname,
        gender: payload.gender,
        isLate: false,
        maritalStatus: payload.connection === 'spouseOf' ? 'married' : 'unmarried',
        album: [],
        parentUnionId: null,
        birthOrder: Object.keys(draft.people).length,
      };

      if (payload.connection === 'childOfUnion' && payload.targetId && draft.unions[payload.targetId]) {
        const union = draft.unions[payload.targetId];
        union.childrenIds.push(newId);
        draft.people[newId].parentUnionId = union.id;
        draft.people[newId].birthOrder = union.childrenIds.length - 1;
      } else if (payload.connection === 'spouseOf' && payload.targetId && draft.people[payload.targetId]) {
        const uid = generateId('u');
        const existingUnions = getUnionsForPerson(draft, payload.targetId);
        draft.unions[uid] = {
          id: uid,
          partnerIds: [payload.targetId, newId],
          order: existingUnions.length >= 1 ? 2 : 1,
          status: 'active',
          childrenIds: [],
        };
        draft.people[payload.targetId].maritalStatus = existingUnions.length >= 1 ? 'married_twice' : 'married';
      } else if (payload.connection === 'parentOf' && payload.targetId && draft.people[payload.targetId]) {
        const child = draft.people[payload.targetId];
        if (!child.parentUnionId) {
          const uid = generateId('u');
          draft.unions[uid] = {
            id: uid,
            partnerIds: [newId],
            order: 1,
            status: 'active',
            childrenIds: [child.id],
          };
          child.parentUnionId = uid;
        }
      }
    });
    setActiveModal({ type: 'none' });
    setSearchQuery('');
    setSearchOpen(false);
    window.setTimeout(() => focusPerson(newId), 100);
    showNotice(`Added ${payload.name} — Undo anytime`);
  };

  const handleShareApp = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: 'ApnaParivar: Family Tree Maker',
      text: 'Build, explore, and print your family tree easily with ApnaParivar (free & private)!',
      url: shareUrl,
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showNotice('Link copied — paste anywhere to share!');
    } catch {
      showNotice('Copy the link from your browser address bar to share');
    }
  };

  const handleResetSample = () => {
    setPast((h) => [...h.slice(-24), data]);
    setFuture([]);
    setData(cloneTree(SAMPLE_FAMILY_DATA));
    setCollapsedUnionIds(new Set());
    focusPerson(null);
    showNotice('Example family restored');
  };

  const toggleCollapse = (unionId: string) => {
    setCollapsedUnionIds((prev) => {
      const next = new Set(prev);
      if (next.has(unionId)) next.delete(unionId);
      else next.add(unionId);
      return next;
    });
  };

  const openSuggestionsCount = suggestions.filter((s) => s.status === 'open').length;
  const encouragement = getEarnedEncouragement(encouragementState);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#1C1917]">
      {/* Hidden file input for Restore Saved Copy */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImportTree(file);
          if (uploadInputRef.current) uploadInputRef.current.value = '';
        }}
      />

      {/* Smooth 550ms Skeleton Loading Overlay when switching View only <-> Edit Mode */}
      {modeTransition && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 bg-[#F7F7F5]/92 backdrop-blur-[3px] flex flex-col items-center justify-center gap-6 px-6 smooth-500 no-print"
        >
          <p className="font-display text-xl font-semibold text-[#14532D]">
            {modeTransition === 'toEdit' ? 'Switching to Edit Mode...' : 'Switching to View only...'}
          </p>
          <div className="flex flex-col items-center gap-5 w-full max-w-md">
            <div className="flex gap-4">
              <div className="w-28 h-28 rounded-2xl skeleton-shimmer" />
              <div className="w-28 h-28 rounded-2xl skeleton-shimmer" />
            </div>
            <div className="w-40 h-1 rounded-full skeleton-shimmer" />
            <div className="flex gap-3">
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
              <div className="w-24 h-24 rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      )}

      {showGuide ? (
        <GuidePage onBack={() => setShowGuide(false)} />
      ) : (
        <>
          {/* Desktop Interactive Dot-Grid Canvas (>= 768px) */}
          <div className="hidden md:block">
            <TreeCanvas
              data={data}
              layout={layout}
              selection={selection}
              branchThemes={branchThemes}
              collapsedUnionIds={collapsedUnionIds}
              tool={tool}
              isEditMode={isEditMode}
              onRenameTreeTitle={handleRenameTreeTitle}
              onSelectPerson={(id) => focusPerson(id)}
              onQuickAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
              onQuickAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
              onQuickAddSibling={(id) => ensureEditModeThen(() => handleDuplicateSibling(id))}
              onQuickAddChild={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
              onToggleCollapse={toggleCollapse}
              onOpenBranch={(unionId) => {
                // Open this branch and every folded branch below it in one click
                setCollapsedUnionIds((prev) => {
                  const next = new Set(prev);
                  const queue = [unionId];
                  let guard = 0;
                  while (queue.length && guard++ < 5000) {
                    const uid = queue.shift()!;
                    next.delete(uid);
                    for (const cid of data.unions[uid]?.childrenIds || []) {
                      for (const u of Object.values(data.unions)) {
                        if (u.partnerIds.includes(cid)) queue.push(u.id);
                      }
                    }
                  }
                  return next;
                });
              }}
              onOpenGuide={() => setShowGuide(true)}
              namesOnly={namesOnly}
              onToggleNamesOnly={() => {
                saveNamesOnly(!namesOnly);
                setNamesOnlyChoice(!namesOnly);
              }}
              onRenameSubtitle={(text) => {
                const clean = sanitizeText(text, 120);
                if (clean === (dataRef.current.treeSubtitle || '')) return;
                commitChange((draft) => {
                  draft.treeSubtitle = clean || undefined;
                });
              }}
              onOpenAllBranches={isBigFamily ? () => setCollapsedUnionIds(new Set()) : undefined}
              onFoldBackBranches={isBigFamily ? () => setCollapsedUnionIds(getStartFoldedUnionIds(data)) : undefined}
              onOffCenterChange={setIsViewOffCenter}
              recenterNonce={recenterNonce}
              focusRequestId={focusRequest}
            />

            {/* Calm Centered Empty-Tree Welcome Card on Desktop */}
            {peopleCount === 0 && (
              <div className="fixed inset-0 z-10 flex items-center justify-center p-6 pointer-events-none no-print">
                <div className="pointer-events-auto w-full max-w-sm bg-white/96 backdrop-blur-[6px] rounded-3xl border border-[#E5E5E0] shadow-xl p-6 text-center space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                    Your family tree is empty
                  </h2>
                  <p className="text-xs text-[#66635E] leading-relaxed">
                    Start fresh by adding yourself or a grandparent, or fill our Excel template to load everyone at once.
                  </p>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal({ type: 'starterWizard' })}
                      className="w-full min-h-[44px] rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Start 3-Step Family Wizard
                    </button>
                    <button
                      type="button"
                      onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                      className="w-full min-h-[42px] rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F7F7F4] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Add First Person Manually
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModal({ type: 'spreadsheetImport' })}
                      className="w-full min-h-[42px] rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F7F7F4] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
                      Upload Spreadsheet (.csv)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Razor-thin soft-yellow Demo Data strip on Desktop + Mobile when viewing sample data signed out */}
          {showDemoBanner && (
            <button
              type="button"
              onClick={() => {
                triggerHighlightSignIn();
                if (typeof window !== 'undefined' && window.innerWidth < 768) {
                  setMobileMenuOpen(true);
                } else {
                  setActiveModal({ type: 'googleSheets' });
                }
              }}
              className="no-print fixed top-0 left-0 right-0 z-40 h-6 bg-[#FEF3C7] border-b border-[#FDE68A] text-[#92400E] text-[10.5px] font-medium flex items-center justify-center px-3 truncate cursor-pointer"
              title="Tap to sign in or replace with your own family tree"
            >
              <span className="md:hidden truncate">Demo data · Tap ☰ to sign in or start yours</span>
              <span className="hidden md:inline truncate">
                Viewing demo family data · Click Edit Mode or Connect Google Sheets to add your own
              </span>
            </button>
          )}

          {/* Purpose-Built Mobile Vertical Family Thread Layout (< 768px) */}
          <MobileTreeView
            data={data}
            generations={generations}
            selection={selection}
            isEditMode={isEditMode}
            showDemoBanner={showDemoBanner}
            onSelectPerson={(id) => focusPerson(id)}
            onQuickAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
            onQuickAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
            onQuickAddChild={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
            onStartBlankAdd={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
            onOpenSpreadsheet={() => setActiveModal({ type: 'spreadsheetImport' })}
          />

          {/* Solid Opaque Single-Row Mobile Top Bar (< 768px): flush with sticky generation chips */}
          <div
            className={`no-print md:hidden fixed left-0 right-0 z-30 flex items-center gap-2 px-3 pt-2 pb-2 select-none smooth-500 ${
              isEditMode ? 'bg-[#EFECE5]' : 'bg-[#F7F7F5]'
            } ${showDemoBanner ? 'top-6' : 'top-0'}`}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="floating-pill w-11 h-11 rounded-full flex items-center justify-center text-[#1C1917] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <div className="floating-pill rounded-full flex items-center px-3.5 h-11">
                <Search className="w-4 h-4 text-[#66635E] shrink-0 mr-2" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (searchResults.length > 0) {
                        handleSelectSearch(searchResults[0].id);
                      } else if (searchQuery.trim().length > 0) {
                        const typed = searchQuery.trim();
                        setSearchOpen(false);
                        ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                      }
                      (e.currentTarget as HTMLInputElement).blur();
                    }
                  }}
                  placeholder="Search name, nickname..."
                  aria-label="Search family members"
                  className="w-full bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#8C8276] focus:outline-none select-text"
                />
              </div>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="floating-pill absolute left-0 right-0 top-[50px] rounded-2xl overflow-hidden shadow-xl z-40">
                  {searchResults.length === 0 ? (
                    <div className="p-3.5 space-y-2.5 text-center">
                      <p className="text-xs text-[#66635E]">
                        No one named <strong className="text-[#1C1917]">“{searchQuery.trim()}”</strong> found.
                      </p>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const typed = searchQuery.trim();
                          setSearchOpen(false);
                          ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                        }}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add “{searchQuery.trim()}” to the tree
                      </button>
                    </div>
                  ) : (
                    <ul role="listbox" className="divide-y divide-[#F4F0E8] max-h-72 overflow-y-auto p-1.5">
                      {searchResults.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectSearch(p.id)}
                            className="w-full min-h-[48px] px-3 py-1.5 rounded-xl text-left hover:bg-[#F2F8F4] flex items-center gap-2.5 cursor-pointer"
                          >
                            <AvatarCircle person={p} size="xs" />
                            <span className="min-w-0 flex-1">
                              <span className="text-[13px] font-medium text-[#1C1917] flex items-center gap-1.5 truncate">
                                {p.isLate && (
                                  <span
                                    className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="truncate">{formatFullName(p)}</span>
                              </span>
                              {(p.nickname || p.hometown) && (
                                <span className="block text-[11px] text-[#78746E] truncate">
                                  {p.nickname ? `“${p.nickname}”` : ''}
                                  {p.nickname && p.hometown ? ' · ' : ''}
                                  {p.hometown || ''}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Floating Bottom Bar (< 768px): Balanced Download/Print (left) + Edit Mode (right) */}
          <div className="no-print md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 select-none">
            {removedToast && (
              <div className="floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#1C1917] flex items-center gap-2 shadow-md whitespace-nowrap">
                <span>Removed {removedToast}</span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="px-2.5 py-0.5 rounded-full bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Undo
                </button>
              </div>
            )}

            {saveNotice && !removedToast && (
              <div className="floating-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-[#14532D] inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}

            <div className="floating-pill rounded-full h-12 px-2 flex items-center gap-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => setActiveModal({ type: 'downloadConfirm' })}
                className="h-9 px-3.5 rounded-full text-xs font-semibold text-[#1C1917] hover:bg-[#F4F0E8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#44403C]" />
                <span>Download</span>
              </button>

              <span className="h-5 w-px bg-[#E5E5E0]" aria-hidden="true" />

              {peopleCount === 0 ? (
                <button
                  type="button"
                  onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                  className="h-9 px-4 rounded-full bg-[#14532D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchModeSmoothly(isEditMode ? 'guest' : 'master')}
                  className={`h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer smooth-500 ${
                    isEditMode
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-[#14532D] text-white'
                  }`}
                >
                  {isEditMode ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Mode</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Desktop Top Bar (unchanged design, hidden on mobile!) */}
          <header
            className={`no-print hidden md:flex fixed left-4 right-4 z-30 flex-nowrap items-start justify-between gap-2.5 pointer-events-none select-none ${
              showDemoBanner ? 'top-9' : 'top-3.5'
            }`}
          >
            {/* Top-Left Pill (exact 44px height) */}
            <div className="flex flex-col items-start gap-2 pointer-events-auto min-w-0">
              <div
                className={`floating-pill rounded-full px-4 h-11 flex items-center gap-2.5 max-w-[calc(100vw-2rem)] ${
                  isEditMode ? 'border-[#14532D]/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => focusPerson(null)}
                  className="whitespace-nowrap shrink-0 cursor-pointer flex items-center"
                  title="Show whole family tree"
                >
                  <ApnaParivarLogo />
                </button>
                <span className="h-4 w-px bg-[#E5E5E0] shrink-0" aria-hidden="true" />
                {selectedId ? (
                  <div className="flex items-center gap-1 min-w-0 max-w-[160px] lg:max-w-[210px]">
                    <span className="text-xs font-medium text-[#14532D] truncate">
                      {selection.headerTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => focusPerson(null)}
                      aria-label="Clear selection"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#78746E] whitespace-nowrap shrink-0 tabular-nums">
                    {peopleCount} {peopleCount === 1 ? 'person' : 'people'}
                  </span>
                )}
              </div>

              {/* Quiet contextual notices (completely hidden when idle!) */}
              {saveNotice && (
                <div className="floating-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-[#14532D] inline-flex items-center gap-1.5 smooth-500">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{saveNotice}</span>
                </div>
              )}

              {removedToast && (
                <div className="floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#1C1917] flex items-center gap-2 smooth-500">
                  <span>Removed {removedToast}</span>
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="px-2.5 py-0.5 rounded-full bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Undo
                  </button>
                </div>
              )}

              {(pendingResumeDraft || pendingResumePersonId) && (
                <div className="floating-pill rounded-2xl pl-3.5 pr-2 py-2 text-xs text-[#1C1917] flex items-center gap-2 shadow-md">
                  <span className="font-medium">Continue where you left off?</span>
                  <button
                    type="button"
                    onClick={handleResumeDraft}
                    className="px-2.5 py-1 rounded-lg bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFormDraft();
                      setPendingResumeDraft(null);
                      setPendingResumePersonId(null);
                    }}
                    className="px-2 py-1 rounded-lg text-[#66635E] hover:bg-[#F4F0E8] text-[11px] cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              )}

              {saveError && (
                <div className="rounded-2xl px-3.5 py-2 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] shadow-sm flex items-center gap-2 max-w-xs">
                  <span>{saveError}</span>
                  <button
                    type="button"
                    onClick={() => setSaveError(null)}
                    aria-label="Dismiss error"
                    className="p-0.5 text-[#991B1B]/70 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {encouragement && (
                <div className="floating-pill rounded-full pl-3.5 pr-2 py-1.5 text-xs font-medium text-[#14532D] flex items-center gap-2 smooth-500">
                  <span>{encouragement.text}</span>
                  <button
                    type="button"
                    onClick={() => setEncouragementState(dismissEncouragement(encouragement.id))}
                    aria-label="Dismiss message"
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#14532D]/70 hover:bg-[#ECFDF5] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Top-Center Always-Visible Search Pill (exact 44px height + photo results + Enter jump!) */}
            <div className="pointer-events-auto relative order-3 md:order-2 w-full md:w-auto md:flex-1 md:max-w-sm lg:max-w-md">
              <div className="floating-pill rounded-full flex items-center px-4 h-11">
                <Search className="w-4 h-4 text-[#66635E] shrink-0 mr-2.5" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (searchResults.length > 0) {
                        handleSelectSearch(searchResults[0].id);
                      } else if (searchQuery.trim().length > 0) {
                        const typed = searchQuery.trim();
                        setSearchOpen(false);
                        ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                      }
                      searchInputRef.current?.blur();
                    }
                  }}
                  placeholder="Search name, nickname, or Late..."
                  aria-label="Search family members"
                  className="w-full bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#8C8276] focus:outline-none select-text"
                />
              </div>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="floating-pill absolute left-0 right-0 top-[50px] rounded-2xl overflow-hidden shadow-xl z-40">
                  {searchResults.length === 0 ? (
                    <div className="p-3.5 space-y-2.5 text-center">
                      <p className="text-xs text-[#66635E]">
                        No one named <strong className="text-[#1C1917]">“{searchQuery.trim()}”</strong> found.
                      </p>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const typed = searchQuery.trim();
                          setSearchOpen(false);
                          ensureEditModeThen(() => setActiveModal({ type: 'quickAddSearch', initialName: typed }));
                        }}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        Add “{searchQuery.trim()}” to the tree
                      </button>
                    </div>
                  ) : (
                    <ul role="listbox" className="divide-y divide-[#F4F0E8] max-h-72 overflow-y-auto p-1.5">
                      {searchResults.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectSearch(p.id)}
                            className="w-full min-h-[48px] px-3 py-1.5 rounded-xl text-left hover:bg-[#F2F8F4] flex items-center justify-between gap-2.5 cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <AvatarCircle person={p} size="xs" />
                              <span className="min-w-0">
                                <span className="text-[13px] font-medium text-[#1C1917] flex items-center gap-1.5 truncate">
                                  {p.isLate && (
                                    <span
                                      className="inline-block w-1.5 h-1.5 rounded-full bg-[#B95A5A] shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate">{formatFullName(p)}</span>
                                </span>
                                {(p.nickname || p.hometown) && (
                                  <span className="block text-[11px] text-[#78746E] truncate">
                                    {p.nickname ? `“${p.nickname}”` : ''}
                                    {p.nickname && p.hometown ? ' · ' : ''}
                                    {p.hometown || ''}
                                  </span>
                                )}
                              </span>
                            </span>
                            <span className="text-[10.5px] text-[#8C8276] shrink-0 hidden sm:inline">
                              Enter
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right Pill: Exact 44px height & matching 16px icons */}
            <div ref={settingsRef} className="pointer-events-auto relative order-2 md:order-3 shrink-0">
              <div className="floating-pill rounded-full h-11 px-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveModal({ type: 'downloadConfirm' })}
                  title="Download PDF or Image"
                  aria-label="Download family tree"
                  className="h-9 px-3 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#44403C]" />
                  <span className="hidden lg:inline">Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => openPrintPreview(selectedId ? 'direct' : 'full')}
                  title="Print preview"
                  aria-label="Print preview"
                  className="h-9 px-3 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#44403C]" />
                  <span className="hidden lg:inline">Print</span>
                </button>

                <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />

                {peopleCount === 0 ? (
                  <button
                    type="button"
                    onClick={() => ensureEditModeThen(() => setActiveModal({ type: 'createMember' }))}
                    className="h-9 px-3.5 rounded-full bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add First Person
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchModeSmoothly(isEditMode ? 'guest' : 'master')}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer smooth-500 ${
                      isEditMode
                        ? 'bg-[#1C1917] text-white hover:bg-[#292524]'
                        : 'bg-[#14532D] text-white hover:bg-[#166534]'
                    }`}
                  >
                    {isEditMode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Done Editing</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Mode</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  ref={settingsButtonRef}
                  type="button"
                  onClick={() => {
                    setSettingsOpen((v) => !v);
                    setConfirmResetInMenu(false);
                    setConfirmBackupInMenu(false);
                    setConfirmBlankInMenu(false);
                    setPulseSettingsBtn(false);
                  }}
                  aria-label="Menu and settings"
                  aria-expanded={settingsOpen}
                  title="Menu & Settings"
                  className={`relative w-9 h-9 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer ${
                    pulseSettingsBtn ? 'settings-landing-pulse' : ''
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  {isEditMode && openSuggestionsCount > 0 && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#14532D] absolute top-1.5 right-1.5"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              {/* Clean Settings Menu (zero duplicate Download/Print buttons!) */}
              {settingsOpen && (
                <div
                  role="menu"
                  className="floating-pill absolute top-14 right-0 w-68 rounded-2xl p-2 space-y-1 smooth-500"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveModal({ type: 'googleSheets' });
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#F4F7F5] cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-[#14532D] flex items-center gap-2.5">
                      <Cloud className="w-4 h-4" />
                      {googleUser ? 'Google Sheets Connected' : 'Connect Google Sheets'}
                    </span>
                    <span className="block text-[10.5px] text-[#66635E] pl-6.5 mt-0.5 leading-snug truncate">
                      {googleUser
                        ? googleUser.email || 'Sync tabs anytime'
                        : 'Free cloud backup with tabs'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveModal({ type: 'spreadsheetImport' });
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#F4F0E8] cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#1C1917] flex items-center gap-2.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#44403C]" />
                      Import from Spreadsheet
                    </span>
                    <span className="block text-[10.5px] text-[#66635E] pl-6.5 mt-0.5 leading-snug">
                      Download template or upload .csv
                    </span>
                  </button>

                  <div className="px-3 py-2">
                    <label htmlFor="prepared-for" className="block text-xs font-medium text-[#1C1917]">
                      Chart prepared for
                    </label>
                    <span className="block text-[10.5px] text-[#66635E] leading-snug mt-0.5">
                      Printed at the bottom right of every PDF page (up to 4 lines)
                    </span>
                    <textarea
                      id="prepared-for"
                      rows={3}
                      value={preparedFor}
                      onChange={(e) => {
                        setPreparedFor(e.target.value);
                        savePreparedFor(e.target.value);
                      }}
                      placeholder={'Name\nAddress\nPhone · Email'}
                      className="mt-1.5 w-full rounded-lg border border-[#E2E1DC] bg-white px-2 py-1.5 text-[11px] text-[#1C1917] leading-snug resize-none focus:outline-none focus:ring-2 focus:ring-[#14532D]/30"
                    />
                  </div>

                  {!confirmBackupInMenu ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setConfirmBackupInMenu(true)}
                      className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#F4F0E8] cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[#1C1917] flex items-center gap-2.5">
                        <Copy className="w-4 h-4 text-[#44403C]" />
                        Save Backup Copy
                      </span>
                      <span className="block text-[10.5px] text-[#66635E] pl-6.5 mt-0.5 leading-snug">
                        Download an editable copy for safekeeping
                      </span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#DCE8E0] space-y-2">
                      <p className="text-[11px] text-[#1C1917] leading-snug">
                        Download an editable backup file to restore later?
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            handleMakeOwnCopy();
                            setConfirmBackupInMenu(false);
                            setSettingsOpen(false);
                          }}
                          className="flex-1 min-h-[34px] rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                        >
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBackupInMenu(false)}
                          className="flex-1 min-h-[34px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <hr className="border-[#E5E5E0] my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveModal({ type: 'familyTools', tab: 'relationship' });
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2.5 cursor-pointer"
                  >
                    <GitFork className="w-4 h-4 text-[#44403C]" />
                    Relationship Finder
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveModal({ type: 'familyTools', tab: 'dates' });
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2.5 cursor-pointer"
                  >
                    <CalendarHeart className="w-4 h-4 text-[#44403C]" />
                    Birthdays &amp; Dates
                  </button>

                  {isEditMode && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSettingsOpen(false);
                          uploadInputRef.current?.click();
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#F4F0E8] cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[#1C1917] flex items-center gap-2.5">
                          <Upload className="w-4 h-4 text-[#44403C]" />
                          Restore Saved Copy
                        </span>
                        <span className="block text-[10.5px] text-[#66635E] pl-6.5 mt-0.5 leading-snug">
                          Only for a backup file downloaded from this app.
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSettingsOpen(false);
                          setActiveModal({ type: 'suggestions' });
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Inbox className="w-4 h-4 text-[#44403C]" />
                          Family Notes
                        </span>
                        {openSuggestionsCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#14532D] text-[11px] font-semibold tabular-nums">
                            {openSuggestionsCount}
                          </span>
                        )}
                      </button>
                    </>
                  )}

                  <hr className="border-[#E5E5E0] my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setShowQuickStart(true);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4 text-[#44403C]" />
                    Quick Start Guide
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      setShowGuide(true);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2.5 cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4 text-[#44403C]" />
                    How It Works &amp; FAQ
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSettingsOpen(false);
                      void handleShareApp();
                    }}
                    className="sm:hidden w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#14532D] hover:bg-[#F4F7F5] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    Share ApnaParivar
                  </button>

                  {isEditMode && (
                    <>
                      <hr className="border-[#E5E5E0] my-1" />

                      {!confirmBlankInMenu ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setConfirmBlankInMenu(true);
                            setConfirmResetInMenu(false);
                          }}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2.5 cursor-pointer"
                        >
                          <FilePlus2 className="w-4 h-4 text-[#14532D]" />
                          Start Blank Tree
                        </button>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#DCE8E0] space-y-2">
                          <p className="text-[11px] text-[#1C1917] leading-snug">
                            Clear all cards to start your own blank tree? (Undo works anytime.)
                          </p>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPast((h) => [...h.slice(-24), data]);
                                setFuture([]);
                                setData({
                                  treeTitle: 'Family Tree',
                                  version: 1,
                                  updatedAt: new Date().toISOString(),
                                  people: {},
                                  unions: {},
                                });
                                setCollapsedUnionIds(new Set());
                                focusPerson(null);
                                setConfirmBlankInMenu(false);
                                setSettingsOpen(false);
                                showNotice('Blank tree ready — Undo anytime');
                              }}
                              className="flex-1 min-h-[34px] rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                            >
                              Clear
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmBlankInMenu(false)}
                              className="flex-1 min-h-[34px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {!confirmResetInMenu ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setConfirmResetInMenu(true);
                            setConfirmBlankInMenu(false);
                          }}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] flex items-center gap-2.5 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Start Over with Example
                        </button>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                          <p className="text-[11px] text-[#991B1B] leading-snug">
                            Replace your tree with the example family?
                          </p>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                handleResetSample();
                                setConfirmResetInMenu(false);
                                setSettingsOpen(false);
                              }}
                              className="flex-1 min-h-[36px] rounded-lg bg-[#991B1B] text-white text-xs font-medium cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResetInMenu(false)}
                              className="flex-1 min-h-[36px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </header>

          {/* Bottom-Center Floating Tool Dock — Desktop only (mobile scrolls vertically!) */}
          <div className="no-print hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-30 items-center gap-2 select-none">
            <nav
              aria-label="Canvas tools"
              className="floating-pill h-11 rounded-full px-1.5 flex items-center gap-1"
            >
              <button
                type="button"
                onClick={() => setTool('select')}
                title="Select person (V)"
                aria-label="Select tool"
                aria-pressed={tool === 'select'}
                className={`h-9 px-3 rounded-full flex items-center justify-center gap-1.5 text-xs cursor-pointer smooth-500 ${
                  tool === 'select'
                    ? 'font-semibold text-[#1C1917]'
                    : 'font-medium text-[#66635E] hover:bg-[#F4F0E8]'
                }`}
              >
                <MousePointer2 className="w-4 h-4" />
                <span className="hidden md:inline">Select</span>
              </button>

              {/* Center Recenter button — automatically highlights gently when zoomed or panned away! */}
              <button
                type="button"
                onClick={() => {
                  if (selectedId) focusPerson(null);
                  setRecenterNonce((n) => n + 1);
                }}
                title="Recenter whole family tree"
                aria-label="Recenter tree"
                className={`h-9 px-3.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer smooth-500 whitespace-nowrap ${
                  isViewOffCenter
                    ? 'bg-[#EAF3EE] border border-[#14532D]/30 text-[#14532D] shadow-2xs'
                    : 'text-[#57544F] border border-transparent hover:bg-[#F4F0E8]'
                }`}
              >
                <Crosshair className="w-4 h-4" />
                <span>Recenter</span>
              </button>

              <button
                type="button"
                onClick={() => setTool('hand')}
                title="Move tree around (H or hold Space)"
                aria-label="Hand tool"
                aria-pressed={tool === 'hand'}
                className={`h-9 px-3 rounded-full flex items-center justify-center gap-1.5 text-xs cursor-pointer smooth-500 ${
                  tool === 'hand'
                    ? 'font-semibold text-[#1C1917]'
                    : 'font-medium text-[#66635E] hover:bg-[#F4F0E8]'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span className="hidden md:inline">Hand</span>
              </button>

              {selectedId && (
                <>
                  <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setDirectLineOnly((v) => !v)}
                    title="Show only this person's family line"
                    aria-pressed={directLineOnly}
                    className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer smooth-500 ${
                      directLineOnly
                        ? 'bg-[#14532D] text-white'
                        : 'text-[#1C1917] hover:bg-[#F4F0E8]'
                    }`}
                  >
                    <GitFork className="w-4 h-4" />
                    <span className="hidden sm:inline">Only This Line</span>
                  </button>
                </>
              )}

              {isEditMode && (
                <>
                  <span className="h-4 w-px bg-[#E5E5E0] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={past.length === 0}
                    title="Undo (Ctrl+Z)"
                    aria-label="Undo last change"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={future.length === 0}
                    title="Redo (Ctrl+Y)"
                    aria-label="Redo change"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </nav>
          </div>

          {/* Quiet Bottom-Left Love/Share & Maker Credit (hidden when drawer is open on mobile!) */}
          <div className={`no-print fixed bottom-4 left-4 z-20 hidden sm:flex items-center gap-2 floating-pill rounded-full pl-3.5 pr-1.5 h-9 text-[11px] text-[#57544F] select-none ${selectedId ? 'md:flex' : ''}`}>
            <span>Love this? Made by <strong className="font-semibold text-[#1C1917]">Pankaj Kukreti</strong></span>
            <button
              type="button"
              onClick={handleShareApp}
              title="Share ApnaParivar with friends & family"
              aria-label="Share ApnaParivar"
              className="h-6.5 px-2.5 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              Share
            </button>
          </div>

          {/* Gentle first-time whisper hint (disappears forever after first tap — desktop only) */}
          {showTapHint && !selectedId && (
            <div className="no-print hidden md:block fixed bottom-[68px] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <div className="px-3.5 py-1.5 rounded-full bg-[#1C1917]/82 text-white text-[11px] font-medium shadow-sm whitespace-nowrap backdrop-blur-[4px]">
                Tap any person to see their family line
              </div>
            </div>
          )}

          {/* Floating Person Profile Drawer */}
          <MemberDrawer
            data={data}
            personId={selectedId}
            roleMode={roleMode}
            selection={selection}
            showDemoBanner={showDemoBanner}
            onClose={() => focusPerson(null)}
            onJumpToPerson={(id) => focusPerson(id)}
            onDownloadPersonTree={(id) => {
              const personSelection = computeSelectionContext(data, id, generations);
              focusPerson(id);
              showNotice('Creating PDF...');
              void downloadFamilyTreePdf(data, generations, personSelection, 'direct')
                .then(({ filename, pageCount }) => {
                  showNotice(`PDF saved (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}): ${filename}`);
                })
                .catch(() => {
                  showNotice('Could not create PDF right now');
                });
            }}
            onQuickUpdatePhoto={handleQuickUpdatePhoto}
            onQuickUpdateCover={handleQuickUpdateCover}
            onQuickRename={handleQuickRename}
            onOpenEdit={(id) => ensureEditModeThen(() => setActiveModal({ type: 'editMember', personId: id }))}
            onOpenAddParents={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addParents', personId: id }))}
            onOpenAddSpouse={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addSpouse', personId: id }))}
            onOpenAddChildren={(id) => ensureEditModeThen(() => setActiveModal({ type: 'addChildren', personId: id }))}
            onDuplicateSibling={(id) => ensureEditModeThen(() => handleDuplicateSibling(id))}
            onDeletePerson={handleDeletePerson}
            onAddAlbumPhoto={handleAddAlbumPhoto}
            onRemoveAlbumPhoto={handleRemoveAlbumPhoto}
            onSubmitSuggestion={handleSubmitSuggestion}
          />
        </>
      )}

      {/* Active Modals */}
      {activeModal.type === 'createMember' && (
        <MemberFormModal
          mode="create"
          data={data}
          initialDraft={activeModal.draft as Partial<MemberFormPayload>}
          onDraftChange={(vals) => handleSaveDraft('createMember', undefined, vals)}
          onClearDraft={clearFormDraft}
          onSave={handleCreateMember}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'editMember' && data.people[activeModal.personId] && (
        <MemberFormModal
          mode="edit"
          data={data}
          initial={data.people[activeModal.personId]}
          initialDraft={activeModal.draft as Partial<MemberFormPayload>}
          onDraftChange={(vals) => handleSaveDraft('editMember', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleEditMember(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addParents' && data.people[activeModal.personId] && (
        <AddParentsModal
          child={data.people[activeModal.personId]}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addParents', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleAddParents(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addSpouse' && data.people[activeModal.personId] && (
        <AddSpouseModal
          data={data}
          target={data.people[activeModal.personId]}
          existingUnionCount={getUnionsForPerson(data, activeModal.personId).length}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addSpouse', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(payload) => handleAddSpouse(activeModal.personId, payload)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'addChildren' && data.people[activeModal.personId] && (
        <AddChildrenModal
          data={data}
          parentPersonId={activeModal.personId}
          initialDraft={activeModal.draft}
          onDraftChange={(vals) => handleSaveDraft('addChildren', activeModal.personId, vals)}
          onClearDraft={clearFormDraft}
          onSave={(unionId, kids) => handleAddChildren(activeModal.personId, unionId, kids)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'printPreview' && (
        <PrintPreviewModal
          data={data}
          generations={generations}
          selection={selection}
          initialScope={activeModal.scope}
          onPrintNow={triggerPrintNow}
          onDownloadBackup={() => {
            exportTreeJson(data);
            showNotice('Saved copy downloaded');
          }}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'suggestions' && (
        <SuggestionsModal
          suggestions={suggestions}
          onApprove={handleApproveSuggestion}
          onDismiss={handleDismissSuggestion}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'downloadConfirm' && (
        <DownloadConfirmModal
          treeTitle={data.treeTitle}
          selectedPersonName={selectedId && data.people[selectedId] ? formatFullName(data.people[selectedId]) : null}
          onDownloadPdf={async (scope) => {
            showNotice('Creating PDF...');
            try {
              const { filename, pageCount } = await downloadFamilyTreePdf(data, generations, selection, scope);
              showNotice(`PDF saved (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}): ${filename}`);
            } catch {
              showNotice('Could not create PDF right now');
            }
          }}
          onPreviewPdf={(scope) => openPrintPreview(scope)}
          onChoosePng={async () => {
            showNotice('Preparing image for sharing...');
            await downloadFamilyTreePng(data, layout);
            showNotice('Image saved — ready to share on WhatsApp!');
          }}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'googleSheets' && (
        <GoogleSheetsModal
          user={googleUser}
          accessToken={googleToken}
          currentTree={data}
          highlightSignIn={highlightSignIn}
          onSignIn={async () => {
            const res = await signInWithGoogle();
            setGoogleUser(res.user);
            setGoogleToken(res.accessToken);
            return res.accessToken;
          }}
          onSignOut={async () => {
            await signOutGoogle();
            setGoogleUser(null);
            setGoogleToken(null);
            showNotice('Signed out of Google');
          }}
          onTokenExpired={() => {
            clearGoogleAccessToken();
            setGoogleToken(null);
          }}
          onLoadTree={(nextTree, tabName, notes) => {
            setPast((h) => [...h.slice(-24), data]);
            setFuture([]);
            setData(nextTree);
            setCollapsedUnionIds(getStartFoldedUnionIds(nextTree));
            focusPerson(null);
            showNotice(
              notes.length > 0
                ? `Loaded “${tabName}” (${notes.length} note${notes.length === 1 ? '' : 's'} checked)`
                : `Loaded “${tabName}” from Google Sheets`
            );
          }}
          onNotify={showNotice}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'quickAddSearch' && (
        <QuickAddFromSearchModal
          data={data}
          initialName={activeModal.initialName}
          onSave={handleQuickAddFromSearch}
          onSelectExisting={(id) => focusPerson(id)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'familyTools' && (
        <FamilyToolsModal
          data={data}
          initialTab={activeModal.tab}
          initialFromId={selectedId}
          onJumpToPerson={(id) => focusPerson(id)}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'spreadsheetImport' && (
        <SpreadsheetImportModal
          currentTitle={data.treeTitle}
          onImportTree={handleImportSpreadsheetTree}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'starterWizard' && (
        <StarterTreeWizardModal
          onCreateTree={handleCreateStarterTree}
          onCancel={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'feedback' && (
        <FeedbackModal onClose={() => setActiveModal({ type: 'none' })} />
      )}

      {/* Hidden Multi-Page Vector Staircase Print Output */}
      <PrintView
        data={data}
        generations={generations}
        selection={selection}
        scope={printScope}
      />

      {/* Slide-out Left Menu Drawer for Mobile (< 768px) */}
      <MobileMenuDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        isEditMode={isEditMode}
        openSuggestionsCount={openSuggestionsCount}
        googleUser={googleUser}
        highlightSignIn={highlightSignIn}
        canInstallApp={Boolean(installAppFn)}
        onInstallApp={() => installAppFn?.()}
        onGoogleSignIn={async () => {
          const res = await signInWithGoogle();
          setGoogleUser(res.user);
          setGoogleToken(res.accessToken);
          showNotice('Signed in with Google');
        }}
        onGoogleSignOut={async () => {
          await signOutGoogle();
          setGoogleUser(null);
          setGoogleToken(null);
          showNotice('Signed out of Google');
        }}
        onOpenGoogleSheets={() => setActiveModal({ type: 'googleSheets' })}
        onOpenDownload={() => setActiveModal({ type: 'downloadConfirm' })}
        onOpenPrint={() => openPrintPreview(selectedId ? 'direct' : 'full')}
        onOpenSpreadsheetImport={() => setActiveModal({ type: 'spreadsheetImport' })}
        onSaveBackupCopy={handleMakeOwnCopy}
        onOpenRelationshipFinder={() => setActiveModal({ type: 'familyTools', tab: 'relationship' })}
        onOpenDates={() => setActiveModal({ type: 'familyTools', tab: 'dates' })}
        onOpenRestoreBackup={() => uploadInputRef.current?.click()}
        onOpenSuggestions={() => setActiveModal({ type: 'suggestions' })}
        onOpenQuickStart={() => setShowQuickStart(true)}
        onOpenGuide={() => setShowGuide(true)}
        onShareApp={() => void handleShareApp()}
        onStartBlankTree={() => {
          setPast((h) => [...h.slice(-24), data]);
          setFuture([]);
          setData({
            treeTitle: 'Family Tree',
            version: 1,
            updatedAt: new Date().toISOString(),
            people: {},
            unions: {},
          });
          setCollapsedUnionIds(new Set());
          focusPerson(null);
          showNotice('Blank tree ready — Undo anytime');
        }}
        onResetSample={handleResetSample}
      />

      {/* Safe Non-Intrusive PWA Update Banner */}
      <PWAUpdateBanner onInstallAvailabilityChange={(fn) => setInstallAppFn(() => fn)} />

      {/* One-time Quick Start Guide with smooth glide-to-Settings animation */}
      {showQuickStart && (
        <QuickStartModal
          targetButtonRef={settingsButtonRef}
          onExplore={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
          }}
          onStartEditing={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
            if (typeof window !== 'undefined' && window.innerWidth >= 768) {
              setActiveModal({ type: 'starterWizard' });
            } else if (!isEditMode) {
              switchModeSmoothly('master');
            }
          }}
          onOpenSpreadsheet={() => {
            try {
              localStorage.setItem('family_tree_v1_quickstart_seen', '1');
            } catch {
              // ignore
            }
            setActiveModal({ type: 'spreadsheetImport' });
          }}
          onCloseComplete={(glided) => {
            setShowQuickStart(false);
            if (glided) {
              setPulseSettingsBtn(true);
              showNotice('Find Quick Guide anytime in Settings');
              window.setTimeout(() => setPulseSettingsBtn(false), 2100);
            }
          }}
        />
      )}

      {/* Calm in-app Exit Confirmation Dialog for accidental phone Back presses */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-3xl border border-[#E5E5E0] shadow-xl p-5 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2 id="exit-confirm-title" className="font-display text-lg font-semibold text-[#1C1917]">
                Leave ApnaParivar?
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Your family tree is saved safely on this device.
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  allowingExitRef.current = true;
                  setShowExitConfirm(false);
                  window.history.go(-2);
                }}
                className="flex-1 h-11 rounded-2xl border border-[#D4D4CE] bg-white hover:bg-[#F5F5F1] text-[#1C1917] text-sm font-semibold cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
