import { useEffect, useState } from 'react';
import { Mail, MessageCircle, Share2 } from 'lucide-react';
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
  const [openShareMenu, setOpenShareMenu] = useState<string | null>(null);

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
                  name="ap-share-code"
                  enterKeyHint="done"
                  value={viewPw}
                  onChange={(e) => setViewPw(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  placeholder="6+ characters"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  className={input}
                />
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
                      name="ap-share-dl-code"
                      enterKeyHint="done"
                      value={downloadPw}
                      onChange={(e) => setDownloadPw(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      placeholder="6+ characters (empty = view only)"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-bwignore="true"
                      data-form-type="other"
                      className={input}
                    />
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

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={!viewPwOk || !downloadPwOk || !titleOk || busy}
                  onClick={() => void handleSave()}
                  className="btn-disabled-clean w-full min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                >
                  {busy ? 'Saving…' : editingId ? 'Update link' : 'Create link'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setEmailsInput('');
                    }}
                    className="w-full min-h-[40px] px-4 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#57544F] cursor-pointer"
                  >
                    Cancel update
                  </button>
                )}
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
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#CBE0D1] bg-white text-xs font-semibold text-[#14532D] cursor-pointer shrink-0"
                  >
                    {copiedId === 'done' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openGmailInvite(doneLink.url, doneLink.emails)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#CBE0D1] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#14532D]" />
                    Gmail
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsAppInvite(doneLink.url)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#CBE0D1] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#14532D]" />
                    WhatsApp
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">{error}</p>
            )}

            {/* My links */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#66635E]">Your links</p>
              {loading && <p className="text-xs text-[#66635E]">Loading…</p>}
              {!loading && shares.length === 0 && !error && (
                <p className="text-xs text-[#66635E]">No links yet.</p>
              )}
              {shares.map((s) => {
                const badgeCount = newByShare[s.id] || 0;
                const shareUrl = getShareUrl(s.id);
                return (
                  <div key={s.id} className="rounded-2xl border border-[#E5E5E0] bg-white p-3.5 space-y-3">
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
                        {s.peopleCount} people · {s.downloadAllowed ? 'PDF with password' : 'view only'}
                        {s.allowedEmails.length > 0 ? ` · ${s.allowedEmails.length} email${s.allowedEmails.length === 1 ? '' : 's'}` : ''}
                      </span>
                    </div>

                    {/* Row 1: Copy link + Share */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void copy(shareUrl, s.id)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#FAF9F7] hover:bg-[#F1EFE9] border border-[#E5E5E0] text-xs font-semibold text-[#1C1917] cursor-pointer"
                      >
                        {copiedId === s.id ? 'Copied!' : 'Copy link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.share) {
                            void navigator
                              .share({
                                title: s.title,
                                text: 'Here is our private family tree link on ApnaParivar (password sent separately).',
                                url: shareUrl,
                              })
                              .catch(() => undefined);
                          } else {
                            setOpenShareMenu((cur) => (cur === s.id ? null : s.id));
                          }
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-[#EEF5F0] hover:bg-[#E1EEE5] border border-[#CBE0D1] text-xs font-semibold text-[#14532D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share
                      </button>
                    </div>

                    {openShareMenu === s.id && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => openWhatsAppInvite(shareUrl)}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-[#E5E5E0] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#14532D]" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => openGmailInvite(shareUrl, s.allowedEmails)}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-[#E5E5E0] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#14532D]" />
                          Gmail
                        </button>
                      </div>
                    )}

                    {/* Row 2: Update + Messages */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(s.id);
                          setEmailsInput(s.allowedEmails.join(', '));
                          setDoneLink(null);
                        }}
                        className="min-h-[38px] px-3 rounded-xl border border-[#E5E5E0] hover:bg-[#F7F7F5] text-xs font-medium text-[#44403C] cursor-pointer"
                      >
                        Update
                      </button>
                      <button
                        type="button"
                        onClick={() => void showInbox(s.id)}
                        className="min-h-[38px] px-3 rounded-xl border border-[#E5E5E0] hover:bg-[#F7F7F5] text-xs font-medium text-[#44403C] cursor-pointer"
                      >
                        {openComments === s.id ? 'Hide messages' : badgeCount > 0 ? `Messages (${badgeCount})` : 'Messages'}
                      </button>
                    </div>

                    {/* Clear danger action with plain explanation */}
                    {confirmStop === s.id ? (
                      <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 space-y-2">
                        <p className="text-xs text-[#991B1B] leading-snug">
                          Stops the link from working for everyone. Your family tree stays safe.
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteShare(s.id).catch(() => setError('Could not delete this link right now.'));
                              setConfirmStop(null);
                              void refresh();
                            }}
                            className="min-h-[38px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                          >
                            Yes, delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmStop(null)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E5E5E0] bg-white text-xs font-medium text-[#44403C] cursor-pointer"
                          >
                            Keep link
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmStop(s.id)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/60 hover:bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold cursor-pointer"
                      >
                        Delete link
                      </button>
                    )}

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
