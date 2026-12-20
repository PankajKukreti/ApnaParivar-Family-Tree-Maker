import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FolderPlus,
  Loader2,
  LogOut,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FamilyTreeData } from '../types/family';
import {
  GoogleAuthExpiredError,
  SheetMetadata,
  addNewSheetTab,
  createAppSpreadsheet,
  fetchSpreadsheetMetadata,
  findAppSpreadsheet,
  loadSavedSheetLink,
  loadTreeFromSheetTab,
  peekTabLastUpdated,
  sanitizeTabName,
  saveSheetLink,
  saveTreeToSheetTab,
} from '../utils/googleSheets';

interface GoogleSheetsModalProps {
  user: User | null;
  accessToken: string | null;
  currentTree: FamilyTreeData;
  highlightSignIn?: boolean;
  onSignIn: () => Promise<string | null>;
  onSignOut: () => Promise<void>;
  onTokenExpired: () => void;
  onLoadTree: (nextTree: FamilyTreeData, tabName: string, notes: string[]) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

/** Calm animated family-branch illustration displayed on the Google connect card */
function AnimatedFamilyRoots() {
  return (
    <svg
      viewBox="0 0 260 92"
      className="w-full max-w-[260px] h-auto mx-auto text-[#14532D]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M130 22V44M130 44H62V62M130 44H198V62M130 44V62"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="roots-draw"
      />
      <circle cx="130" cy="18" r="10" fill="#ECFDF5" stroke="currentColor" strokeWidth="1.8" className="roots-node" />
      <circle cx="62" cy="70" r="8" fill="#F4F0E8" stroke="currentColor" strokeWidth="1.6" className="roots-node" />
      <circle cx="130" cy="70" r="8" fill="#ECFDF5" stroke="currentColor" strokeWidth="1.6" className="roots-node" />
      <circle cx="198" cy="70" r="8" fill="#F4F0E8" stroke="currentColor" strokeWidth="1.6" className="roots-node" />
    </svg>
  );
}

export function GoogleSheetsModal({
  user,
  accessToken,
  currentTree,
  highlightSignIn = false,
  onSignIn,
  onSignOut,
  onTokenExpired,
  onLoadTree,
  onNotify,
  onClose,
}: GoogleSheetsModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<SheetMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<string>('');
  const [newTabName, setNewTabName] = useState('');
  const [showNewTabInput, setShowNewTabInput] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    | null
    | { kind: 'save'; tabName: string; remoteUpdatedAt: string | null }
    | { kind: 'load'; tabName: string }
  >(null);

  const initSpreadsheet = async (token: string) => {
    setBusy(true);
    setError(null);
    try {
      const saved = loadSavedSheetLink();
      let foundId = saved.spreadsheetId;
      let loadedMeta: SheetMetadata | null = null;

      if (foundId) {
        loadedMeta = await fetchSpreadsheetMetadata(token, foundId);
      }
      if (!loadedMeta) {
        foundId = await findAppSpreadsheet(token);
        if (foundId) {
          loadedMeta = await fetchSpreadsheetMetadata(token, foundId);
        }
      }
      if (!loadedMeta) {
        loadedMeta = await createAppSpreadsheet(token, currentTree.treeTitle || 'Main Family');
        onNotify('Created your ApnaParivar Google Sheet');
      }

      setMeta(loadedMeta);
      const preferredTab =
        saved.tabName && loadedMeta.tabs.some((t) => t.title === saved.tabName)
          ? saved.tabName
          : loadedMeta.tabs[0]?.title || '';
      setActiveTab(preferredTab);
      saveSheetLink(loadedMeta.spreadsheetId, preferredTab);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not open your Google Sheet right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (user && accessToken && !meta) {
      void initSpreadsheet(accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, accessToken]);

  const handleConnectClick = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = await onSignIn();
      if (token) {
        await initSpreadsheet(token);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const requestSaveToTab = async (tabName: string) => {
    if (!accessToken || !meta) return;
    setBusy(true);
    setError(null);
    try {
      const remoteUpdatedAt = await peekTabLastUpdated(accessToken, meta.spreadsheetId, tabName);
      setPendingAction({ kind: 'save', tabName, remoteUpdatedAt });
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setPendingAction({ kind: 'save', tabName, remoteUpdatedAt: null });
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmSave = async () => {
    if (!pendingAction || pendingAction.kind !== 'save' || !accessToken || !meta) return;
    const tabName = pendingAction.tabName;
    setPendingAction(null);
    setBusy(true);
    setError(null);
    try {
      await saveTreeToSheetTab(accessToken, meta.spreadsheetId, tabName, currentTree);
      setActiveTab(tabName);
      saveSheetLink(meta.spreadsheetId, tabName);
      onNotify(`Saved to Google Sheet tab “${tabName}”`);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmLoad = async () => {
    if (!pendingAction || pendingAction.kind !== 'load' || !accessToken || !meta) return;
    const tabName = pendingAction.tabName;
    setPendingAction(null);
    setBusy(true);
    setError(null);
    try {
      const result = await loadTreeFromSheetTab(accessToken, meta.spreadsheetId, tabName);
      setActiveTab(tabName);
      saveSheetLink(meta.spreadsheetId, tabName);
      onLoadTree(result.tree, tabName, result.notes);
      onClose();
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not load that tab.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddTab = async () => {
    if (!accessToken || !meta) return;
    const clean = sanitizeTabName(newTabName);
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      const created = await addNewSheetTab(accessToken, meta.spreadsheetId, clean);
      setMeta((prev) => (prev ? { ...prev, tabs: [...prev.tabs, created] } : prev));
      setActiveTab(created.title);
      saveSheetLink(meta.spreadsheetId, created.title);
      setNewTabName('');
      setShowNewTabInput(false);
      onNotify(`Added new tab “${created.title}”`);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not create tab.');
      }
    } finally {
      setBusy(false);
    }
  };

  const peopleCount = Object.keys(currentTree.people).length;
  const sheetUrl = meta
    ? `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Google Account & Sheets Backup"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#14532D]" />
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Google Sheets Backup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {!user || !accessToken ? (
            <div className="text-center space-y-4 py-2">
              <AnimatedFamilyRoots />
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                  Keep your family tree safe in your Google account
                </h3>
                <p className="text-[13px] text-[#66635E] leading-relaxed max-w-sm mx-auto">
                  Connect once to create your own private <strong>ApnaParivar Family Trees</strong> spreadsheet in Google Drive. Free forever, and you can add new tabs for each family branch.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2 text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleConnectClick}
                className={`mx-auto inline-flex items-center justify-center gap-3 min-h-[46px] px-6 rounded-full bg-white border hover:bg-[#F7F7F4] hover:border-[#14532D]/40 text-sm font-medium text-[#1C1917] shadow-xs cursor-pointer disabled:opacity-60 ${
                  highlightSignIn
                    ? 'border-[#14532D] ring-2 ring-[#14532D]/35 settings-landing-pulse'
                    : 'border-[#D4D4CE]'
                }`}
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#14532D]" />
                ) : (
                  <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                )}
                <span>{user ? 'Reconnect Google Sheets' : 'Sign in with Google'}</span>
              </button>

              <p className="text-[11px] text-[#78746E]">
                Only accesses the family spreadsheet created by ApnaParivar. Nothing else in your Google Drive is read.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Signed-in account row */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F4F7F5] border border-[#DCE8E0]">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover border border-white shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#14532D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {(user.displayName || user.email || 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">
                      {user.displayName || 'Google Account'}
                    </p>
                    <p className="text-[11px] text-[#57544F] truncate">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    setMeta(null);
                  }}
                  className="text-[11px] font-medium text-[#66635E] hover:text-[#1C1917] px-2.5 py-1.5 rounded-lg hover:bg-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {busy && !meta && (
                <div className="py-8 flex flex-col items-center gap-2 text-xs text-[#66635E]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
                  <span>Setting up your family spreadsheet...</span>
                </div>
              )}

              {meta && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#14532D]" />
                        {meta.spreadsheetTitle}
                      </p>
                      <p className="text-[11px] text-[#66635E]">
                        Each tab holds a separate family tree.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void initSpreadsheet(accessToken)}
                        disabled={busy}
                        title="Refresh tabs"
                        className="w-8 h-8 rounded-full hover:bg-[#F4F0E8] flex items-center justify-center text-[#57544F] cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                      </button>
                      {sheetUrl && (
                        <a
                          href={sheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-full border border-[#E5E5E0] hover:bg-[#F7F7F4] text-[11px] font-medium text-[#1C1917] inline-flex items-center gap-1"
                        >
                          Open Sheet
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Family tree tabs */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78746E]">
                        Saved Family Trees (Tabs)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNewTabInput((v) => !v)}
                        className="text-[11px] font-semibold text-[#14532D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        New Tab
                      </button>
                    </div>

                    {showNewTabInput && (
                      <div className="flex gap-2 p-2.5 rounded-xl bg-[#F7F7F4] border border-[#E5E5E0]">
                        <input
                          type="text"
                          value={newTabName}
                          onChange={(e) => setNewTabName(e.target.value)}
                          placeholder="e.g., Mother's Side"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#D4D4CE] bg-white text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy || !newTabName.trim()}
                          onClick={handleAddTab}
                          className="px-3.5 py-1.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}

                    <ul className="divide-y divide-[#EFECE6] rounded-2xl border border-[#E5E5E0] overflow-hidden">
                      {meta.tabs.map((tab) => {
                        const isActive = tab.title === activeTab;
                        return (
                          <li
                            key={tab.sheetId}
                            className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 ${
                              isActive ? 'bg-[#F4F7F5]' : 'bg-white'
                            }`}
                          >
                            <span className="text-xs font-semibold text-[#1C1917] truncate">
                              {tab.title}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setPendingAction({ kind: 'load', tabName: tab.title })}
                                className="h-8 px-2.5 rounded-lg border border-[#D4D4CE] bg-white hover:bg-[#F7F7F4] text-[11px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <DownloadCloud className="w-3.5 h-3.5 text-[#57544F]" />
                                Load
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void requestSaveToTab(tab.title)}
                                className="h-8 px-3 rounded-lg bg-[#14532D] hover:bg-[#166534] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <UploadCloud className="w-3.5 h-3.5" />
                                Save Here
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Explicit confirmation box before overwriting or replacing */}
                  {pendingAction && (
                    <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2.5">
                      <p className="text-xs font-semibold text-[#92400E]">
                        {pendingAction.kind === 'save'
                          ? `Update tab “${pendingAction.tabName}” with your ${peopleCount} family members?`
                          : `Replace what's on screen with tab “${pendingAction.tabName}”?`}
                      </p>
                      <p className="text-[11px] text-[#78350F] leading-relaxed">
                        {pendingAction.kind === 'save'
                          ? pendingAction.remoteUpdatedAt
                            ? `This tab was last updated ${new Date(pendingAction.remoteUpdatedAt).toLocaleString()}. Saving will update the rows in this tab.`
                            : 'Your current family tree text details will be written cleanly to this tab.'
                          : 'You can click Undo anytime on the main screen if you want to switch back.'}
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingAction(null)}
                          className="h-8 px-3 rounded-lg border border-[#D4D4CE] bg-white text-xs text-[#44403C] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={pendingAction.kind === 'save' ? confirmSave : confirmLoad}
                          className="h-8 px-3.5 rounded-lg bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                        >
                          {pendingAction.kind === 'save' ? 'Yes, Save to Sheet' : 'Yes, Load Tab'}
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-[#78746E] leading-relaxed">
                    Note: Text details (names, relationships, dates, cities, and notes) sync straight to Google Sheets. Photos stay safely on your device so your spreadsheet stays clean and fast.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
