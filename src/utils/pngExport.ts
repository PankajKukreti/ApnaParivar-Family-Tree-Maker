import { loadPreparedFor } from './storage';
import { FamilyTreeData } from '../types/family';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  COMPACT_CARDS,
  TreeLayout,
  formatFullName,
  getLifespanText,
} from './lineage';
import { getResolvedPhotoUrl } from '../assets/sampleImages';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Render the complete family tree onto a high-res offscreen canvas and download as a crisp PNG
 * — perfect for sharing directly in family WhatsApp groups.
 */
export async function downloadFamilyTreePng(
  data: FamilyTreeData,
  layout: TreeLayout
): Promise<void> {
  const people = Object.values(data.people);
  if (people.length === 0) return;

  const padX = 56;
  const padTop = 92;
  const padBottom = 64;
  const contentW = Math.max(layout.width, 820);
  const contentH = Math.max(layout.height, 420);
  const totalW = contentW + padX * 2;
  const totalH = contentH + padTop + padBottom;
  const scale = totalW > 2200 ? 1.5 : 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(totalW * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Calm ivory background
  ctx.fillStyle = '#F7F7F5';
  ctx.fillRect(0, 0, totalW, totalH);

  // Subtle top editorial rule + title
  ctx.fillStyle = '#14532D';
  ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('APNAPARIVAR · FAMILY TREE MAKER', padX, 42);

  ctx.fillStyle = '#1C1917';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(data.treeTitle || 'Family Tree', padX, 74);

  ctx.fillStyle = '#66635E';
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  const countLabel = `${people.length} ${people.length === 1 ? 'member' : 'members'} · ${new Date().toLocaleDateString()}`;
  const metrics = ctx.measureText(countLabel);
  ctx.fillText(countLabel, totalW - padX - metrics.width, 72);

  ctx.strokeStyle = '#E5E5E0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, 88);
  ctx.lineTo(totalW - padX, 88);
  ctx.stroke();

  ctx.save();
  ctx.translate(padX, padTop);

  // Couple capsules
  for (const cap of layout.capsules) {
    roundRect(ctx, cap.x, cap.y, cap.width, cap.height, 26);
    ctx.fillStyle = cap.bgColor || 'rgba(20, 83, 45, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Connectors
  ctx.strokeStyle = '#57534E';
  ctx.lineWidth = 1.7;
  for (const c of layout.connectors) {
    if (c.points) {
      ctx.beginPath();
      c.points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      continue;
    }
    const midY = (c.fromY + c.toY) / 2;
    ctx.beginPath();
    ctx.moveTo(c.fromX, c.fromY);
    ctx.lineTo(c.fromX, midY);
    ctx.lineTo(c.toX, midY);
    ctx.lineTo(c.toX, c.toY);
    ctx.stroke();
  }

  // Marriage bridges
  for (const b of layout.bridges) {
    if (Math.abs(b.x2 - b.x1) <= 4) continue;
    ctx.beginPath();
    ctx.strokeStyle = b.isPrevious ? '#9CA3AF' : '#78716C';
    ctx.lineWidth = b.isPrevious ? 1.2 : 1.5;
    if (b.isPrevious) ctx.setLineDash([4, 4]);
    else ctx.setLineDash([]);
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Preload portraits
  const photoMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    people.map(async (p) => {
      const src = getResolvedPhotoUrl(p);
      if (src) photoMap.set(p.id, await loadImage(src));
    })
  );

  // Person cards
  for (const p of people) {
    const pos = layout.positions[p.id];
    if (!pos) continue;

    roundRect(ctx, pos.x, pos.y, CARD_WIDTH, CARD_HEIGHT, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E5E5E0';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Circular avatar (skipped in "Names only" view)
    const cx = pos.x + CARD_WIDTH / 2;
    const cy = pos.y + 42;
    const r = 24;
    const img = photoMap.get(p.id);
    if (COMPACT_CARDS) {
      // no photo circle
    } else if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const s = Math.max((r * 2) / img.width, (r * 2) / img.height);
      const dw = img.width * s;
      const dh = img.height * s;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#EEEDE8';
      ctx.fill();
      ctx.fillStyle = '#78746E';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + 14, 13, Math.PI, 0);
      ctx.fill();
    }

    // Late dot
    if (p.isLate && !COMPACT_CARDS) {
      ctx.beginPath();
      ctx.arc(cx + r - 3, cy - r + 3, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#B95A5A';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Full name
    ctx.fillStyle = '#1C1917';
    ctx.font = '600 12.5px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const fullName = formatFullName(p);
    const maxChars = COMPACT_CARDS ? 16 : 22;
    const trimmed = fullName.length > maxChars ? `${fullName.slice(0, maxChars - 1)}…` : fullName;
    ctx.fillText(trimmed, cx, pos.y + (COMPACT_CARDS ? 34 : 84));

    // Nickname or lifespan
    const sub = p.nickname
      ? `“${p.nickname}”`
      : getLifespanText(p) || (p.hometown ? p.hometown : '');
    if (sub) {
      ctx.fillStyle = '#78746E';
      ctx.font = '400 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(sub.slice(0, COMPACT_CARDS ? 18 : 24), cx, pos.y + (COMPACT_CARDS ? 52 : 101));
    }
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // Footer credit
  ctx.fillStyle = '#78746E';
  ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Created with ApnaParivar: Family Tree Maker · Made by Pankaj Kukreti', padX, totalH - 22);

  // "Chart prepared for" details, bottom right (same as the PDF)
  const preparedLines = loadPreparedFor()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (preparedLines.length > 0) {
    ctx.textAlign = 'right';
    preparedLines.forEach((ln, i) => {
      ctx.fillStyle = i === 0 ? '#1C1917' : '#57534E';
      ctx.font = `${i === 0 ? 600 : 400} 11px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(ln, totalW - padX, totalH - 22 - (preparedLines.length - 1 - i) * 15);
    });
    ctx.textAlign = 'left';
  }

  const safeTitle = (data.treeTitle || 'family-tree')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeTitle || 'apnaparivar-tree'}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
