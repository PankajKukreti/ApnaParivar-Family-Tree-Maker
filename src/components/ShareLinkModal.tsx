import { useEffect, useState } from 'react';
import { FamilyTreeData } from '../types/family';
import { ModalFrame } from './Modals';
import {
  ShareComment,
  ShareNotReadyError,
  deleteComment,
  deleteShare,
  getShareUrl,
  listComments,
  listMyShares,
  saveShare,
} from '../utils/shareStore';

interface ShareLinkModalProps {
  data: FamilyTreeData;
  preparedFor: string;
  isSignedIn: boolean;
  onSignIn: () => Promise<unknown>;
  onClose: () => void;
}

type MyShare = { id: string; title: string; peopleCount: number; updatedAt: number; downloadAllowed: boolean };

/** Owner side: create / update / stop private view-only links and read viewers' comments */
export function ShareLinkModal({ data, preparedFor, isSignedIn, onSignIn, onClose }: ShareLinkModalProps) {
  const [shares, setShares] = useState<MyShare[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null); // null = new link
  const [viewPw, setViewPw] = useState('');
  const [downloadPw, setDownloadPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneLink, setDoneLink] = useState<{ url: string; note: string } | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<ShareComment[]>([]);
  const [confirmStop, setConfirmStop] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      setShares(await listMyShares());
    } catch (e) {
      setError(
        e instanceof ShareNotReadyError
          ? 'Sharing needs Google sign-in to be set up on this copy.'
          : 'Could not load your links. Check that the Firestore database is created and its rules are published.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSignedIn) void refresh();
  }, [isSignedIn]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* the link stays visible to copy by hand */
    }
  };

  const viewPwOk = viewPw.trim().length >= 6;
  const downloadPwOk = downloadPw.trim() === '' || downloadPw.trim().length >= 6;

  const handleSave = async () => {
    if (!viewPwOk || !downloadPwOk) return;
    setBusy(true);
    setError(null);
    try {
      const { id, photosRemoved } = await saveShare({
        existingId: editingId,
        tree: data,
        preparedFor,
        viewPassword: viewPw.trim(),
        downloadPassword: downloadPw.trim() || null,
      });
      const url = getShareUrl(id);
      await copy(url);
      setDoneLink({
        url,
        note: `${editingId ? 'Link updated' : 'Link created'} and copied.${photosRemoved ? ' Photos were left out because the tree is large.' : ''}`,
      });
      setViewPw('');
      setDownloadPw('');
      setEditingId(null);
      void refresh();
    } catch (e) {
      setError(
        e instanceof ShareNotReadyError
          ? 'Sharing needs Google sign-in to be set up on this copy.'
          : 'Could not save the link. Check that the Firestore database is created and its rules are published.'
      );
    } finally {
      setBusy(false);
    }
  };

  const showComments = async (id: string) => {
    if (openComments === id) {
      setOpenComments(null);
      return;
    }
    setOpenComments(id);
    setComments([]);
    try {
      setComments(await listComments(id));
    } catch {
      setError('Could not load comments right now.');
    }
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
              <label className="block space-y-1">
                <span className="text-xs font-medium">
                  View password <span className="text-[#991B1B]">*</span>
                </span>
                <input
                  type="text"
                  value={viewPw}
                  onChange={(e) => setViewPw(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete="off"
                  className={input}
                />
                {viewPw && !viewPwOk && <span className="text-[11px] text-[#991B1B]">Use at least 6 characters.</span>}
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">Download password (optional)</span>
                <input
                  type="text"
                  value={downloadPw}
                  onChange={(e) => setDownloadPw(e.target.value)}
                  placeholder="Leave empty — viewers cannot download or print"
                  autoComplete="off"
                  className={input}
                />
                {downloadPw && !downloadPwOk && (
                  <span className="text-[11px] text-[#991B1B]">Use at least 6 characters, or leave it empty.</span>
                )}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!viewPwOk || !downloadPwOk || busy}
                  onClick={() => void handleSave()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {busy ? 'Saving…' : editingId ? 'Update link' : 'Create link'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                {!viewPwOk && <span className="text-[11px] text-[#66635E]">Enter a view password to continue.</span>}
              </div>
              <p className="text-[11px] text-[#66635E] leading-snug">
                Send the password separately from the link (for example, the link on WhatsApp and the password by call).
                Passwords cannot be recovered — if one is forgotten, update the link with a new password.
              </p>
            </div>

            {doneLink && (
              <div className="rounded-2xl bg-[#F2F8F4] border border-[#CBE0D1] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#14532D]">{doneLink.note}</p>
                <div className="flex items-center gap-2">
                  <input readOnly value={doneLink.url} className={`${input} text-xs`} onFocus={(e) => e.target.select()} />
                  <button
                    type="button"
                    onClick={() => void copy(doneLink.url)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#CBE0D1] bg-white text-xs font-medium cursor-pointer"
                  >
                    Copy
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
              {shares.map((s) => (
                <div key={s.id} className="rounded-2xl border border-[#E5E5E0] p-3 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{s.title}</span>
                    <span className="text-[11px] text-[#66635E]">
                      {s.peopleCount} people · updated {new Date(s.updatedAt).toLocaleDateString()} ·{' '}
                      {s.downloadAllowed ? 'download with password' : 'no download'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => void copy(getShareUrl(s.id))} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer">
                      Copy link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(s.id);
                        setDoneLink(null);
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer"
                    >
                      Update with this tree / new password
                    </button>
                    <button type="button" onClick={() => void showComments(s.id)} className="min-h-[36px] px-3 rounded-lg border border-[#E5E5E0] text-xs cursor-pointer">
                      {openComments === s.id ? 'Hide comments' : 'Comments'}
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
                    <div className="space-y-2 pt-1">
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
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </ModalFrame>
  );
}
