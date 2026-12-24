import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { FamilyTreeData, MARITAL_LABELS, Person } from '../types/family';
import {
  SelectionContext,
  getChildrenIdsForPerson,
  getLifespanText,
  getParentIds,
  getSpouseSummary,
  ordinal,
  COMPACT_CARDS,
  BIG_FAMILY_SIZE,
  formatFullName,
  isUnknownName,
} from './lineage';
import { getResolvedPhotoUrl } from '../assets/sampleImages';
import { loadPreparedFor } from './storage';

/** One family name everywhere: preview title, PDF heading and file name */
export function getPdfTitle(data: FamilyTreeData, lineOfName: string | null): string {
  const base = data.treeTitle || 'Family Tree';
  return lineOfName ? `${base} — ${lineOfName}'s line` : base;
}
export function getPdfFilename(data: FamilyTreeData, lineOfName: string | null, paper: 'a4' | 'a3'): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateTag = `${String(now.getDate()).padStart(2, '0')}-${months[now.getMonth()]}-${now.getFullYear()}`;
  const base = sanitizePdfFilename(getPdfTitle(data, lineOfName).replace(/'s line$/, 's line')).replace(/\.pdf$/, '');
  return paper === 'a3' ? `${base}-${dateTag}-A3.pdf` : `${base}-${dateTag}.pdf`;
}
/** Strong random internal password used only to block editing/copying of exported PDFs */
function generateStrongOwnerPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const rnd = crypto.getRandomValues(new Uint8Array(16));
  let s = '';
  for (let i = 0; i < rnd.length; i++) s += chars[rnd[i] % chars.length];
  return `AP-${s}`;
}

/** Generate a short, easy-to-remember 5–6 character PDF code (e.g. PAN92 or PAN26) */
export function generatePdfPassword(
  hintName?: string | null,
  birthDate?: string | null,
  variant = 0
): string {
  const cleanedName = (hintName || '')
    .replace(/\b(mr|mrs|miss|ms|dr|late|shri|smt|prof)\.?\s+/gi, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  const base3 = (cleanedName.slice(0, 3) || 'FAM').padEnd(3, 'X');
  const base4 = (cleanedName.slice(0, 4) || 'FAM').slice(0, 4);

  const curYear = String(new Date().getFullYear()).slice(-2);
  const birthYearMatch = (birthDate || '').match(/\b(1[89]\d{2}|20\d{2})\b/);
  const birthYY = birthYearMatch ? birthYearMatch[1].slice(-2) : null;
  const dmMatch = (birthDate || '').match(/\b(\d{1,2})[/-](\d{1,2})\b/);
  const birthDD = dmMatch ? dmMatch[1].padStart(2, '0') : null;

  const presets: string[] = [];
  if (birthYY) presets.push(`${base3}${birthYY}`);
  presets.push(`${base3}${curYear}`);
  if (birthDD && birthYY) presets.push(`${base3}${birthDD}`);
  if (base4.length === 4) presets.push(`${base4}${birthYY || curYear}`);

  const uniquePresets = Array.from(new Set(presets));
  if (variant < uniquePresets.length) {
    return uniquePresets[variant];
  }

  // After cycling the memorable presets, append 2 easy digits to the first 3 letters
  const rnd = crypto.getRandomValues(new Uint8Array(2));
  const twoDigits = `${rnd[0] % 10}${rnd[1] % 10}`;
  return `${base3}${twoDigits}`;
}

/** Live app address (used for the header link and the QR code) */
export function getAppUrl(): string {
  return typeof window !== 'undefined' && window.location.origin.startsWith('http')
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/';
}

function sanitizePdfFilename(title: string): string {
  const clean = title
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return `${clean || 'Family-Tree'}.pdf`;
}

function truncateText(doc: jsPDF, text: string, maxWidth: number): string {
  if (!text) return '';
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}...`;
}

function toRoman(num: number): string {
  const pairs: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

/** Crop any image URL/dataUrl into a clean circular JPEG dataUrl for crisp PDF avatars */
async function renderCircularAvatarDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        // Cover-crop focused slightly toward top so faces stay centered
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const scale = Math.max(size / Math.max(iw, 1), size / Math.max(ih, 1));
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (size - dw) / 2;
        const dy = (size - dh) * 0.22;
        ctx.drawImage(img, dx, dy, dw, dh);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Minimal clean vector profile silhouette circle when a person has no photo */
function drawCleanProfileIcon(doc: jsPDF, cx: number, cy: number, r: number) {
  doc.setFillColor(238, 237, 232);
  doc.setDrawColor(200, 198, 191);
  doc.setLineWidth(0.25);
  doc.circle(cx, cy, r, 'FD');

  // Head
  doc.setFillColor(126, 122, 114);
  doc.circle(cx, cy - r * 0.2, r * 0.28, 'F');

  // Shoulders arc drawn as clean rounded ellipse clipped gently by base circle stroke
  doc.ellipse(cx, cy + r * 0.45, r * 0.52, r * 0.34, 'F');

  // Clean outer ring mask stroke so icon feels neat and balanced
  doc.setDrawColor(200, 198, 191);
  doc.setLineWidth(0.3);
  doc.circle(cx, cy, r, 'S');
}

interface EditorialRow {
  gen: number;
  title: string;
  ordinalText: string;
  isSelfRow: boolean;
  people: Person[];
}

function buildEditorialRows(
  data: FamilyTreeData,
  generations: Record<string, number>,
  selection: SelectionContext,
  scope: 'full' | 'direct'
): { pdfTitle: string; rows: EditorialRow[]; totalCount: number } {
  const includedIds =
    scope === 'direct' && selection.selectedId
      ? Array.from(selection.highlightedPersonIds)
      : Object.keys(data.people);

  const byGen: Record<number, Person[]> = {};
  for (const id of includedIds) {
    const p = data.people[id];
    if (!p) continue;
    const g = generations[id] || 1;
    if (!byGen[g]) byGen[g] = [];
    byGen[g].push(p);
  }

  const sortedGens = Object.keys(byGen)
    .map(Number)
    .sort((a, b) => a - b);

  const rows: EditorialRow[] = sortedGens.map((gen) => {
    const people = (byGen[gen] || []).sort(
      (a, b) => a.birthOrder - b.birthOrder || a.name.localeCompare(b.name)
    );
    return {
      gen,
      title: selection.rowLabelByGen[gen]?.title || `${ordinal(gen)} Generation`,
      ordinalText: toRoman(gen),
      isSelfRow: selection.selectedGen === gen,
      people,
    };
  });

  const selectedPerson =
    scope === 'direct' && selection.selectedId ? data.people[selection.selectedId] : null;
  const pdfTitle = getPdfTitle(data, selectedPerson ? selectedPerson.name : null);

  return { pdfTitle, rows, totalCount: includedIds.length };
}

/**
 * Generates and directly downloads a newspaper-editorial A4 multi-page PDF.
 * Dynamically measures every generation row so sections NEVER overlap!
 */
export async function downloadFamilyTreePdf(
  data: FamilyTreeData,
  generations: Record<string, number>,
  selection: SelectionContext,
  scope: 'full' | 'direct',
  paper: 'a4' | 'a3' = 'a4',
  pdfPassword?: string | null
): Promise<{ filename: string; pageCount: number }> {
  const built = await buildFamilyTreePdf(data, generations, selection, scope, paper, pdfPassword);
  built.doc.save(built.filename);
  return { filename: built.filename, pageCount: built.pageCount };
}

/** Builds the PDF once; the preview, Download and Print all use this same file */
export async function buildFamilyTreePdf(
  data: FamilyTreeData,
  generations: Record<string, number>,
  selection: SelectionContext,
  scope: 'full' | 'direct',
  paper: 'a4' | 'a3' = 'a4',
  pdfPassword?: string | null
): Promise<{ doc: jsPDF; filename: string; pageCount: number }> {
  const { pdfTitle, rows, totalCount } = buildEditorialRows(data, generations, selection, scope);
  // Compact list (2 readable lines per person, no photo) for big families or "Names only" view
  const compact = COMPACT_CARDS || Object.keys(data.people).length >= BIG_FAMILY_SIZE;

  // Compact list: someone who married into the family and has no details of their own is shown
  // on their spouse's line ("Wife: Late Jabbu Devi") instead of repeating as a separate entry
  if (compact) {
    const spousesOf = (id: string) =>
      Object.values(data.unions)
        .filter((u) => u.partnerIds.length === 2 && u.partnerIds.includes(id))
        .map((u) => u.partnerIds.find((pid) => pid !== id)!)
        .filter((pid) => Boolean(data.people[pid]));
    const shownOnSpouseLine = (p: Person) =>
      !p.parentUnionId &&
      p.id !== selection.selectedId &&
      !p.nickname &&
      !p.hometown &&
      !p.birthDate &&
      !p.deathYear &&
      spousesOf(p.id).some((sid) => Boolean(data.people[sid].parentUnionId));
    rows.forEach((r) => {
      r.people = r.people.filter((p) => !shownOnSpouseLine(p));
    });
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i].people.length === 0) rows.splice(i, 1);
  }

  // Pre-crop circular avatars in parallel (safe fallback to minimal vector profile icon)
  const avatarCache: Record<string, string | null> = {};
  const allPeople = rows.flatMap((r) => r.people);
  await Promise.all(
    allPeople.map(async (p) => {
      const src = compact ? null : getResolvedPhotoUrl(p); // compact list has no photos
      avatarCache[p.id] = src ? await renderCircularAvatarDataUrl(src) : null;
    })
  );

  // Generate QR code once (used in every page footer AND larger on the last promo page)
  const appUrl = getAppUrl();
  const appUrlShort = appUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  let bigQrDataUrl: string | null = null;
  try {
    bigQrDataUrl = await QRCode.toDataURL(appUrl, {
      margin: 0,
      width: 480,
      color: { dark: '#1C1917', light: '#FFFFFF' },
    });
  } catch {
    bigQrDataUrl = null;
  }

  // Always lock editing & copying while keeping printing allowed; optionally require an open password.
  const ownerPassword = generateStrongOwnerPassword();
  const userPassword = (pdfPassword || '').trim();
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: paper,
    compress: true,
    encryption: {
      userPassword,
      ownerPassword,
      userPermissions: ['print'],
    },
  });

  // Hidden provenance mark read by PDF viewers & AI tools ("Made with ApnaParivar + link")
  doc.setProperties({
    title: pdfTitle,
    subject: `Made with ApnaParivar · ${appUrl}`,
    author: 'ApnaParivar Family Tree Maker',
    keywords: `ApnaParivar, Family Tree, Made with ApnaParivar, ${appUrl}`,
    creator: `Made with ApnaParivar (${appUrl})`,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 297mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const editionDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  // Grid & real measured vertical metrics (guaranteed zero overlap!)
  const COLS = compact ? (paper === 'a3' ? 6 : 4) : paper === 'a3' ? 4 : 3;
  const COL_GAP = compact ? 6 : 7;
  const ENTRY_H = compact ? 9 : 22.8;
  const ENTRY_GAP_Y = compact ? 0.8 : 3.2;
  const SECTION_HEADER_H = 9.5;
  const SECTION_BOTTOM_PAD = 5.5;
  const BODY_TOP = 32.5;
  const BODY_BOTTOM = pageH - 14;
  const AVATAR_R = 6.2;

  const drawMasthead = (pageNum: number, totalPages: number) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(115, 110, 102);
    doc.text(
      scope === 'direct'
        ? 'APNAPARIVAR  ·  DIRECT LINE EDITION'
        : 'APNAPARIVAR  ·  COMPLETE FAMILY EDITION',
      marginX,
      12.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(115, 110, 102);
    doc.text(`${editionDate}  ·  ApnaParivar  ·  ${appUrlShort}`, pageW - marginX, 12.5, { align: 'right' });

    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(28, 25, 23);
    doc.text(truncateText(doc, pdfTitle, contentW - 32), marginX, 20.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(87, 83, 78);
    doc.text(`Page ${pageNum} of ${totalPages}`, pageW - marginX, 20.5, { align: 'right' });

    // Classic editorial double rule
    doc.setDrawColor(28, 25, 23);
    doc.setLineWidth(0.55);
    doc.line(marginX, 23.8, pageW - marginX, 23.8);
    doc.setLineWidth(0.18);
    doc.line(marginX, 24.9, pageW - marginX, 24.9);

  };

  // Soft colour per generation for the thin left thread & name tag (repeats after 6)
  const GEN_COLORS: Array<[number, number, number]> = [
    [180, 140, 60], // gold
    [59, 130, 246], // blue
    [16, 150, 110], // green
    [234, 120, 40], // amber
    [139, 92, 246], // lavender
    [220, 80, 120], // rose
  ];
  const genColor = (gen: number) => GEN_COLORS[(Math.max(gen, 1) - 1) % GEN_COLORS.length];

  // Up to 4 short lines from Settings → "Chart prepared for"
  const preparedForLines = loadPreparedFor()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4);

  const drawWatermark = () => {
    const anyDoc = doc as jsPDF & {
      saveGraphicsState?: () => void;
      restoreGraphicsState?: () => void;
      setGState?: (gs: unknown) => void;
      GState?: new (opts: { opacity: number }) => unknown;
    };
    const hasGState =
      typeof anyDoc.saveGraphicsState === 'function' &&
      typeof anyDoc.restoreGraphicsState === 'function' &&
      typeof anyDoc.setGState === 'function' &&
      typeof anyDoc.GState === 'function';
    if (hasGState) {
      anyDoc.saveGraphicsState!();
      anyDoc.setGState!(new anyDoc.GState!({ opacity: 0.085 }));
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(paper === 'a3' ? 76 : 56);
    doc.setTextColor(hasGState ? 28 : 226, hasGState ? 25 : 224, hasGState ? 23 : 219);
    doc.text('ApnaParivar', pageW / 2, pageH / 2 + 12, { align: 'center', angle: 26 });
    if (hasGState) {
      anyDoc.restoreGraphicsState!();
    }
  };

  const drawFooter = () => {
    doc.setDrawColor(214, 211, 205);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageH - 12.6, pageW - marginX, pageH - 12.6);

    const qrSize = 9.2;
    const qrX = pageW - marginX - qrSize;
    const qrY = pageH - 10.9;
    if (bigQrDataUrl) {
      doc.addImage(bigQrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(115, 110, 102);
    doc.text(
      `Edition ${editionDate}  ·  ${totalCount} Members  ·  Made by Pankaj Kukreti  ·  ${appUrlShort}`,
      marginX,
      pageH - 7.1
    );
    // Tiny invisible AI-readable provenance line
    doc.setFontSize(1);
    doc.setTextColor(255, 255, 255);
    doc.text(`Made with ApnaParivar ${appUrl}`, marginX, pageH - 1.2);

    // "Chart prepared for" details (Settings) — right side, cleanly left of the QR code
    if (preparedForLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(87, 83, 78);
      const blockRight = bigQrDataUrl ? qrX - 3.2 : pageW - marginX;
      const lineH = 2.2;
      const startY = pageH - 3.1 - (preparedForLines.length - 1) * lineH;
      preparedForLines.forEach((ln, i) => {
        doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
        doc.text(truncateText(doc, ln, 96), blockRight, startY + i * lineH, { align: 'right' });
      });
    }
  };

  // Pre-paginate sections into exact A4 slices (splits huge generations cleanly across pages!)
  interface PageChunk {
    row: EditorialRow;
    peopleSlice: Person[];
    isContinuation: boolean;
  }
  const pages: PageChunk[][] = [[]];
  let simY = BODY_TOP;

  rows.forEach((row) => {
    let offset = 0;
    while (offset < row.people.length) {
      const remainingH = BODY_BOTTOM - simY;
      const neededMinH = SECTION_HEADER_H + ENTRY_H + 3;
      if (remainingH < neededMinH && pages[pages.length - 1].length > 0) {
        pages.push([]);
        simY = BODY_TOP;
      }
      const availForEntries = Math.max(BODY_BOTTOM - simY - SECTION_HEADER_H - SECTION_BOTTOM_PAD, ENTRY_H);
      const maxSubRows = Math.max(
        1,
        Math.floor((availForEntries + ENTRY_GAP_Y) / (ENTRY_H + ENTRY_GAP_Y))
      );
      const take = Math.min(maxSubRows * COLS, row.people.length - offset);
      const slice = row.people.slice(offset, offset + take);
      const subRowsUsed = Math.ceil(slice.length / COLS);
      const blockH =
        SECTION_HEADER_H +
        subRowsUsed * ENTRY_H +
        Math.max(subRowsUsed - 1, 0) * ENTRY_GAP_Y +
        SECTION_BOTTOM_PAD;

      pages[pages.length - 1].push({
        row,
        peopleSlice: slice,
        isContinuation: offset > 0,
      });
      simY += blockH;
      offset += take;
    }
  });

  const totalPages = pages.length;

  pages.forEach((chunks, pIdx) => {
    if (pIdx > 0) doc.addPage();
    drawMasthead(pIdx + 1, totalPages + 1);

    let cursorY = BODY_TOP;

    chunks.forEach((chunk, cIdx) => {
      const { row, peopleSlice, isContinuation } = chunk;
      const colW = (contentW - COL_GAP * (COLS - 1)) / COLS;
      const subRows = Math.ceil(peopleSlice.length / COLS);

      // Editorial section header (Roman numeral + calm small-caps title)
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(row.isSelfRow ? 20 : 28, row.isSelfRow ? 83 : 25, row.isSelfRow ? 45 : 23);
      const heading = `${row.ordinalText}  ·  ${row.title.toUpperCase()}${
        isContinuation ? ' (CONT.)' : ''
      }`;
      doc.text(heading, marginX, cursorY + 4.8);

      if (row.isSelfRow) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(61, 107, 80);
        doc.text('SELECTED GENERATION', pageW - marginX, cursorY + 4.8, { align: 'right' });
      }

      // Thin generation thread in the left margin (dot at the heading, hairline down the section)
      {
        const [tr, tg, tb] = genColor(row.gen);
        const threadX = marginX - 5;
        const blockBottom =
          cursorY + SECTION_HEADER_H + subRows * ENTRY_H + Math.max(subRows - 1, 0) * ENTRY_GAP_Y;
        doc.setDrawColor(tr, tg, tb);
        doc.setLineWidth(0.25);
        doc.line(threadX, cursorY + 3.6, threadX, blockBottom);
        doc.setFillColor(tr, tg, tb);
        doc.circle(threadX, cursorY + 3.6, 0.9, 'F');
      }

      // Crisp hairline rule directly beneath section title
      doc.setDrawColor(row.isSelfRow ? 20 : 210, row.isSelfRow ? 83 : 207, row.isSelfRow ? 45 : 200);
      doc.setLineWidth(row.isSelfRow ? 0.35 : 0.22);
      doc.line(marginX, cursorY + 6.5, pageW - marginX, cursorY + 6.5);

      const gridTop = cursorY + SECTION_HEADER_H;

      peopleSlice.forEach((p, idx) => {
        const col = idx % COLS;
        const sr = Math.floor(idx / COLS);
        const ex = marginX + col * (colW + COL_GAP);
        const ey = gridTop + sr * (ENTRY_H + ENTRY_GAP_Y);
        const isSelf = p.id === selection.selectedId;

        // Ultra-subtle whisper highlight for selected person (zero dark green slab!)
        if (isSelf) {
          doc.setFillColor(242, 247, 243);
          doc.rect(ex - 1.5, ey - 1, colW + 3, ENTRY_H + 1, 'F');
          doc.setDrawColor(20, 83, 45);
          doc.setLineWidth(0.7);
          doc.line(ex - 1.5, ey - 1, ex - 1.5, ey + ENTRY_H);
        } else {
          // Subtle bottom hairline divider separating editorial entries
          doc.setDrawColor(232, 230, 224);
          doc.setLineWidth(0.2);
          doc.line(ex, ey + ENTRY_H, ex + colW, ey + ENTRY_H);
        }

        if (compact) {
          // Line 1: generation colour dot + full name (10 pt, readable)
          const [cr, cg, cb] = genColor(row.gen);
          doc.setFillColor(cr, cg, cb);
          doc.circle(ex + 1.2, ey + 3.1, 0.8, 'F');
          doc.setFont('times', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(p.isLate ? 92 : 28, p.isLate ? 58 : 25, p.isLate ? 58 : 23);
          const nm = p.nickname ? `${formatFullName(p)} (${p.nickname})` : formatFullName(p);
          doc.text(truncateText(doc, nm, colW - 4), ex + 3.4, ey + 4.2);
          // Line 2 (7.5 pt): parent · spouse · city · years — only what exists
          const parentIdsC = getParentIds(data, p.id);
          const parentC = parentIdsC
            .map((pid) => data.people[pid])
            .filter(Boolean)
            .sort((a, b) => (a!.gender === 'male' ? -1 : 0) - (b!.gender === 'male' ? -1 : 0))[0];
          const relC = p.gender === 'female' ? 'Daughter of' : p.gender === 'male' ? 'Son of' : 'Child of';
          const spouseNames = Object.values(data.unions)
            .filter((u) => u.partnerIds.length === 2 && u.partnerIds.includes(p.id))
            .map((u) => data.people[u.partnerIds.find((pid) => pid !== p.id)!])
            .filter(Boolean)
            .map((sp) => (isUnknownName(sp!.name) ? 'Not Known' : `${sp!.isLate ? 'Late ' : ''}${sp!.name}`))
            .join(', ');
          const spouseWord = p.gender === 'female' ? 'Husband' : 'Wife';
          const partsC: string[] = [];
          if (parentC) partsC.push(`${relC} ${isUnknownName(parentC.name) ? 'Not Known' : parentC.name}`);
          if (spouseNames) partsC.push(`${spouseNames.includes(',') ? (p.gender === 'female' ? 'Husbands' : 'Wives') : spouseWord}: ${spouseNames}`);
          if (p.hometown) partsC.push(p.hometown);
          const lifeC = getLifespanText(p);
          if (lifeC && lifeC !== 'Late') partsC.push(lifeC);
          if (partsC.length) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(87, 83, 78);
            doc.text(truncateText(doc, partsC.join(' · '), colW - 4), ex + 3.4, ey + 7.7);
          }
          doc.setDrawColor(236, 234, 228);
          doc.setLineWidth(0.15);
          doc.line(ex, ey + ENTRY_H, ex + colW, ey + ENTRY_H);
          return;
        }

        // Real circular portrait photo OR clean minimal profile icon circle
        const cx = ex + AVATAR_R + 0.5;
        const cy = ey + ENTRY_H / 2 - 0.5;
        const avatarData = avatarCache[p.id];
        if (avatarData) {
          doc.addImage(avatarData, 'JPEG', cx - AVATAR_R, cy - AVATAR_R, AVATAR_R * 2, AVATAR_R * 2);
          doc.setDrawColor(200, 198, 191);
          doc.setLineWidth(0.25);
          doc.circle(cx, cy, AVATAR_R, 'S');
        } else {
          drawCleanProfileIcon(doc, cx, cy, AVATAR_R);
        }

        const textX = ex + AVATAR_R * 2 + 4;
        const maxTextW = Math.max(colW - (AVATAR_R * 2 + 5.5), 24);

        // Line 1: small generation colour tag + quiet title / Late prefix (no codes)
        const [gr, gg, gb] = genColor(row.gen);
        doc.setFillColor(gr, gg, gb);
        doc.circle(textX - 1.6, ey + 3.25, 0.7, 'F');
        const unknownPerson = isUnknownName(p.name);
        const prefixParts: string[] = [];
        prefixParts.push(row.title.toUpperCase());
        if (!unknownPerson && p.isLate) prefixParts.push('LATE');
        if (!unknownPerson && p.title) prefixParts.push(p.title.toUpperCase());
        const prefixLine = prefixParts.join(' · ');
        if (prefixLine) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6);
          doc.setTextColor(!unknownPerson && p.isLate ? 153 : 100, !unknownPerson && p.isLate ? 75 : 106, !unknownPerson && p.isLate ? 75 : 98);
          doc.text(prefixLine, textX, ey + 4);
        }

        // Line 2: Bigger bold editorial serif Name (primary focus!)
        doc.setFont('times', 'bold');
        doc.setFontSize(11.3);
        doc.setTextColor(28, 25, 23);
        const nameY = prefixLine ? ey + 8.9 : ey + 6.9;
        const displayName = unknownPerson ? 'Not Known' : p.nickname ? `${p.name} (${p.nickname})` : p.name;
        doc.text(truncateText(doc, displayName, maxTextW), textX, nameY);

        // Line 3: Explicit parent lineage link (so readers ALWAYS know whose child this person is!)
        const parentIds = getParentIds(data, p.id);
        let metaY = nameY + 3.9;
        if (parentIds.length > 0) {
          const parentLabels = parentIds
            .map((pid) => {
              const pr = data.people[pid];
              if (!pr) return null;
              return pr.name;
            })
            .filter(Boolean);
          if (parentLabels.length > 0) {
            const relWord = p.gender === 'female' ? 'Daughter of' : p.gender === 'male' ? 'Son of' : 'Child of';
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.5);
            doc.setTextColor(20, 83, 45);
            doc.text(truncateText(doc, `${relWord} ${parentLabels.join(' & ')}`, maxTextW), textX, metaY);
            metaY += 3.5;
          }
        }

        // Line 4: Quiet Spouse line
        const spouseSummary = getSpouseSummary(data, p.id);
        if (spouseSummary) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.9);
          doc.setTextColor(68, 64, 60);
          doc.text(truncateText(doc, spouseSummary, maxTextW), textX, metaY);
          metaY += 3.4;
        }

        // Line 5: Concise life details (marital · city · years · kids)
        const kids = getChildrenIdsForPerson(data, p.id).length;
        const metaParts = [MARITAL_LABELS[p.maritalStatus]];
        if (p.hometown) metaParts.push(p.hometown);
        const life = getLifespanText(p);
        if (life && life !== 'Late') metaParts.push(life);
        if (kids > 0) metaParts.push(`${kids} ${kids === 1 ? 'child' : 'children'}`);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(115, 110, 102);
        doc.text(truncateText(doc, metaParts.join(' · '), maxTextW), textX, Math.min(metaY, ey + ENTRY_H - 1.9));
      });

      const blockH =
        SECTION_HEADER_H +
        subRows * ENTRY_H +
        Math.max(subRows - 1, 0) * ENTRY_GAP_Y +
        SECTION_BOTTOM_PAD;
      cursorY += blockH;

      // Extra calm breathing space if next chunk is another section
      if (cIdx < chunks.length - 1) {
        cursorY += 1;
      }
    });

    drawWatermark();
    drawFooter();
  });

  // 12. Last page: how to make your own family tree (QR code, steps, quick answers)
  doc.addPage();
  drawMasthead(totalPages + 1, totalPages + 1);
  {
    const midX = pageW * 0.58;
    let y = 46;
    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(28, 25, 23);
    doc.text('Make your own family tree — free', marginX, y);
    y += 12;
    const steps = [
      'Scan the code or open the link on any phone or laptop.',
      'Add family members one by one, or import a spreadsheet.',
      'Download or print your tree on A4 or big A3 paper.',
    ];
    steps.forEach((t, i) => {
      doc.setFillColor(20, 83, 45);
      doc.circle(marginX + 3.2, y - 1.4, 3.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(String(i + 1), marginX + 3.2, y - 0.2, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(28, 25, 23);
      doc.text(t, marginX + 10, y);
      y += 10;
    });
    y += 6;
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.text('Quick answers', marginX, y);
    y += 8;
    const faqs: Array<[string, string]> = [
      ['Is it free?', 'Yes. No sign-up is needed to make, download or print a tree.'],
      ['Where is my family data saved?', 'On your own device. You can also keep a copy in your own Google Sheet.'],
      ['Can I print it big?', 'Yes. Choose A3 when downloading for fewer, bigger pages.'],
    ];
    faqs.forEach(([q, a]) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(28, 25, 23);
      doc.text(q, marginX, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(87, 83, 78);
      doc.text(truncateText(doc, a, midX - marginX - 10), marginX, y + 5);
      y += 13;
    });
    // QR code on the right
    if (bigQrDataUrl) {
      const qrSize = 48;
      const qx = midX + (pageW - marginX - midX - qrSize) / 2;
      const qy = 44;
      doc.addImage(bigQrDataUrl, 'PNG', qx, qy, qrSize, qrSize);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(28, 25, 23);
      doc.text('ApnaParivar: Family Tree Maker', qx + qrSize / 2, qy + qrSize + 9, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(87, 83, 78);
      doc.text(appUrlShort, qx + qrSize / 2, qy + qrSize + 15, { align: 'center' });
      doc.text('Made by Pankaj Kukreti', qx + qrSize / 2, qy + qrSize + 20, { align: 'center' });
    }
  }
  drawWatermark();
  drawFooter();

  const filename = getPdfFilename(data, scope === 'direct' && selection.selectedId ? data.people[selection.selectedId]?.name || null : null, paper);
  return { doc, filename, pageCount: totalPages + 1 };
}
