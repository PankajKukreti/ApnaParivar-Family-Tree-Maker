import type { FamilyTreeData } from '../types/family';
import { getFirebaseAppOrNull, getSignedInUid } from './googleAuth';
import { LockedData, lockWithPassword, makeShareId, unlockWithPassword } from './shareCrypto';

/**
 * Private view-only share links, stored in the owner's free Firebase (Firestore).
 * Only password-locked data is stored. Firestore rules: see firestore.rules in the repository.
 *   sharedTrees/{id}            → locked tree (owner can create / update / delete)
 *   sharedTrees/{id}/comments   → comments from viewers (anyone with the link can add, only the owner can read)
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
}

export interface ShareComment {
  id: string;
  name: string;
  message: string;
  personName: string;
  createdAt: number;
}

export class ShareNotReadyError extends Error {}

const MAX_BYTES = 850_000; // Firestore documents are limited to about 1 MB

async function db() {
  const app = getFirebaseAppOrNull();
  if (!app) throw new ShareNotReadyError('Google sign-in is not set up on this copy yet.');
  const fs = await import('firebase/firestore');
  return { fs, firestore: fs.getFirestore(app) };
}

/** Removes photos when the tree is too big for one share (names and links always stay) */
function packTree(tree: FamilyTreeData, preparedFor: string): { json: string; photosRemoved: boolean } {
  const light: FamilyTreeData = JSON.parse(JSON.stringify(tree));
  Object.values(light.people).forEach((p) => {
    p.album = [];
    delete p.coverUrl;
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

/** Creates a new link, or replaces the content of an existing one (same link, new data / passwords) */
export async function saveShare(opts: {
  existingId?: string | null;
  tree: FamilyTreeData;
  preparedFor: string;
  viewPassword: string;
  downloadPassword: string | null;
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
  };
  await fs.setDoc(fs.doc(firestore, 'sharedTrees', id), docData);
  return { id, photosRemoved };
}

export async function deleteShare(id: string): Promise<void> {
  requireOwner();
  const { fs, firestore } = await db();
  await fs.deleteDoc(fs.doc(firestore, 'sharedTrees', id));
}

export async function listMyShares(): Promise<Array<{ id: string; title: string; peopleCount: number; updatedAt: number; downloadAllowed: boolean }>> {
  const uid = requireOwner();
  const { fs, firestore } = await db();
  const snap = await fs.getDocs(fs.query(fs.collection(firestore, 'sharedTrees'), fs.where('ownerUid', '==', uid)));
  return snap.docs
    .map((d) => {
      const v = d.data() as ShareDoc;
      return { id: d.id, title: v.title, peopleCount: v.peopleCount, updatedAt: v.updatedAt, downloadAllowed: Boolean(v.downloadLock) };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Viewer: fetch the locked tree (no sign-in needed) */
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
