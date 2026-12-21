import type { FamilyTreeData } from '../types/family';
import { getFirebaseAppOrNull, getSignedInUid, getSignedInEmail } from './googleAuth';
import { LockedData, lockWithPassword, makeShareId, unlockWithPassword } from './shareCrypto';

/**
 * Private view-only share links, stored in the owner's free Firebase (Firestore).
 * Only password-locked data is stored. Firestore rules: see firestore.rules in the repository.
 *   sharedTrees/{id}               → locked tree (owner can create / update / delete)
 *   sharedTrees/{id}/comments      → comments from viewers (anyone with the link can add, only owner reads)
 *   sharedTrees/{id}/copyRequests  → copy requests from email viewers (owner approves or silently declines)
 */

export interface SharedPayload {
  tree: FamilyTreeData;
  preparedFor?: string;
}

export interface ShareDoc extends LockedData {
  ownerUid: string;
  title: string;
  peopleCount: number;
  updatedAt: number;
  /** Present when downloading is allowed with a separate download password */
  downloadLock: LockedData | null;
  /** Optional invited emails (lowercase). When non-empty, viewers must also sign in with Google. */
  allowedEmails?: string[];
}

export interface ShareComment {
  id: string;
  name: string;
  message: string;
  personName: string;
  createdAt: number;
}

export interface CopyRequest {
  id: string;
  uid: string;
  email: string;
  name: string;
  status: 'pending' | 'approved';
  createdAt: number;
}

export interface MyShareSummary {
  id: string;
  title: string;
  peopleCount: number;
  updatedAt: number;
  downloadAllowed: boolean;
  allowedEmails: string[];
}

export class ShareNotReadyError extends Error {}

const MAX_BYTES = 850_000; // Firestore documents are limited to about 1 MB

const PRIVATE_NOTE_LINE_RE =
  /^\s*(check\s*:|unconfirmed\b|to\s*do\s*:|verify\s*:|private\s*:|draft\s*:|internal\s*:|ask\s+)/i;

/** Strip private owner notes (e.g. "Check: ...", "Unconfirmed ...") before sharing a tree */
export function stripPrivateNotes(notes?: string): string | undefined {
  if (!notes) return undefined;
  const cleanedLines = notes
    .split(/\r?\n/)
    .filter((line) => !PRIVATE_NOTE_LINE_RE.test(line) && !/\b(check:|unconfirmed\b)/i.test(line))
    .map((line) => line.trim())
    .filter(Boolean);
  return cleanedLines.length > 0 ? cleanedLines.join('\n') : undefined;
}

/** True when the tree still has a generic default title ("Family Tree") */
export function isGenericTreeTitle(title?: string): boolean {
  const clean = (title || '').trim();
  return !clean || /^(my\s+)?family\s+tree$/i.test(clean);
}

/** Normalize comma/space/newline-separated email list */
export function parseAllowedEmails(raw: string | string[]): string[] {
  const list = Array.isArray(raw) ? raw : raw.split(/[\s,;]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = item.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) continue;
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out.slice(0, 50);
}

async function db() {
  const app = getFirebaseAppOrNull();
  if (!app) throw new ShareNotReadyError('Google sign-in is not set up on this copy yet.');
  const fs = await import('firebase/firestore');
  return { fs, firestore: fs.getFirestore(app) };
}

/** Strips private notes and trims photos when the tree is too big for one share */
function packTree(tree: FamilyTreeData, preparedFor: string): { json: string; photosRemoved: boolean } {
  const light: FamilyTreeData = JSON.parse(JSON.stringify(tree));
  Object.values(light.people).forEach((p) => {
    p.album = [];
    delete p.coverUrl;
    const safeNotes = stripPrivateNotes(p.notes);
    if (safeNotes) p.notes = safeNotes;
    else delete p.notes;
  });
  let json = JSON.stringify({ tree: light, preparedFor } satisfies SharedPayload);
  let photosRemoved = false;
  if (json.length > MAX_BYTES) {
    Object.values(light.people).forEach((p) => {
      delete p.photoUrl;
    });
    json = JSON.stringify({ tree: light, preparedFor } satisfies SharedPayload);
    photosRemoved = true;
  }
  return { json, photosRemoved };
}

function requireOwner(): string {
  const uid = getSignedInUid();
  if (!uid) throw new Error('Please sign in with Google first.');
  return uid;
}

export function getShareUrl(id: string): string {
  const base =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/';
  return `${base}?family=${encodeURIComponent(id)}`;
}

/** Creates a new link, or replaces the content of an existing one (same link, new data / passwords / emails) */
export async function saveShare(opts: {
  existingId?: string | null;
  tree: FamilyTreeData;
  preparedFor: string;
  viewPassword: string;
  downloadPassword: string | null;
  allowedEmails?: string[];
}): Promise<{ id: string; photosRemoved: boolean }> {
  const uid = requireOwner();
  const { fs, firestore } = await db();
  const { json, photosRemoved } = packTree(opts.tree, opts.preparedFor);
  const locked = await lockWithPassword(json, opts.viewPassword);
  const downloadLock = opts.downloadPassword ? await lockWithPassword('download-ok', opts.downloadPassword) : null;
  const id = opts.existingId || makeShareId(opts.tree.treeTitle || 'family');
  const docData: ShareDoc = {
    ...locked,
    ownerUid: uid,
    title: opts.tree.treeTitle || 'Family Tree',
    peopleCount: Object.keys(opts.tree.people).length,
    updatedAt: Date.now(),
    downloadLock,
    allowedEmails: parseAllowedEmails(opts.allowedEmails || []),
  };
  await fs.setDoc(fs.doc(firestore, 'sharedTrees', id), docData);
  return { id, photosRemoved };
}

export async function deleteShare(id: string): Promise<void> {
  requireOwner();
  const { fs, firestore } = await db();
  // Best-effort cleanup of comments and copy requests so stopped links leave zero clutter
  try {
    const commentsSnap = await fs.getDocs(fs.collection(firestore, 'sharedTrees', id, 'comments'));
    await Promise.all(commentsSnap.docs.map((d) => fs.deleteDoc(d.ref)));
    const reqSnap = await fs.getDocs(fs.collection(firestore, 'sharedTrees', id, 'copyRequests'));
    await Promise.all(reqSnap.docs.map((d) => fs.deleteDoc(d.ref)));
  } catch {
    /* ignore cleanup error and still remove parent share */
  }
  await fs.deleteDoc(fs.doc(firestore, 'sharedTrees', id));
}

export async function listMyShares(): Promise<MyShareSummary[]> {
  const uid = requireOwner();
  const { fs, firestore } = await db();
  const snap = await fs.getDocs(fs.query(fs.collection(firestore, 'sharedTrees'), fs.where('ownerUid', '==', uid)));
  return snap.docs
    .map((d) => {
      const v = d.data() as ShareDoc;
      return {
        id: d.id,
        title: v.title,
        peopleCount: v.peopleCount,
        updatedAt: v.updatedAt,
        downloadAllowed: Boolean(v.downloadLock),
        allowedEmails: Array.isArray(v.allowedEmails) ? v.allowedEmails : [],
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Viewer: fetch the locked tree (no sign-in needed to check metadata) */
export async function loadShare(id: string): Promise<ShareDoc | null> {
  const { fs, firestore } = await db();
  const snap = await fs.getDoc(fs.doc(firestore, 'sharedTrees', id));
  return snap.exists() ? (snap.data() as ShareDoc) : null;
}

export async function openShare(docData: ShareDoc, password: string): Promise<SharedPayload | null> {
  const json = await unlockWithPassword(docData, password);
  if (!json) return null;
  try {
    return JSON.parse(json) as SharedPayload;
  } catch {
    return null;
  }
}

export async function checkDownloadPassword(docData: ShareDoc, password: string): Promise<boolean> {
  if (!docData.downloadLock) return false;
  return (await unlockWithPassword(docData.downloadLock, password)) === 'download-ok';
}

export async function addComment(id: string, c: { name: string; message: string; personName: string }): Promise<void> {
  const { fs, firestore } = await db();
  await fs.addDoc(fs.collection(firestore, 'sharedTrees', id, 'comments'), {
    name: c.name.trim().slice(0, 60),
    message: c.message.trim().slice(0, 800),
    personName: c.personName.trim().slice(0, 80),
    createdAt: Date.now(),
  });
}

export async function listComments(id: string): Promise<ShareComment[]> {
  requireOwner();
  const { fs, firestore } = await db();
  const snap = await fs.getDocs(fs.collection(firestore, 'sharedTrees', id, 'comments'));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ShareComment, 'id'>) }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteComment(id: string, commentId: string): Promise<void> {
  requireOwner();
  const { fs, firestore } = await db();
  await fs.deleteDoc(fs.doc(firestore, 'sharedTrees', id, 'comments', commentId));
}

/** Signed-in email viewer asks the owner for their own editable copy */
export async function submitCopyRequest(id: string, name: string): Promise<'pending' | 'approved'> {
  const uid = getSignedInUid();
  const email = getSignedInEmail();
  if (!uid || !email) throw new Error('Please sign in with Google first.');
  const { fs, firestore } = await db();
  const ref = fs.doc(firestore, 'sharedTrees', id, 'copyRequests', uid);
  const existing = await fs.getDoc(ref);
  if (existing.exists()) {
    const data = existing.data() as Omit<CopyRequest, 'id'>;
    return data.status === 'approved' ? 'approved' : 'pending';
  }
  await fs.setDoc(ref, {
    uid,
    email,
    name: (name || email.split('@')[0] || 'Family Member').trim().slice(0, 80),
    status: 'pending',
    createdAt: Date.now(),
  });
  return 'pending';
}

/** Signed-in viewer checks silently whether their request was approved (never reveals decline) */
export async function getMyCopyRequestStatus(id: string): Promise<'none' | 'pending' | 'approved'> {
  const uid = getSignedInUid();
  if (!uid) return 'none';
  try {
    const { fs, firestore } = await db();
    const snap = await fs.getDoc(fs.doc(firestore, 'sharedTrees', id, 'copyRequests', uid));
    if (!snap.exists()) return 'none';
    const data = snap.data() as { status?: string };
    return data.status === 'approved' ? 'approved' : 'pending';
  } catch {
    return 'none';
  }
}

export async function listCopyRequests(id: string): Promise<CopyRequest[]> {
  requireOwner();
  const { fs, firestore } = await db();
  const snap = await fs.getDocs(fs.collection(firestore, 'sharedTrees', id, 'copyRequests'));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<CopyRequest, 'id'>) }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function approveCopyRequest(id: string, reqId: string): Promise<void> {
  requireOwner();
  const { fs, firestore } = await db();
  await fs.updateDoc(fs.doc(firestore, 'sharedTrees', id, 'copyRequests', reqId), {
    status: 'approved',
  });
}

/** Silent decline: simply removes the request without notifying the viewer */
export async function declineCopyRequest(id: string, reqId: string): Promise<void> {
  requireOwner();
  const { fs, firestore } = await db();
  await fs.deleteDoc(fs.doc(firestore, 'sharedTrees', id, 'copyRequests', reqId));
}

/** Count unread comments + pending copy requests across all owner share links */
export async function getOwnerNewInboxCounts(
  shares: MyShareSummary[],
  lastSeenAt: number
): Promise<{ totalNew: number; byShareId: Record<string, number> }> {
  const byShareId: Record<string, number> = {};
  let totalNew = 0;
  await Promise.all(
    shares.map(async (s) => {
      try {
        const [comments, reqs] = await Promise.all([listComments(s.id), listCopyRequests(s.id)]);
        const newComments = comments.filter((c) => c.createdAt > lastSeenAt).length;
        const pendingReqs = reqs.filter((r) => r.status === 'pending').length;
        const count = newComments + pendingReqs;
        byShareId[s.id] = count;
        totalNew += count;
      } catch {
        byShareId[s.id] = 0;
      }
    })
  );
  return { totalNew, byShareId };
}

/** The viewer's device remembers the view password for 15 days, then asks again */
const REMEMBER_DAYS = 15;
export function rememberViewPassword(id: string, password: string): void {
  try {
    localStorage.setItem(`family_tree_v1_view_${id}`, JSON.stringify({ password, until: Date.now() + REMEMBER_DAYS * 864e5 }));
  } catch {
    /* ignore */
  }
}
export function recallViewPassword(id: string): string | null {
  try {
    const raw = localStorage.getItem(`family_tree_v1_view_${id}`);
    if (!raw) return null;
    const v = JSON.parse(raw) as { password: string; until: number };
    if (!v.until || Date.now() > v.until) {
      localStorage.removeItem(`family_tree_v1_view_${id}`);
      return null;
    }
    return v.password;
  } catch {
    return null;
  }
}
export function forgetViewPassword(id: string): void {
  try {
    localStorage.removeItem(`family_tree_v1_view_${id}`);
  } catch {
    /* ignore */
  }
}
