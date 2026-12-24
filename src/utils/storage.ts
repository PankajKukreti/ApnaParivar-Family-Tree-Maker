import { EncouragementState, FamilyTreeData, FeedbackEntry, RoleMode, Suggestion } from '../types/family';
import { SAMPLE_FAMILY_DATA } from '../data/sampleFamily';

export const STORAGE_KEYS = {
  TREE: 'family_tree_v1_data',
  ROLE: 'family_tree_v1_role',
  SUGGESTIONS: 'family_tree_v1_suggestions',
  FEEDBACK: 'family_tree_v1_feedback',
  ENCOURAGEMENT: 'family_tree_v1_encouragement',
  LAST_FEEDBACK_TS: 'family_tree_v1_last_feedback_ts',
  LAST_SUGGESTION_TS: 'family_tree_v1_last_suggestion_ts',
  DRAFT: 'family_tree_v1_draft',
  LAST_SELECTED: 'family_tree_v1_last_selected',
} as const;

export interface SavedFormDraft {
  modalType: 'createMember' | 'editMember' | 'addSpouse' | 'addChildren' | 'addParents';
  personId?: string;
  values: Record<string, unknown>;
  savedAt: string;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function sanitizeText(value: string, maxLength = 200): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:image/jpeg;base64,') || url.startsWith('data:image/png;base64,') || url.startsWith('data:image/webp;base64,')) {
    return true;
  }
  return false;
}

export function isValidTreeData(raw: unknown): raw is FamilyTreeData {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<FamilyTreeData>;
  if (!candidate.people || typeof candidate.people !== 'object') return false;
  if (!candidate.unions || typeof candidate.unions !== 'object') return false;
  return Object.keys(candidate.people).length > 0;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export function loadTreeData(): FamilyTreeData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TREE);
    if (!raw) return cloneTree(SAMPLE_FAMILY_DATA);
    const parsed: unknown = JSON.parse(raw);
    if (isValidTreeData(parsed)) {
      return parsed;
    }
    return cloneTree(SAMPLE_FAMILY_DATA);
  } catch {
    return cloneTree(SAMPLE_FAMILY_DATA);
  }
}

export function saveTreeData(data: FamilyTreeData): SaveResult {
  try {
    const payload = JSON.stringify({
      ...data,
      updatedAt: new Date().toISOString(),
    });
    window.localStorage.setItem(STORAGE_KEYS.TREE, payload);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Save space on this device is full. Download your tree and remove extra large photos.',
    };
  }
}

export function cloneTree(data: FamilyTreeData): FamilyTreeData {
  return JSON.parse(JSON.stringify(data)) as FamilyTreeData;
}

export function loadRoleMode(): RoleMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ROLE);
    return raw === 'master' ? 'master' : 'guest';
  } catch {
    return 'guest';
  }
}

export function saveRoleMode(role: RoleMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.ROLE, role);
  } catch {
    // ignore storage errors for role preference
  }
}

export function loadSuggestions(): Suggestion[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SUGGESTIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSuggestions(items: Suggestion[]): SaveResult {
  try {
    window.localStorage.setItem(STORAGE_KEYS.SUGGESTIONS, JSON.stringify(items.slice(0, 100)));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save note — save space on this device is full.' };
  }
}

export function loadFeedback(): FeedbackEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFeedback(items: FeedbackEntry[]): SaveResult {
  try {
    window.localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(items.slice(0, 50)));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save feedback on this device.' };
  }
}

export function checkCooldown(key: string, cooldownMs: number): number {
  try {
    const last = Number(window.localStorage.getItem(key) || '0');
    const remaining = last + cooldownMs - Date.now();
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  } catch {
    return 0;
  }
}

export function markCooldown(key: string): void {
  try {
    window.localStorage.setItem(key, String(Date.now()));
  } catch {
    // ignore
  }
}

export function trackEncouragementVisit(): EncouragementState {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ENCOURAGEMENT);
    const parsed: EncouragementState = raw
      ? JSON.parse(raw)
      : { visitDates: [], actionsCount: 0 };
    const visitDates = Array.isArray(parsed.visitDates) ? parsed.visitDates : [];
    const nextDates = [...visitDates, today].slice(-20);
    const next: EncouragementState = {
      visitDates: nextDates,
      actionsCount: Number(parsed.actionsCount) || 0,
      dismissedMessageId: parsed.dismissedMessageId,
    };
    window.localStorage.setItem(STORAGE_KEYS.ENCOURAGEMENT, JSON.stringify(next));
    return next;
  } catch {
    return { visitDates: [today], actionsCount: 0 };
  }
}

export function incrementEncouragementAction(): EncouragementState {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ENCOURAGEMENT);
    const parsed: EncouragementState = raw
      ? JSON.parse(raw)
      : { visitDates: [today], actionsCount: 0 };
    const next: EncouragementState = {
      visitDates: Array.isArray(parsed.visitDates) ? parsed.visitDates : [today],
      actionsCount: (Number(parsed.actionsCount) || 0) + 1,
      dismissedMessageId: parsed.dismissedMessageId,
    };
    window.localStorage.setItem(STORAGE_KEYS.ENCOURAGEMENT, JSON.stringify(next));
    return next;
  } catch {
    return { visitDates: [today], actionsCount: 1 };
  }
}

export function dismissEncouragement(messageId: string): EncouragementState {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ENCOURAGEMENT);
    const parsed: EncouragementState = raw
      ? JSON.parse(raw)
      : { visitDates: [today], actionsCount: 0 };
    const next: EncouragementState = { ...parsed, dismissedMessageId: messageId };
    window.localStorage.setItem(STORAGE_KEYS.ENCOURAGEMENT, JSON.stringify(next));
    return next;
  } catch {
    return { visitDates: [today], actionsCount: 0, dismissedMessageId: messageId };
  }
}

export function getEarnedEncouragement(state: EncouragementState): { id: string; text: string } | null {
  const today = new Date().toISOString().slice(0, 10);
  const visitsToday = state.visitDates.filter((d) => d === today).length;
  if (state.actionsCount >= 3 && state.dismissedMessageId !== 'builder-3') {
    return {
      id: 'builder-3',
      text: 'Nice progress preserving your family history.',
    };
  }
  if (visitsToday >= 2 && state.dismissedMessageId !== `return-${today}`) {
    return {
      id: `return-${today}`,
      text: 'Good to see you back exploring your roots today.',
    };
  }
  return null;
}

export function compressImageFile(
  file: File,
  maxDim = 256,
  quality = 0.82,
  squareCrop = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Image is larger than 12 MB. Please pick a smaller photo.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('This image could not be decoded.'));
      img.onload = () => {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');

        let sx = 0;
        let sy = 0;
        let sw = iw;
        let sh = ih;
        let dw = iw;
        let dh = ih;

        if (squareCrop) {
          const side = Math.min(iw, ih);
          sx = (iw - side) / 2;
          // Bias slightly upward so heads/faces aren't cropped on tall portraits
          sy = (ih - side) * 0.18;
          sw = side;
          sh = side;
          dw = Math.min(maxDim, side);
          dh = dw;
        } else {
          const scale = Math.min(1, maxDim / Math.max(iw, ih));
          dw = Math.max(1, Math.round(iw * scale));
          dh = Math.max(1, Math.round(ih * scale));
        }

        canvas.width = Math.max(1, Math.round(dw));
        canvas.height = Math.max(1, Math.round(dh));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image resizing is unavailable in this browser.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

        // Prefer lightweight WebP when supported for crispness at tiny file size; fallback to JPEG
        const webp = canvas.toDataURL('image/webp', quality);
        const out = webp.startsWith('data:image/webp')
          ? webp
          : canvas.toDataURL('image/jpeg', quality);
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const BACKUP_SEQ_KEY = 'family_tree_v1_backup_seq';

function getReadableDateTag(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(now.getDate()).padStart(2, '0')}-${months[now.getMonth()]}-${now.getFullYear()}`;
}

function nextDailyCounter(prefix: string): number {
  const dateTag = getReadableDateTag();
  try {
    const raw = window.localStorage.getItem(BACKUP_SEQ_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const key = `${prefix}:${dateTag}`;
    const next = (parsed[key] || 0) + 1;
    parsed[key] = next;
    window.localStorage.setItem(BACKUP_SEQ_KEY, JSON.stringify(parsed));
    return next;
  } catch {
    return 1;
  }
}

export function exportTreeJson(data: FamilyTreeData): string {
  const safeName = sanitizeText(data.treeTitle || 'family-tree', 40)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'family-tree';
  const dateTag = getReadableDateTag();
  const seq = nextDailyCounter(safeName);
  const filename = `${safeName}-${dateTag}-${seq}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function loadFormDraft(): SavedFormDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedFormDraft>;
    if (!parsed.modalType || !parsed.values || typeof parsed.values !== 'object') return null;
    return parsed as SavedFormDraft;
  } catch {
    return null;
  }
}

export function saveFormDraft(draft: SavedFormDraft): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draft));
  } catch {
    // ignore draft quota errors silently
  }
}

export function clearFormDraft(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.DRAFT);
  } catch {
    // ignore
  }
}

export function loadLastSelectedId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.LAST_SELECTED) || null;
  } catch {
    return null;
  }
}

export function saveLastSelectedId(personId: string | null): void {
  try {
    if (personId) window.localStorage.setItem(STORAGE_KEYS.LAST_SELECTED, personId);
    else window.localStorage.removeItem(STORAGE_KEYS.LAST_SELECTED);
  } catch {
    // ignore
  }
}



/** "Chart prepared for" details printed at the bottom right of every PDF page (kept on this device only) */
const PREPARED_FOR_KEY = 'family_tree_v1_prepared_for';
export function loadPreparedFor(): string {
  try {
    return localStorage.getItem(PREPARED_FOR_KEY) || '';
  } catch {
    return '';
  }
}
export function savePreparedFor(text: string): void {
  try {
    localStorage.setItem(PREPARED_FOR_KEY, text.slice(0, 400));
  } catch {
    /* storage unavailable — PDF simply prints without it */
  }
}

/** Remembers the "Names only" card view */
const COMPACT_KEY = 'family_tree_v1_names_only';
/** null = not chosen yet (big families then start in "Names only" automatically) */
export function loadNamesOnly(): boolean | null {
  try {
    const v = localStorage.getItem(COMPACT_KEY);
    return v === null ? null : v === '1';
  } catch {
    return null;
  }
}

export function saveNamesOnly(on: boolean): void {
  try {
    localStorage.setItem(COMPACT_KEY, on ? '1' : '0');
  } catch {
    /* ignore */
  }
}

/** Pin "This is me" person id on this device (scoped separately for main app vs share links) */
export function loadPinnedPersonId(scope = 'main'): string | null {
  try {
    return localStorage.getItem(`family_tree_v1_pinned_me_${scope}`) || null;
  } catch {
    return null;
  }
}

export function savePinnedPersonId(personId: string | null, scope = 'main'): void {
  try {
    const key = `family_tree_v1_pinned_me_${scope}`;
    if (personId) localStorage.setItem(key, personId);
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Remembers the owner's last-used PDF open code on this device only (never synced online) */
const LAST_PDF_PASSWORD_KEY = 'family_tree_v1_last_pdf_pw';
export function loadLastPdfPassword(): string {
  try {
    return localStorage.getItem(LAST_PDF_PASSWORD_KEY) || '';
  } catch {
    return '';
  }
}
export function saveLastPdfPassword(pw: string): void {
  try {
    const clean = pw.trim().slice(0, 64);
    if (clean) localStorage.setItem(LAST_PDF_PASSWORD_KEY, clean);
  } catch {
    /* ignore */
  }
}

/** Lightweight fingerprint to detect whether the tree changed since the last share update */
export function computeTreeSignature(tree: { treeTitle?: string; people: Record<string, unknown>; unions: Record<string, unknown>; updatedAt?: string }): string {
  const peopleCount = Object.keys(tree.people).length;
  const unionCount = Object.keys(tree.unions).length;
  return `${tree.treeTitle || ''}|${peopleCount}|${unionCount}|${tree.updatedAt || ''}`;
}

export interface ShareMetaState {
  lastSharedId?: string;
  lastSharedSignature?: string;
  dismissedUpdateForSig?: string;
  lastSeenInboxAt?: number;
}

const SHARE_META_KEY = 'family_tree_v1_share_meta';
export function loadShareMeta(): ShareMetaState {
  try {
    const raw = localStorage.getItem(SHARE_META_KEY);
    return raw ? (JSON.parse(raw) as ShareMetaState) : {};
  } catch {
    return {};
  }
}

export function saveShareMeta(patch: Partial<ShareMetaState>): ShareMetaState {
  const next = { ...loadShareMeta(), ...patch };
  try {
    localStorage.setItem(SHARE_META_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

/** Clear all private family tree & account keys on Sign out (preserves harmless UI prefs: lang, quickstart_seen, tap_hint_seen) */
export function clearPrivateStorageKeys(): void {
  const exactKeys = [
    STORAGE_KEYS.TREE,
    STORAGE_KEYS.SUGGESTIONS,
    STORAGE_KEYS.FEEDBACK,
    STORAGE_KEYS.ENCOURAGEMENT,
    STORAGE_KEYS.LAST_FEEDBACK_TS,
    STORAGE_KEYS.LAST_SUGGESTION_TS,
    STORAGE_KEYS.DRAFT,
    STORAGE_KEYS.LAST_SELECTED,
    PREPARED_FOR_KEY,
    LAST_PDF_PASSWORD_KEY,
    SHARE_META_KEY,
    'family_tree_v1_google_sheet_id',
    'family_tree_v1_google_sheet_tab',
  ];
  try {
    exactKeys.forEach((k) => window.localStorage.removeItem(k));
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('family_tree_v1_pinned_me_')) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}
