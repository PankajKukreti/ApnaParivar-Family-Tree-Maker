import { useEffect, useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import { ModalFrame } from './Modals';
import {
  CopyRequest,
  MyShareSummary,
  ShareComment,
  ShareNotReadyError,
  approveCopyRequest,
  declineCopyRequest,
  deleteComment,
  deleteShare,
  getOwnerNewInboxCounts,
  getShareUrl,
  isGenericTreeTitle,
  listComments,
  listCopyRequests,
  listMyShares,
  parseAllowedEmails,
  saveShare,
} from '../utils/shareStore';
import { loadShareMeta, saveShareMeta } from '../utils/storage';

interface ShareLinkModalProps {
  data: FamilyTreeData;
  preparedFor: string;
  isSignedIn: boolean;
  initialEditShareId?: string | null;
  onRenameTreeTitle?: (nextTitle: string) => void;
  onShareSaved?: (shareId: string) => void;
  onInboxSeen?: () => void;
  onSignIn: () => Promise<unknown>;
  onClose: () => void;
}

/** Owner side: create / update / stop private view-only links, invite emails, approve/decline copy requests, and read comments */
export function ShareLinkModal({
  data,
  preparedFor,
  isSignedIn,
  initialEditShareId = null,
  onRenameTreeTitle,
  onShareSaved,
  onInboxSeen,
  onSignIn,
  onClose,
}: ShareLinkModalProps) {
  const [shares, setShares] = useState<MyShareSummary[]>([]);
  const [newByShare, setNewByShare] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(initialEditShareId);
  const [titleDraft, setTitleDraft] = useState(isGenericTreeTitle(data.treeTitle) ? '' : data.treeTitle);
  const [viewPw, setViewPw] = useState('');
  const [downloadPw, setDownloadPw] = useState('');
  const [emailsInput, setEmailsInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneLink, setDoneLink] = useState<{ url: string; note: string; emails: string[] } | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<ShareComment[]>([]);
  const [copyReqs, setCopyReqs] = useState<CopyRequest[]>([]);
  const [confirmStop, setConfirmStop] = useState<string | null>(null);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const needsFamilyName = !editingId && isGenericTreeTitle(data.treeTitle);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listMyShares();
      setShares(list);
      const lastSeen = loadShareMeta().lastSeenInboxAt || 0;
      const counts = await getOwnerNewInboxCounts(list, lastSeen);
      setNewByShare(counts.byShareId);
    } catch (e) {
      setError(
        e instanceof ShareNotReadyError
          ? 'Sharing needs Google sign-in to be set up first.'
          : 'Could not load your shared links right now. Please try again in a moment.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSignedIn) void refresh();
  }, [isSignedIn]);

  const copy = async (text: string, labelId = 'done') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(labelId);
      window.setTimeout(() => setCopiedId((cur) => (cur === labelId ? null : cur)), 2000);
    } catch {
      /* link stays visible to copy by hand */
    }
  };

  const viewPwOk = viewPw.trim().length >= 6;
  const downloadPwOk = downloadPw.trim() === '' || downloadPw.trim().length >= 6;
  const effectiveTitle = (needsFamilyName ? titleDraft.trim() : data.treeTitle || '').trim();
  const titleOk = !needsFamilyName || effectiveTitle.length >= 2;
  const parsedEmails = parseAllowedEmails(emailsInput);

  const handleSave = async () => {
    if (!viewPwOk || !downloadPwOk || !titleOk) return;
    setBusy(true);
    setError(null);
    try {
      let nextTree = data;
      if (needsFamilyName && effectiveTitle) {
        const finalTitle = /family tree/i.test(effectiveTitle) ? effectiveTitle : `${effectiveTitle} Family Tree`;
        onRenameTreeTitle?.(finalTitle);
        nextTree = { ...data, treeTitle: finalTitle };
      }
      const { id, photosRemoved } = await saveShare({
        existingId: editingId,
        tree: nextTree,
        preparedFor,
        viewPassword: viewPw.trim(),
        downloadPassword: downloadPw.trim() || null,
        allowedEmails: parsedEmails,
      });
      const url = getShareUrl(id);
      await copy(url);
      onShareSaved?.(id);
      setDoneLink({
        url,
        emails: parsedEmails,
        note: `${editingId ? 'Link updated' : 'Link created'} and copied.${
          photosRemoved ? ' Photos were left out because the tree is large.' : ''
        } Private notes like “Check:” were automatically left out.`,
      });
      setViewPw('');
      setDownloadPw('');
      setEmailsInput('');
      setEditingId(null);
      void refresh();
    } catch (e) {
      setError(
        e instanceof ShareNotReadyError
          ? 'Sharing needs Google sign-in to be set up first.'
          : 'Could not save the share link right now. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const showInbox = async (id: string) => {
    if (openComments === id) {
      setOpenComments(null);
      return;
    }
    setOpenComments(id);
    setComments([]);
    setCopyReqs([]);
    try {
      const [cList, rList] = await Promise.all([listComments(id), listCopyRequests(id)]);
      setComments(cList);
      setCopyReqs(rList);
      saveShareMeta({ lastSeenInboxAt: Date.now() });
      setNewByShare((prev) => ({ ...prev, [id]: rList.filter((r) => r.status === 'pending').length }));
      onInboxSeen?.();
    } catch {
      setError('Could not load comments and requests right now.');
    }
  };

  const openGmailInvite = (url: string, emails: string[]) => {
    const subject = encodeURIComponent(`${data.treeTitle || 'Family Tree'} — Private view link`);
    const body = encodeURIComponent(
      `Here is our private family tree link on ApnaParivar:\n${url}\n\n${
        emails.length > 0 ? 'Sign in with your invited Google email, then enter the password I will send separately.' : 'Enter the password I will send you separately.'
      }`
    );
    window.open(`https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(emails.join(','))}&su=${subject}&body=${body}`, '_blank');
  };

  const openWhatsAppInvite = (url: string) => {
    const text = encodeURIComponent(
      `Here is our private family tree link on ApnaParivar:\n${url}\n(I will send the password separately.)`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const input =
    'w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]';

  return (
    <ModalFrame title="Share view-only link" maxWidthClass="max-w-xl" onClose={onClose}>
      <div className="space-y-5 text-sm text-[#1C1917]">
        {!isSignedIn ? (
          <div className="space-y-3">
            <p className="text-[13px] text-[#57534E] leading-relaxed">
              Sign in with Google once. Your family stays locked with a password you choose — the people you send the
              link to can only view it.
            </p>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            {/* Create / update form */}
            <div className="space-y-3 rounded-2xl border border-[#E5E5E0] p-4">
              <p className="font-semibold">
                {editingId ? 'Update this link with the current tree' : `New link for “${data.treeTitle || 'Family Tree'}”`}
              </p>

              {needsFamilyName && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium">
                    Family name <span className="text-[#991B1B]">*</span>
                  </span>
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    placeholder="e.g. Dhyani Family Tree"
                    className={input}
                  />
                  <span className="text-[11px] text-[#66635E]">
                    Give your tree a family name before creating a share link.
                  </span>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium">
                  View password <span className="text-[#991B1B]">*</span>
                </span>
                <input
                  type="text"
                  enterKeyHint="done"
                  value={viewPw}
                  onChange={(e) => setViewPw(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete="off"
                  className={input}
                />
                {viewPw && !viewPwOk && <span className="text-[11px] text-[#991B1B]">Use at least 6 characters.</span>}
              </label>

              <button
                type="button"
                onClick={() => setShowMoreOptions((v) => !v)}
                className="text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
              >
                {showMoreOptions ? 'Hide extra options' : '+ Add download password or invite emails'}
              </button>

              {showMoreOptions && (
                <div className="space-y-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Download password (optional)</span>
                    <input
                      type="text"
                      enterKeyHint="done"
                      value={downloadPw}
                      onChange={(e) => setDownloadPw(e.target.value)}
                      placeholder="Leave empty — viewers can only view"
                      autoComplete="off"
                      className={input}
                    />
                    {downloadPw && !downloadPwOk && (
                      <span className="text-[11px] text-[#991B1B]">Use at least 6 characters, or leave empty.</span>
                    )}
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Restrict to specific emails (optional)</span>
                    <input
                      type="text"
                      enterKeyHint="done"
                      value={emailsInput}
                      onChange={(e) => setEmailsInput(e.target.value)}
                      placeholder="ravi@gmail.com, meera@gmail.com"
                      autoComplete="off"
                      className={input}
                    />
                    {parsedEmails.length > 0 && (
                      <span className="text-[11px] text-[#66635E]">
                        {parsedEmails.length} invited
                      </span>
                    )}
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!viewPwOk || !downloadPwOk || !titleOk || busy}
                  onClick={() => void handleSave()}
                  className="flex-1 min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {busy ? 'Saving…' : editingId ? 'Update link' : 'Create link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (editingId) {
                      setEditingId(null);
                      setEmailsInput('');
                    } else {
                      onClose();
                    }
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer"
                >
                  {editingId ? 'Cancel' : 'Done'}
                </button>
              </div>
            </div>

            {doneLink && (
              <div className="rounded-2xl bg-[#F2F8F4] border border-[#CBE0D1] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#14532D]">{doneLink.note}</p>
                <div className="flex items-center gap-2">
                  <input readOnly value={doneLink.url} className={`${input} text-xs`} onFocus={(e) => e.target.select()} />
                  <button
                    type="button"
                    onClick={() => void copy(doneLink.url, 'done')}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#CBE0D1] bg-white text-xs font-semibold text-[#14532D] cursor-pointer"
                  >
                    {copiedId === 'done' ? 'Copied!' : 'Copy link'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openGmailInvite(doneLink.url, doneLink.emails)}
                    className="min-h-[36px] px-3 rounded-xl bg-white border border-[#CBE0D1] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#14532D]" />
                    Open Gmail
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsAppInvite(doneLink.url)}
                    className="min-h-[36px] px-3 rounded-xl bg-white border border-[#CBE0D1] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#14532D]" />
                    Send on WhatsApp
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">{error}</p>
            )}

            {/* My links */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#66635E]">Your links</p>
              {loading && <p className="text-xs text-[#66635E]">Loading…</p>}
              {!loading && shares.length === 0 && !error && (
                <p className="text-xs text-[#66635E]">No links yet.</p>
              )}
              {shares.map((s) => {
                const badgeCount = newByShare[s.id] || 0;
                const shareUrl = getShareUrl(s.id);
                return (
                  <div key={s.id} className="rounded-2xl border border-[#E5E5E0] p-3 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold flex items-center gap-2">
                        {s.title}
                        {badgeCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#14532D] text-white text-[10.5px] font-semibold">
                            {badgeCount} new
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-[#66635E]">
                        {s.peopleCount} people · {s.downloadAllowed ? 'download with password' : 'no download'}
                        {s.allowedEmails.length > 0 ? ` · ${s.allowedEmails.length} email${s.allowedEmails.length === 1 ? '' : 's'}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => void copy(shareUrl, s.id)} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs font-medium cursor-pointer">
                        {copiedId === s.id ? 'Copied!' : 'Copy link'}
                      </button>
                      <button type="button" onClick={() => openGmailInvite(shareUrl, s.allowedEmails)} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer">
                        Gmail
                      </button>
                      <button type="button" onClick={() => openWhatsAppInvite(shareUrl)} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer">
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(s.id);
                          setEmailsInput(s.allowedEmails.join(', '));
                          setDoneLink(null);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer"
                      >
                        Update
                      </button>
                      <button
                        type="button"
                        onClick={() => void showInbox(s.id)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer"
                      >
                        {openComments === s.id ? 'Hide messages' : badgeCount > 0 ? `Messages (${badgeCount} new)` : 'Messages'}
                      </button>
                      {confirmStop === s.id ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteShare(s.id).catch(() => setError('Could not stop this link right now.'));
                              setConfirmStop(null);
                              void refresh();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#991B1B] text-white text-xs cursor-pointer"
                          >
                            Yes, stop sharing
                          </button>
                          <button type="button" onClick={() => setConfirmStop(null)} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer">
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setConfirmStop(s.id)} className="min-h-[36px] px-3 rounded-lg border border-[#FECACA] text-[#991B1B] text-xs cursor-pointer">
                          Stop sharing
                        </button>
                      )}
                    </div>

                    {openComments === s.id && (
                      <div className="space-y-2.5 pt-2 border-t border-[#EFECE6]">
                        {copyReqs.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">Copy requests</p>
                            {copyReqs.map((r) => (
                              <div key={r.id} className="rounded-xl bg-[#F4F8F5] border border-[#DCE8E0] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold truncate">{r.name}</p>
                                  <p className="text-[11px] text-[#57534E] truncate">{r.email}</p>
                                </div>
                                {r.status === 'approved' ? (
                                  <span className="text-[11px] font-semibold text-[#14532D]">Approved</span>
                                ) : (
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await approveCopyRequest(s.id, r.id).catch(() => setError('Could not approve right now.'));
                                        setCopyReqs((list) => list.map((x) => (x.id === r.id ? { ...x, status: 'approved' } : x)));
                                      }}
                                      className="min-h-[32px] px-3 rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await declineCopyRequest(s.id, r.id).catch(() => undefined);
                                        setCopyReqs((list) => list.filter((x) => x.id !== r.id));
                                      }}
                                      title="Removes quietly without notifying them"
                                      className="min-h-[32px] px-3 rounded-lg border border-[#E5E5E0] bg-white text-xs text-[#57534E] cursor-pointer"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">Comments</p>
                          {comments.length === 0 && <p className="text-xs text-[#66635E]">No comments yet.</p>}
                          {comments.map((c) => (
                            <div key={c.id} className="rounded-xl bg-[#F7F7F5] px-3 py-2">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-xs font-semibold">
                                  {c.name || 'Someone'}
                                  {c.personName ? <span className="font-normal text-[#66635E]"> · about {c.personName}</span> : null}
                                </span>
                                <span className="text-[10.5px] text-[#66635E]">{new Date(c.createdAt).toLocaleString()}</span>
                              </div>
                              <p className="text-[13px] mt-1 whitespace-pre-wrap">{c.message}</p>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteComment(s.id, c.id).catch(() => undefined);
                                  setComments((list) => list.filter((x) => x.id !== c.id));
                                }}
                                className="mt-1 text-[11px] text-[#66635E] hover:text-[#991B1B] cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </ModalFrame>
  );
}
