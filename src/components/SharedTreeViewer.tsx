import { useEffect, useMemo, useState } from 'react';
import { Download, Lock, MessageSquare, Search, X } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import {
  BIG_FAMILY_SIZE,
  computeBranchThemes,
  computeGenerations,
  computeSelectionContext,
  computeTreeLayout,
  formatFullName,
  getParentIds,
  getSpouseSummary,
  normalizeSearchName,
  setCompactCards,
} from '../utils/lineage';
import {
  ShareDoc,
  addComment,
  checkDownloadPassword,
  forgetViewPassword,
  loadShare,
  openShare,
  recallViewPassword,
  rememberViewPassword,
} from '../utils/shareStore';
import { downloadFamilyTreePng } from '../utils/pngExport';
import { TreeCanvas } from './TreeCanvas';
import { MobileTreeView } from './MobileTreeView';
import { ModalFrame, PrintPreviewModal } from './Modals';

const noop = () => undefined;

/**
 * View-only page for a private share link (?family=<id>).
 * Password first; then the tree can be viewed and commented on. No editing, no copying,
 * and Download / Print only with the separate download password.
 */
export function SharedTreeViewer({ shareId }: { shareId: string }) {
  const [docData, setDocData] = useState<ShareDoc | null>(null);
  const [status, setStatus] = useState<'loading' | 'missing' | 'locked' | 'open' | 'error'>('loading');
  const [password, setPassword] = useState('');
  const [wrongPw, setWrongPw] = useState(false);
  const [checking, setChecking] = useState(false);
  const [tree, setTree] = useState<FamilyTreeData | null>(null);
  const [preparedFor, setPreparedFor] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ personId: string | null; nonce: number } | null>(null);
  const [query, setQuery] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [downloadUnlocked, setDownloadUnlocked] = useState(false);
  const [askDownloadPw, setAskDownloadPw] = useState(false);
  const [downloadPw, setDownloadPw] = useState('');
  const [downloadPwWrong, setDownloadPwWrong] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showComment, setShowComment] = useState(false);
  const [commentName, setCommentName] = useState('');
  const [commentAbout, setCommentAbout] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentState, setCommentState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const unlock = async (d: ShareDoc, pw: string, remember: boolean) => {
    const payload = await openShare(d, pw);
    if (!payload) return false;
    setTree(payload.tree);
    setPreparedFor(payload.preparedFor || '');
    if (remember) rememberViewPassword(shareId, pw);
    document.title = `${payload.tree.treeTitle || 'Family Tree'} — ApnaParivar`;
    setStatus('open');
    return true;
  };

  useEffect(() => {
    (async () => {
      try {
        const d = await loadShare(shareId);
        if (!d) {
          setStatus('missing');
          return;
        }
        setDocData(d);
        const saved = recallViewPassword(shareId);
        if (saved && (await unlock(d, saved, false))) return;
        if (saved) forgetViewPassword(shareId);
        setStatus('locked');
      } catch {
        setStatus('error');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareId]);

  // No copying: block selecting, right-click, copy / save / print shortcuts (until download is unlocked)
  useEffect(() => {
    if (status !== 'open') return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const typing = (e.target as HTMLElement)?.closest('input, textarea');
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 's', 'p', 'a'].includes(k) && !typing) {
        if (k === 'p' && downloadUnlocked) return;
        e.preventDefault();
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea');
      if (!typing) e.preventDefault();
    };
    const onMenu = (e: MouseEvent) => e.preventDefault();
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('copy', onCopy, true);
    document.addEventListener('contextmenu', onMenu, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('copy', onCopy, true);
      document.removeEventListener('contextmenu', onMenu, true);
    };
  }, [status, downloadUnlocked]);

  const data = tree;
  const generations = useMemo(() => (data ? computeGenerations(data) : {}), [data]);
  const isBig = data
    ? Object.keys(data.people).length >= BIG_FAMILY_SIZE || Math.max(0, ...Object.values(generations)) > 4
    : false;
  setCompactCards(isBig);
  const branchThemes = useMemo(() => (data ? computeBranchThemes(data, generations) : {}), [data, generations]);
  const selection = useMemo(
    () => (data ? computeSelectionContext(data, selectedId, generations) : null),
    [data, selectedId, generations]
  );
  const layout = useMemo(
    () =>
      data && selection
        ? computeTreeLayout(data, generations, new Set(), false, selection, branchThemes)
        : null,
    [data, generations, selection, branchThemes, isBig]
  );

  const focus = (id: string | null) => {
    setSelectedId(id);
    setFocusRequest({ personId: id, nonce: Date.now() });
  };

  const runSearch = () => {
    if (!data || !query.trim()) return;
    const q = normalizeSearchName(query);
    const hit = Object.values(data.people).find((p) => normalizeSearchName(p.name).includes(q));
    if (hit) focus(hit.id);
  };

  // ---------- Screens before the tree ----------
  const center = (children: React.ReactNode) => (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F3EF] p-4">
      <div className="w-full max-w-sm bg-white border border-[#E5E5E0] rounded-2xl shadow-xl p-6 space-y-4 text-center">
        <p className="font-display text-xl font-semibold text-[#1C1917]">ApnaParivar</p>
        {children}
      </div>
    </div>
  );

  if (status === 'loading') return center(<p className="text-sm text-[#66635E]">Opening family tree…</p>);
  if (status === 'missing')
    return center(
      <p className="text-sm text-[#57534E]">This link is not active. Please ask the person who sent it for a new link.</p>
    );
  if (status === 'error')
    return center(<p className="text-sm text-[#57534E]">Could not open this link right now. Please check your internet and try again.</p>);
  if (status === 'locked' && docData)
    return center(
      <form
        className="space-y-3 text-left"
        onSubmit={async (e) => {
          e.preventDefault();
          setChecking(true);
          setWrongPw(false);
          const ok = await unlock(docData, password.trim(), true);
          setChecking(false);
          if (!ok) setWrongPw(true);
        }}
      >
        <div className="text-center space-y-1">
          <Lock className="w-6 h-6 mx-auto text-[#14532D]" />
          <p className="font-semibold text-[#1C1917]">{docData.title}</p>
          <p className="text-xs text-[#66635E]">Private family tree · enter the password you were given</p>
        </div>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          placeholder="Password"
          aria-label="Password"
          className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
        />
        {wrongPw && <p className="text-xs text-[#991B1B]">That password is not right. Please try again.</p>}
        <button
          type="submit"
          disabled={!password.trim() || checking}
          className="w-full min-h-[44px] rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
        >
          {checking ? 'Opening…' : 'Open family tree'}
        </button>
        <p className="text-[11px] text-center text-[#8C8276]">This device remembers the password for 15 days.</p>
      </form>
    );

  if (!data || !selection || !layout || !docData) return null;

  const selectedPerson = selectedId ? data.people[selectedId] : null;
  const parents = selectedPerson ? getParentIds(data, selectedPerson.id).map((id) => data.people[id]?.name).filter(Boolean) : [];
  const spouseLine = selectedPerson ? getSpouseSummary(data, selectedPerson.id) : '';
  const peopleCount = Object.keys(data.people).length;

  const openDownload = () => {
    if (!docData.downloadLock) return;
    if (downloadUnlocked) setShowPreview(true);
    else setAskDownloadPw(true);
  };

  return (
    <div className="select-none" style={{ WebkitUserSelect: 'none', userSelect: 'none' }}>
      {/* Printing is off unless the download password was entered */}
      {!downloadUnlocked && (
        <style>{`@media print { body * { display: none !important; } body::after { content: 'Printing is turned off for this family tree.'; display: block; padding: 40px; font: 16px sans-serif; } }`}</style>
      )}

      {isMobile ? (
        <div className="pt-16">
          <MobileTreeView
            data={data}
            generations={generations}
            selection={selection}
            isEditMode={false}
            onSelectPerson={(id) => focus(id)}
            onQuickAddParents={noop}
            onQuickAddSpouse={noop}
            onQuickAddChild={noop}
            onStartBlankAdd={noop}
            onOpenSpreadsheet={noop}
          />
        </div>
      ) : (
        <TreeCanvas
          data={data}
          layout={layout}
          selection={selection}
          branchThemes={branchThemes}
          collapsedUnionIds={new Set()}
          tool="select"
          isEditMode={false}
          onRenameTreeTitle={noop}
          onSelectPerson={(id) => focus(id)}
          onQuickAddParents={noop}
          onQuickAddSpouse={noop}
          onQuickAddSibling={noop}
          onQuickAddChild={noop}
          onToggleCollapse={noop}
          onOpenGuide={noop}
          hideHelp
          focusRequestId={focusRequest}
          preparedFor={preparedFor}
        />
      )}

      {/* Top bar */}
      <div className="no-print fixed top-0 left-0 right-0 z-40 flex items-center gap-2 px-3 md:px-4 py-2 md:py-3 bg-[#F7F7F5] md:bg-transparent">
        <div className="hidden md:flex floating-pill rounded-full h-11 px-4 items-center gap-2 min-w-0">
          <span className="font-display font-semibold text-[#1C1917] truncate">{data.treeTitle || 'Family Tree'}</span>
          <span className="text-xs text-[#78746E] whitespace-nowrap">· {peopleCount} people · view only</span>
        </div>
        <div className="floating-pill rounded-full h-11 px-3 flex items-center gap-2 flex-1 min-w-0 max-w-md">
          <Search className="w-4 h-4 text-[#78746E] shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder="Search a name…"
            aria-label="Search a name"
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2 ml-auto shrink-0">
          <button
            type="button"
            aria-label="Comment"
            onClick={() => {
              setCommentAbout(selectedPerson ? selectedPerson.name : '');
              setCommentState('idle');
              setShowComment(true);
            }}
            className="h-11 px-4 rounded-full bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">Comment</span>
          </button>
          <button
            type="button"
            onClick={openDownload}
            aria-label="Download / Print"
            disabled={!docData.downloadLock}
            title={docData.downloadLock ? 'Download or print (needs the download password)' : 'Downloading is turned off — ask the person who shared this'}
            className="floating-pill h-11 px-4 rounded-full text-xs font-medium text-[#1C1917] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">{docData.downloadLock ? 'Download / Print' : 'Download off'}</span>
          </button>
        </div>
      </div>

      {/* Selected person */}
      {selectedPerson && (
        <div className="no-print fixed z-40 right-4 top-20 w-[min(92vw,320px)] floating-pill rounded-2xl p-4 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-[#1C1917]">{formatFullName(selectedPerson)}</p>
            <button type="button" onClick={() => focus(null)} aria-label="Close" className="w-8 h-8 -mt-1 -mr-1 rounded-full flex items-center justify-center hover:bg-[#F4F0E8] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          {parents.length > 0 && (
            <p className="text-xs text-[#14532D]">
              {selectedPerson.gender === 'female' ? 'Daughter' : 'Son'} of {parents.join(' & ')}
            </p>
          )}
          {spouseLine && <p className="text-xs text-[#44403C]">{spouseLine}</p>}
          {selectedPerson.hometown && <p className="text-xs text-[#66635E]">{selectedPerson.hometown}</p>}
          <button
            type="button"
            onClick={() => {
              setCommentAbout(selectedPerson.name);
              setCommentState('idle');
              setShowComment(true);
            }}
            className="mt-1 text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
          >
            Comment about {selectedPerson.name}
          </button>
        </div>
      )}

      {/* Download password */}
      {askDownloadPw && (
        <ModalFrame title="Download password" onClose={() => setAskDownloadPw(false)}>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await checkDownloadPassword(docData, downloadPw.trim());
              if (!ok) {
                setDownloadPwWrong(true);
                return;
              }
              setDownloadUnlocked(true);
              setAskDownloadPw(false);
              setShowPreview(true);
            }}
          >
            <p className="text-sm text-[#57534E]">Downloading needs a separate password from the person who shared this tree.</p>
            <input
              type="password"
              value={downloadPw}
              onChange={(e) => {
                setDownloadPw(e.target.value);
                setDownloadPwWrong(false);
              }}
              autoFocus
              placeholder="Download password"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
            />
            {downloadPwWrong && <p className="text-xs text-[#991B1B]">That password is not right.</p>}
            <button
              type="submit"
              disabled={!downloadPw.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              Continue
            </button>
          </form>
        </ModalFrame>
      )}

      {showPreview && (
        <PrintPreviewModal
          data={data}
          generations={generations}
          selection={selection}
          initialScope={selectedId ? 'direct' : 'full'}
          onSaveImage={() => void downloadFamilyTreePng(data, layout)}
          onClose={() => setShowPreview(false)}
        />
      )}

      {/* Comment */}
      {showComment && (
        <ModalFrame title="Send a comment" onClose={() => setShowComment(false)}>
          {commentState === 'sent' ? (
            <div className="space-y-3">
              <p className="text-sm text-[#14532D]">Thank you — your comment was sent to the person who shared this tree.</p>
              <button type="button" onClick={() => setShowComment(false)} className="min-h-[44px] px-5 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer">
                Close
              </button>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setCommentState('sending');
                try {
                  await addComment(shareId, { name: commentName, message: commentText, personName: commentAbout });
                  setCommentText('');
                  setCommentState('sent');
                } catch {
                  setCommentState('failed');
                }
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium">Your name</span>
                <input
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  maxLength={60}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">About (optional)</span>
                <input
                  value={commentAbout}
                  onChange={(e) => setCommentAbout(e.target.value)}
                  maxLength={80}
                  placeholder="Which person is this about?"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] text-sm focus:outline-none focus:border-[#14532D]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">
                  Comment <span className="text-[#991B1B]">*</span>
                </span>
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={4}
                  maxLength={800}
                  placeholder="For example: Rinku's son is named Narender, not Narinder."
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E5E0] text-sm resize-none focus:outline-none focus:border-[#14532D]"
                />
              </label>
              {commentState === 'failed' && <p className="text-xs text-[#991B1B]">Could not send right now. Please try again.</p>}
              <button
                type="submit"
                disabled={!commentText.trim() || commentState === 'sending'}
                className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {commentState === 'sending' ? 'Sending…' : 'Send comment'}
              </button>
              {!commentText.trim() && <span className="ml-2 text-[11px] text-[#66635E]">Write a comment to send.</span>}
            </form>
          )}
        </ModalFrame>
      )}
    </div>
  );
}
