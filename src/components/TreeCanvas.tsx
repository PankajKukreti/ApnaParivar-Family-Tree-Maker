import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Minus, Plus, HelpCircle } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import {
  BranchTheme,
  CARD_HEIGHT,
  CARD_WIDTH,
  SelectionContext,
  TreeLayout,
  buildRoundedArrowPath,
  composeTreeTitle,
  extractTreePrefix,
  getDefaultRelationTag,
  getParentIds,
  getUnionsForPerson,
} from '../utils/lineage';
import { MemberCard } from './MemberCard';

export type CanvasTool = 'select' | 'hand';

interface TreeCanvasProps {
  data: FamilyTreeData;
  layout: TreeLayout;
  selection: SelectionContext;
  branchThemes: Record<string, BranchTheme>;
  collapsedUnionIds: Set<string>;
  tool: CanvasTool;
  isEditMode: boolean;
  onRenameTreeTitle: (nextTitle: string) => void;
  onSelectPerson: (personId: string | null) => void;
  onQuickAddParents: (personId: string) => void;
  onQuickAddSpouse: (personId: string) => void;
  onQuickAddSibling: (personId: string) => void;
  onQuickAddChild: (personId: string) => void;
  onToggleCollapse: (unionId: string) => void;
  onOpenGuide: () => void;
  onOffCenterChange?: (isOffCenter: boolean) => void;
  recenterNonce?: number;
  focusRequestId: { personId: string | null; nonce: number } | null;
  namesOnly?: boolean;
  onToggleNamesOnly?: () => void;
  onRenameSubtitle?: (text: string) => void;
  onOpenAllBranches?: () => void;
  onFoldBackBranches?: () => void;
  /** One click opens this branch and everything below it */
  onOpenBranch?: (unionId: string) => void;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.0;

export function TreeCanvas({
  data,
  layout,
  selection,
  branchThemes,
  collapsedUnionIds,
  tool,
  isEditMode,
  onRenameTreeTitle,
  onSelectPerson,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddSibling,
  onQuickAddChild,
  onToggleCollapse,
  onOpenGuide,
  onOffCenterChange,
  recenterNonce = 0,
  focusRequestId,
  namesOnly,
  onToggleNamesOnly,
  onRenameSubtitle,
  onOpenAllBranches,
  onFoldBackBranches,
  onOpenBranch,
}: TreeCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState({ x: 40, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [prefixDraft, setPrefixDraft] = useState(() => extractTreePrefix(data.treeTitle));

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const homeViewRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const didDragMoveRef = useRef(false);
  const hasAutoFittedRef = useRef(false);
  const pinchRef = useRef<{ dist: number; zoom: number; cx: number; cy: number } | null>(null);
  const selectedIdRef = useRef<string | null>(selection.selectedId);
  selectedIdRef.current = selection.selectedId;

  useEffect(() => {
    setPrefixDraft(extractTreePrefix(data.treeTitle));
  }, [data.treeTitle]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, z: number) => {
      const vp = viewportRef.current;
      if (!vp) return { x: nextX, y: nextY };
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      const contentW = layout.width * z;
      const contentH = layout.height * z;
      const minX = Math.min(vw - contentW - 48, 180 - contentW);
      const maxX = Math.max(48, vw - 180);
      const minY = Math.min(vh - contentH - 48, 150 - contentH);
      const maxY = Math.max(48, vh - 150);
      return {
        x: Math.max(minX, Math.min(maxX, nextX)),
        y: Math.max(minY, Math.min(maxY, nextY)),
      };
    },
    [layout.width, layout.height]
  );

  /** Zoom smoothly anchored around the given viewport point (cursor-centered like Figma!) */
  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX: number, clientY: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const vx = clientX - rect.left;
      const vy = clientY - rect.top;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
      const ratio = nextZoom / curZoom;
      const nextX = vx - (vx - curPan.x) * ratio;
      const nextY = vy - (vy - curPan.y) * ratio;
      setZoom(nextZoom);
      setPan(clampPan(nextX, nextY, nextZoom));
    },
    [clampPan]
  );

  const fitTree = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw === 0 || vh === 0) return;

    const usableH = Math.max(vh - 168, 220);
    const scaleX = (vw - 96) / Math.max(layout.width, 1);
    const scaleY = usableH / Math.max(layout.height, 1);
    const nextZoom = Math.max(MIN_ZOOM, Math.min(0.98, Math.min(scaleX, scaleY)));
    const nextX = Math.max(16, (vw - layout.width * nextZoom) / 2);
    const nextY = Math.max(72, 72 + (usableH - layout.height * nextZoom) / 2);
    const clamped = clampPan(nextX, nextY, nextZoom);
    homeViewRef.current = { x: clamped.x, y: clamped.y, zoom: nextZoom };
    setZoom(nextZoom);
    setPan(clamped);
    onOffCenterChange?.(false);
  }, [layout.width, layout.height, clampPan, onOffCenterChange]);

  // Let parent know whenever user zooms or pans noticeably away from the centered home view
  useEffect(() => {
    const home = homeViewRef.current;
    if (!home) return;
    const offZoom = Math.abs(zoom - home.zoom) > 0.08;
    const offPan = Math.hypot(pan.x - home.x, pan.y - home.y) > 48;
    onOffCenterChange?.(offZoom || offPan || Boolean(selection.selectedId));
  }, [zoom, pan, selection.selectedId, onOffCenterChange]);

  // External Recenter trigger from bottom-center dock
  const lastRecenterNonceRef = useRef(recenterNonce);
  useEffect(() => {
    if (recenterNonce !== lastRecenterNonceRef.current) {
      lastRecenterNonceRef.current = recenterNonce;
      fitTree();
    }
  }, [recenterNonce, fitTree]);

  const centerOnPerson = useCallback(
    (personId: string, targetZoom?: number) => {
      const vp = viewportRef.current;
      const pos = layout.positions[personId];
      if (!vp || !pos) return;
      const z = targetZoom ?? Math.max(Math.min(1.12, MAX_ZOOM), zoomRef.current);
      // Shift center left on wider screens so the right-hand details panel never hides the selected card
      const drawerOffset = vp.clientWidth >= 900 ? 190 : 0;
      const nextX = (vp.clientWidth - drawerOffset) / 2 - (pos.x + CARD_WIDTH / 2) * z;
      const nextY = vp.clientHeight / 2 - (pos.y + CARD_HEIGHT / 2) * z;
      setZoom(z);
      setPan(clampPan(nextX, nextY, z));
    },
    [layout.positions, clampPan]
  );

  useEffect(() => {
    if (!hasAutoFittedRef.current && Object.keys(layout.positions).length > 0) {
      hasAutoFittedRef.current = true;
      requestAnimationFrame(() => fitTree());
      const settleTimer = window.setTimeout(() => {
        if (!selectedIdRef.current) fitTree();
      }, 280);
      return () => window.clearTimeout(settleTimer);
    }
  }, [fitTree, layout.positions]);

  // Smoothly recenter when resizing / rotating window (only when no person is selected)
  useEffect(() => {
    let timer: number | null = null;
    const onResize = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!selectedIdRef.current) fitTree();
      }, 220);
    };
    window.addEventListener('resize', onResize);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [fitTree]);

  useEffect(() => {
    if (!focusRequestId) return;
    if (focusRequestId.personId) {
      centerOnPerson(focusRequestId.personId);
    } else {
      fitTree();
    }
  }, [focusRequestId, centerOnPerson, fitTree]);

  // Hold Space to pan temporarily — ignore typing fields AND focused buttons/links!
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.tagName === 'BUTTON' ||
          t.tagName === 'A' ||
          t.getAttribute('role') === 'button' ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpaceHeld(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Strict non-passive wheel & Safari gesture lock so Ctrl+scroll / pinch NEVER zooms browser!
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        zoomAtPoint(zoomRef.current * factor, e.clientX, e.clientY);
      } else {
        e.preventDefault();
        const cur = panRef.current;
        setPan(clampPan(cur.x - e.deltaX, cur.y - e.deltaY, zoomRef.current));
      }
    };

    const blockGesture = (e: Event) => {
      e.preventDefault();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchRef.current = {
          dist: Math.hypot(dx, dy),
          zoom: zoomRef.current,
          cx: (e.touches[0].clientX + e.touches[1].clientX) / 2,
          cy: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const scale = dist / Math.max(pinchRef.current.dist, 1);
        zoomAtPoint(pinchRef.current.zoom * scale, cx, cy);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchRef.current = null;
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    vp.addEventListener('gesturestart', blockGesture, { passive: false });
    vp.addEventListener('gesturechange', blockGesture, { passive: false });
    vp.addEventListener('gestureend', blockGesture, { passive: false });
    vp.addEventListener('touchstart', handleTouchStart, { passive: true });
    vp.addEventListener('touchmove', handleTouchMove, { passive: false });
    vp.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      vp.removeEventListener('wheel', handleWheel);
      vp.removeEventListener('gesturestart', blockGesture);
      vp.removeEventListener('gesturechange', blockGesture);
      vp.removeEventListener('gestureend', blockGesture);
      vp.removeEventListener('touchstart', handleTouchStart);
      vp.removeEventListener('touchmove', handleTouchMove);
      vp.removeEventListener('touchend', handleTouchEnd);
    };
  }, [clampPan, zoomAtPoint]);

  const effectiveHand = tool === 'hand' || spaceHeld;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMiddle = e.button === 1;
    const hitButton = Boolean((e.target as HTMLElement).closest('button'));
    if (!effectiveHand && !isMiddle && hitButton) return;
    didDragMoveRef.current = false;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: panRef.current.x, py: panRef.current.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragMoveRef.current = true;
    }
    setPan(clampPan(dragStartRef.current.px + dx, dragStartRef.current.py + dy, zoomRef.current));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleCanvasClick = () => {
    if (didDragMoveRef.current || effectiveHand) return;
    onSelectPerson(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('input')) {
      return;
    }
    fitTree();
  };

  const hasSelection = Boolean(selection.selectedId);
  const hoveredPerson = hoveredId ? data.people[hoveredId] : null;
  const hoveredPos = hoveredId ? layout.positions[hoveredId] : null;

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onClick={handleCanvasClick}
      onDoubleClick={handleDoubleClick}
      className={`dot-canvas fixed inset-0 w-screen h-screen overflow-hidden touch-none select-none smooth-500 ${
        isEditMode ? 'dot-canvas-edit' : ''
      } ${
        isDragging
          ? 'cursor-grabbing'
          : effectiveHand
            ? 'cursor-grab'
            : 'cursor-default'
      }`}
    >
      <div
        style={{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          transition: isDragging ? 'none' : 'transform 550ms ease-in-out',
        }}
        className="relative"
      >
        {/* Editable Family Name Prefix Ribbon ("Family Tree" stays fixed as suffix!) */}
        <div
          style={{
            left: `${layout.rootCenterX - 240}px`,
            top: `${Math.max(24, layout.rootTopY - (data.treeSubtitle || isEditMode ? 104 : 76))}px`,
            width: '480px',
          }}
          className="absolute z-10 flex flex-col items-center"
          onClick={(e) => e.stopPropagation()}
        >
          {editingTitle && isEditMode ? (
            <div className="flex items-center gap-1.5 bg-white border border-[#14532D] rounded-xl px-3 py-1 shadow-sm">
              <input
                type="text"
                value={prefixDraft}
                autoFocus
                maxLength={32}
                placeholder="Family surname"
                aria-label="Family name prefix"
                onChange={(e) => setPrefixDraft(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  onRenameTreeTitle(composeTreeTitle(prefixDraft));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setEditingTitle(false);
                    onRenameTreeTitle(composeTreeTitle(prefixDraft));
                  }
                  if (e.key === 'Escape') {
                    setEditingTitle(false);
                    setPrefixDraft(extractTreePrefix(data.treeTitle));
                  }
                }}
                className="w-36 font-display text-xl font-semibold text-right bg-transparent text-[#1C1917] focus:outline-none"
              />
              <span className="font-display text-xl font-semibold text-[#66635E] whitespace-nowrap select-none">
                Family Tree
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isEditMode) setEditingTitle(true);
              }}
              title={isEditMode ? 'Click to add your surname before Family Tree' : undefined}
              className={`font-display text-2xl font-semibold text-[#1C1917] px-5 py-1.5 rounded-xl bg-white/90 border shadow-xs whitespace-nowrap ${
                isEditMode
                  ? 'border-dashed border-[#14532D]/50 hover:border-[#14532D] cursor-text'
                  : 'border-[#E5E5E0] cursor-default'
              }`}
            >
              {data.treeTitle || 'Family Tree'}
              <span className="ml-2.5 align-middle font-sans text-xs font-medium text-[#78746E]">
                {Object.keys(data.people).length} {Object.keys(data.people).length === 1 ? 'person' : 'people'}
              </span>
            </button>
          )}
          {/* Optional line under the title (e.g. family origin) — editable in Edit Mode */}
          {isEditMode && onRenameSubtitle ? (
            <input
              type="text"
              defaultValue={data.treeSubtitle || ''}
              key={data.treeSubtitle || ''}
              maxLength={120}
              placeholder="Add a line under the title (optional)"
              aria-label="Line under the title"
              onBlur={(e) => onRenameSubtitle(e.target.value.trim())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              className="mt-1.5 w-[440px] text-center text-[12px] text-[#57534E] bg-white/80 border border-dashed border-[#14532D]/40 rounded-lg px-2 py-1 focus:outline-none focus:border-[#14532D]"
            />
          ) : data.treeSubtitle ? (
            <p className="mt-1.5 text-center text-[12px] font-medium text-[#57534E]">{data.treeSubtitle}</p>
          ) : null}
        </div>

        {/* Dynamic Relative Row Labels on left margin (padded comfortably so never clipped) */}
        {layout.rowYs.map(({ gen, y }) => {
          const label = selection.rowLabelByGen[gen]?.title || `Gen ${gen}`;
          const isSelectedRow = selection.selectedGen === gen;
          return (
            <div
              key={gen}
              style={{
                top: `${y}px`,
                height: `${CARD_HEIGHT}px`,
                left: '44px',
                width: '166px',
              }}
              className="absolute pointer-events-none flex items-center"
            >
              <span
                className={`text-xs font-semibold tracking-tight px-3 py-1.5 rounded-full smooth-500 whitespace-nowrap ${
                  isSelectedRow
                    ? 'bg-[#14532D] text-white shadow-xs'
                    : 'bg-white/90 text-[#57534E] border border-[#E5E5E0]'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}

        {/* Grouped soft Couple Capsules (matching reference!) */}
        {layout.capsules.map((cap) => {
          const anyHighlighted = cap.memberIds.some((id) =>
            selection.highlightedPersonIds.has(id)
          );
          return (
            <div
              key={cap.id}
              style={{
                left: `${cap.x}px`,
                top: `${cap.y}px`,
                width: `${cap.width}px`,
                height: `${cap.height}px`,
                backgroundColor: cap.bgColor,
                opacity: hasSelection && !anyHighlighted ? 0.22 : 1,
              }}
              className="absolute rounded-[26px] border border-black/[0.06] pointer-events-none smooth-500 z-[2]"
            />
          );
        })}

        {/* SVG Rounded-Corner Connectors with Delicate Downward Arrowheads (`⌄`) */}
        <svg
          width={layout.width}
          height={layout.height}
          className="absolute inset-0 pointer-events-none overflow-visible z-[3]"
          aria-hidden="true"
        >
          {layout.connectors.map((c) => {
            const pathD = c.points
              ? c.points.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px} ${py}`).join(' ')
              : buildRoundedArrowPath(c.fromX, c.fromY, c.toX, c.toY);
            const active =
              hasSelection &&
              selection.highlightedUnionIds.has(c.unionId) &&
              selection.highlightedPersonIds.has(c.childId);
            const arrowColor = active ? '#14532D' : '#57534E';
            const arrowY = c.toY;
            // Arrow points down into the chip, or right when the line enters from the side (wrapped rows)
            const arrowD = c.points
              ? `M ${c.toX - 6} ${arrowY - 5} L ${c.toX} ${arrowY} L ${c.toX - 6} ${arrowY + 5}`
              : `M ${c.toX - 5} ${arrowY - 6} L ${c.toX} ${arrowY} L ${c.toX + 5} ${arrowY - 6}`;
            return (
              <g
                key={`${c.unionId}_${c.childId}`}
                style={{ opacity: hasSelection ? (active ? 1 : 0.2) : 0.72 }}
                className="smooth-650"
              >
                <path
                  d={pathD}
                  fill="none"
                  stroke={arrowColor}
                  strokeWidth={active ? 2.4 : 1.65}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={active ? 'connector-active smooth-650' : 'smooth-650'}
                />
                <path
                  d={arrowD}
                  fill="none"
                  stroke={arrowColor}
                  strokeWidth={active ? 2.2 : 1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="smooth-650"
                />
              </g>
            );
          })}

          {/* Marriage bridge inside couple capsule (current) OR separate thin dashed line (previous) */}
          {layout.bridges.map((b) => {
            const isHorizontal = Math.abs(b.x2 - b.x1) > 4;
            if (!isHorizontal) return null;
            const active = hasSelection && selection.highlightedUnionIds.has(b.unionId);
            const isPrev = Boolean(b.isPrevious);
            return (
              <g
                key={`bridge_${b.unionId}`}
                style={{ opacity: hasSelection ? (active ? 1 : 0.22) : isPrev ? 0.65 : 0.88 }}
                className="smooth-500"
              >
                <line
                  x1={b.x1}
                  y1={b.y1}
                  x2={b.x2}
                  y2={b.y2}
                  stroke={active ? '#14532D' : isPrev ? '#9CA3AF' : '#78716C'}
                  strokeWidth={active ? 2 : isPrev ? 1.2 : 1.45}
                  strokeDasharray={isPrev ? '4 4' : undefined}
                />
                <circle
                  cx={b.midX}
                  cy={b.midY}
                  r={isPrev ? 8.5 : 10}
                  fill="#FFFFFF"
                  stroke={active ? '#14532D' : isPrev ? '#9CA3AF' : '#A8A29E'}
                  strokeWidth="1.2"
                  strokeDasharray={isPrev ? '2.5 2' : undefined}
                />
                <text
                  x={b.midX}
                  y={b.midY + 3.5}
                  textAnchor="middle"
                  fontSize={isPrev ? '10.5' : '12'}
                  fontWeight="600"
                  fill={active ? '#14532D' : isPrev ? '#78716C' : '#57534E'}
                >
                  +
                </text>
                {b.showOrderLabel && (
                  <text
                    x={b.midX}
                    y={b.midY - (isPrev ? 13 : 15)}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill={isPrev ? '#78716C' : '#44403C'}
                  >
                    {isPrev ? 'Prev' : b.order === 1 ? '1st' : '2nd'}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Collapse / Expand junction dots */}
        {layout.bridges
          .filter((b) => b.hasChildren)
          .map((b) => {
            const isCollapsed = collapsedUnionIds.has(b.unionId);
            return (
              <button
                key={`toggle_${b.unionId}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCollapse(b.unionId);
                }}
                title={isCollapsed ? 'Show children' : 'Hide children'}
                aria-label={isCollapsed ? 'Show children' : 'Hide children'}
                style={{
                  left: `${b.midX - 16}px`,
                  top: `${b.anchorBottomY - 16}px`,
                }}
                className="absolute z-20 w-[32px] h-[32px] rounded-full bg-white border border-[#A8A29E] text-[#44403C] hover:border-[#14532D] hover:text-[#14532D] flex items-center justify-center shadow-xs cursor-pointer smooth-500"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            );
          })}

        {/* Folded branch: big one-click "Show N more" button as wide as the couple */}
        {layout.bridges
          .filter((b) => b.hasChildren && b.isCollapsed && b.hiddenDescendantCount > 0)
          .map((b) => {
            const w = b.x2 > b.x1 ? b.x2 - b.x1 + CARD_WIDTH * 2 : CARD_WIDTH;
            const top = b.anchorBottomY + 26;
            return (
              <React.Fragment key={`more_${b.unionId}`}>
                <div
                  aria-hidden="true"
                  style={{ left: `${b.midX - 1}px`, top: `${b.anchorBottomY + 16}px`, height: '10px' }}
                  className="absolute z-10 w-[2px] bg-[#A8A29E] pointer-events-none"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onOpenBranch) onOpenBranch(b.unionId);
                    else onToggleCollapse(b.unionId);
                  }}
                  style={{ left: `${b.midX - w / 2}px`, top: `${top}px`, width: `${w}px` }}
                  className="absolute z-20 h-10 rounded-xl bg-white border-2 border-[#14532D]/60 text-[#14532D] text-[13px] font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:bg-[#F2F8F4] hover:border-[#14532D] cursor-pointer smooth-500"
                >
                  <ChevronDown className="w-4 h-4" />
                  Show {b.hiddenDescendantCount} more
                </button>
              </React.Fragment>
            );
          })}

        {/* Member Cards */}
        {Object.values(layout.positions).map((pos) => {
          const person = data.people[pos.personId];
          if (!person) return null;
          const theme = branchThemes[person.id];
          const label =
            (hasSelection && selection.roleByPersonId[person.id]) ||
            getDefaultRelationTag(data, person.id, pos.gen);
          const canAddParents = getParentIds(data, person.id).length === 0;
          const canAddSpouse = getUnionsForPerson(data, person.id).length < 2;
          // Place wide ghost box strictly on an unoccupied outer side — never between married partners!
          const hasRightNeighbor = Object.values(layout.positions).some(
            (other) =>
              other.personId !== person.id &&
              Math.abs(other.y - pos.y) < 30 &&
              other.x > pos.x &&
              other.x - (pos.x + CARD_WIDTH) < 142
          );
          const hasLeftNeighbor = Object.values(layout.positions).some(
            (other) =>
              other.personId !== person.id &&
              Math.abs(other.y - pos.y) < 30 &&
              other.x < pos.x &&
              pos.x - (other.x + CARD_WIDTH) < 142
          );
          const ghostSide = !hasRightNeighbor ? 'right' : !hasLeftNeighbor ? 'left' : 'none';
          return (
            <MemberCard
              key={person.id}
              person={person}
              x={pos.x}
              y={pos.y}
              theme={theme}
              isSelected={selection.selectedId === person.id}
              isHighlighted={selection.highlightedPersonIds.has(person.id)}
              hasSelection={hasSelection}
              isPreviousSpouse={layout.previousSpouseIds.has(person.id)}
              roleLabel={label}
              isHandTool={effectiveHand}
              canAddParents={canAddParents}
              canAddSpouse={canAddSpouse}
              ghostSide={ghostSide}
              onSelect={(id) => onSelectPerson(id)}
              onQuickAddParents={onQuickAddParents}
              onQuickAddSpouse={onQuickAddSpouse}
              onQuickAddSibling={onQuickAddSibling}
              onQuickAddChild={onQuickAddChild}
              onHoverChange={setHoveredId}
            />
          );
        })}

        {/* Calm muted hover preview capsule (replaces heavy pitch-black tag!) */}
        {hoveredPerson && hoveredPos && hoveredPerson.id !== selection.selectedId && !effectiveHand && (
          <div
            role="tooltip"
            style={{
              left: `${hoveredPos.x + CARD_WIDTH / 2}px`,
              top: `${Math.max(8, hoveredPos.y - 36)}px`,
              transform: 'translateX(-50%)',
            }}
            className="absolute z-30 pointer-events-none px-2.5 py-1 rounded-full bg-[#F5F5F1]/95 border border-[#DDDBD4] text-[#4B4944] text-[10.5px] font-medium whitespace-nowrap shadow-xs smooth-500"
          >
            {hoveredPerson.hometown
              ? `From ${hoveredPerson.hometown}`
              : hoveredPerson.notes
                ? hoveredPerson.notes.slice(0, 42)
                : 'Click to see family line'}
          </div>
        )}
      </div>

      {/* Bottom-right compact zoom pill (− | % | +) + ? Guide button (44px symmetry!) */}
      <div
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 no-print"
        onClick={(e) => e.stopPropagation()}
      >
        {onOpenAllBranches && (
          <button
            type="button"
            onClick={onOpenAllBranches}
            title="Open every branch of the tree"
            className="floating-pill h-11 px-4 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
          >
            Open whole tree
          </button>
        )}
        {onFoldBackBranches && (
          <button
            type="button"
            onClick={onFoldBackBranches}
            title="Close branches back to the top 3 generations"
            className="floating-pill h-11 px-4 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
          >
            Fold back
          </button>
        )}
        {onToggleNamesOnly && (
          <button
            type="button"
            onClick={onToggleNamesOnly}
            aria-pressed={Boolean(namesOnly)}
            title={namesOnly ? 'Show photos on cards' : 'Show names only (smaller cards)'}
            className="floating-pill h-11 px-4 rounded-full text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
          >
            {namesOnly ? 'Show photos' : 'Names only'}
          </button>
        )}

        <div className="floating-pill h-11 rounded-full px-1 flex items-center">
          <button
            type="button"
            onClick={() => {
              const vp = viewportRef.current;
              const cx = vp ? vp.clientWidth / 2 : window.innerWidth / 2;
              const cy = vp ? vp.clientHeight / 2 : window.innerHeight / 2;
              zoomAtPoint(zoom - 0.14, cx, cy);
            }}
            aria-label="Zoom out"
            title="Zoom out"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] hover:text-[#1C1917] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={fitTree}
            title="Fit whole tree on screen"
            className="px-2 h-9 rounded-full text-xs font-medium text-[#44403C] hover:bg-[#F4F0E8] tabular-nums cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => {
              const vp = viewportRef.current;
              const cx = vp ? vp.clientWidth / 2 : window.innerWidth / 2;
              const cy = vp ? vp.clientHeight / 2 : window.innerHeight / 2;
              zoomAtPoint(zoom + 0.14, cx, cy);
            }}
            aria-label="Zoom in"
            title="Zoom in"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#44403C] hover:bg-[#F4F0E8] hover:text-[#1C1917] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          aria-label="How it works and FAQ"
          title="How it works & FAQ"
          className="floating-pill w-11 h-11 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F4F0E8] cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
