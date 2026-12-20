import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  ChevronDown,
  ChevronRight,
  Heart,
  MapPin,
  Plus,
  UserPlus,
} from 'lucide-react';
import { FamilyTreeData, Person } from '../types/family';
import {
  COMPACT_CARDS,
  SelectionContext,
  formatFullName,
  getChildrenIdsForPerson,
  getLifespanText,
  getParentIds,
  getUnionsForPerson,
  ordinal,
} from '../utils/lineage';
import { AvatarCircle } from './AvatarCircle';

interface MobileTreeViewProps {
  data: FamilyTreeData;
  generations: Record<string, number>;
  selection: SelectionContext;
  isEditMode: boolean;
  showDemoBanner?: boolean;
  onSelectPerson: (personId: string) => void;
  onQuickAddParents: (personId: string) => void;
  onQuickAddSpouse: (personId: string) => void;
  onQuickAddChild: (personId: string) => void;
  onStartBlankAdd: () => void;
  onOpenSpreadsheet: () => void;
}

const THREAD_LINE_COLORS = [
  { border: '#93C5FD', dot: '#3B82F6', label: '2nd Gen branch' }, // Blue (children of Gen 1)
  { border: '#6EE7B7', dot: '#10B981', label: '3rd Gen branch' }, // Emerald (Gen 3)
  { border: '#FDBA74', dot: '#F97316', label: '4th Gen branch' }, // Warm Amber (Gen 4)
  { border: '#C4B5FD', dot: '#8B5CF6', label: '5th+ Gen branch' }, // Soft Lavender (Gen 5+)
];

/**
 * Purpose-built mobile vertical thread layout (< 768px):
 * Clean single top bar clearance, sticky generation chips, color-coded generation
 * connector lines, capped indents so deep cards stay wide, and foldable branches.
 */
export function MobileTreeView({
  data,
  generations,
  selection,
  isEditMode,
  showDemoBanner = false,
  onSelectPerson,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddChild,
  onStartBlankAdd,
  onOpenSpreadsheet,
}: MobileTreeViewProps) {
  const [activeGenFilter, setActiveGenFilter] = useState<number | 'all' | 'line'>('all');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const chipStripRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const touchStartRef = useRef<{ x: number; y: number; skip: boolean } | null>(null);

  const peopleList = useMemo(() => Object.values(data.people), [data.people]);

  const distinctGens = useMemo(() => {
    const set = new Set<number>();
    for (const p of peopleList) {
      set.add(generations[p.id] ?? 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [peopleList, generations]);

  const filterOrder = useMemo<Array<number | 'all' | 'line'>>(
    () => ['all', ...(selection.selectedId ? (['line'] as const) : []), ...distinctGens],
    [selection.selectedId, distinctGens]
  );

  // Fall back gracefully if the selected person is cleared while viewing "Selected Line"
  useEffect(() => {
    if (activeGenFilter === 'line' && !selection.selectedId) {
      setActiveGenFilter('all');
    }
  }, [activeGenFilter, selection.selectedId]);

  // Smoothly scroll active chip into center view when swiping or tapping
  useEffect(() => {
    const activeChip = chipRefs.current[String(activeGenFilter)];
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeGenFilter]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const target = e.target as Node | null;
    const insideChipStrip = Boolean(target && chipStripRef.current?.contains(target));
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, skip: insideChipStrip };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.skip || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) <= 55 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
    const idx = filterOrder.indexOf(activeGenFilter);
    if (idx === -1) return;
    if (dx < 0 && idx < filterOrder.length - 1) {
      setActiveGenFilter(filterOrder[idx + 1]);
    } else if (dx > 0 && idx > 0) {
      setActiveGenFilter(filterOrder[idx - 1]);
    }
  };

  const toggleBranch = (personId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) {
        next.delete(personId);
      } else {
        next.add(personId);
      }
      return next;
    });
  };

  // Build ordered vertical thread branches starting from root ancestors (or filtered generation)
  const groupedRoots = useMemo(() => {
    const roots = peopleList
      .filter((p) => getParentIds(data, p.id).length === 0)
      .sort((a, b) => (generations[a.id] ?? 1) - (generations[b.id] ?? 1) || a.birthOrder - b.birthOrder);

    const seen = new Set<string>();
    const uniqueRoots: Person[] = [];
    for (const r of roots) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      for (const u of getUnionsForPerson(data, r.id)) {
        for (const pid of u.partnerIds) seen.add(pid);
      }
      uniqueRoots.push(r);
    }
    return uniqueRoots;
  }, [data, peopleList, generations]);

  const filteredFlatList = useMemo(() => {
    if (activeGenFilter === 'all') return [];
    if (activeGenFilter === 'line') {
      return peopleList
        .filter((p) => selection.highlightedPersonIds.has(p.id))
        .sort((a, b) => (generations[a.id] ?? 1) - (generations[b.id] ?? 1) || a.birthOrder - b.birthOrder);
    }
    return peopleList
      .filter((p) => (generations[p.id] ?? 1) === activeGenFilter)
      .sort((a, b) => a.birthOrder - b.birthOrder || a.name.localeCompare(b.name));
  }, [activeGenFilter, peopleList, generations, selection.highlightedPersonIds]);

  const renderPersonCard = (
    person: Person,
    opts?: {
      compact?: boolean;
      spouseIds?: string[];
      hasChildren?: boolean;
      childCount?: number;
      isCollapsed?: boolean;
      showParentsLine?: boolean;
      onToggleCollapse?: () => void;
    }
  ) => {
    const isSelected = selection.selectedId === person.id;
    const isHighlighted = selection.highlightedPersonIds.has(person.id);
    const hasSelection = Boolean(selection.selectedId);
    const dimmed = hasSelection && !isHighlighted && activeGenFilter === 'all';
    const lifespan = getLifespanText(person);
    const kidsCount = opts?.childCount ?? getChildrenIdsForPerson(data, person.id).length;
    const gen = generations[person.id] ?? 1;
    const spouses = (opts?.spouseIds || [])
      .map((id) => data.people[id])
      .filter(Boolean);
    const parentNames = opts?.showParentsLine
      ? getParentIds(data, person.id)
          .map((pid) => data.people[pid]?.name)
          .filter((name): name is string => Boolean(name))
      : [];
    const childOfLabel =
      parentNames.length > 0
        ? `${person.gender === 'male' ? 'Son' : person.gender === 'female' ? 'Daughter' : 'Child'} of ${parentNames.join(' & ')}`
        : null;

    const genBadgeColor =
      gen === 1
        ? { bg: '#FEF3C7', text: '#92400E' }
        : gen === 2
          ? { bg: '#DBEAFE', text: '#1E40AF' }
          : gen === 3
            ? { bg: '#D1FAE5', text: '#065F46' }
            : gen === 4
              ? { bg: '#FFEDD5', text: '#9A3412' }
              : { bg: '#EDE9FE', text: '#5B21B6' };

    return (
      <div
        className={`rounded-2xl border bg-white smooth-500 overflow-hidden ${
          isSelected
            ? 'border-[#14532D] bg-[#F4F8F5] shadow-sm'
            : dimmed
              ? 'border-[#EFECE6] opacity-45 grayscale'
              : 'border-[#E5E5E0] shadow-2xs'
        }`}
      >
        <div className="flex items-stretch">
          <button
            type="button"
            onClick={() => onSelectPerson(person.id)}
            className="flex-1 min-w-0 p-3 flex items-center gap-2.5 text-left cursor-pointer"
          >
            {/* Names only (big families): no photo circle, just the Late dot */}
            {COMPACT_CARDS ? (
              person.isLate && (
                <span className="w-2 h-2 rounded-full bg-[#B95A5A] shrink-0" title="Late" aria-hidden="true" />
              )
            ) : (
              <div className="relative shrink-0">
                <AvatarCircle person={person} size={opts?.compact ? 'sm' : 'md'} />
                {person.isLate && (
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-[#B95A5A] border-2 border-white absolute -top-0.5 -right-0.5"
                    title="Late"
                    aria-hidden="true"
                  />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#1C1917] leading-snug break-words">
                {formatFullName(person)}
                {person.nickname && (
                  <span className="font-normal text-[11.5px] text-[#78746E] ml-1.5">
                    ({person.nickname})
                  </span>
                )}
              </p>
              {childOfLabel && (
                <p className="text-[11.5px] font-medium text-[#14532D] mt-0.5 leading-snug truncate">
                  {childOfLabel}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-[#66635E]">
                <span
                  className="px-1.5 py-0.5 rounded-md font-semibold text-[10px]"
                  style={{ backgroundColor: genBadgeColor.bg, color: genBadgeColor.text }}
                >
                  {ordinal(gen)} Gen
                </span>
                {lifespan && <span>{lifespan}</span>}
                {person.hometown && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="w-2.5 h-2.5 text-[#8C8276]" />
                    {person.hometown}
                  </span>
                )}
                {kidsCount > 0 && (
                  <span>
                    {kidsCount} {kidsCount === 1 ? 'child' : 'children'}
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Subtle fold/expand branch button for parents with children */}
          {opts?.hasChildren && opts.onToggleCollapse && (
            <button
              type="button"
              onClick={opts.onToggleCollapse}
              aria-label={opts.isCollapsed ? 'Expand branch' : 'Collapse branch'}
              aria-expanded={!opts.isCollapsed}
              className="w-10 shrink-0 flex items-center justify-center text-[#78746E] hover:bg-[#F7F7F4] border-l border-[#F2F0EA] cursor-pointer"
            >
              {opts.isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Partner strip inside the same calm thread card */}
        {spouses.length > 0 && (
          <div className="px-3 pb-2.5 space-y-1.5">
            {spouses.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onSelectPerson(sp.id)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#F7F7F4] border border-[#EAE8E1] flex items-center gap-2 text-left cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-[#8C8276] shrink-0" />
                {!COMPACT_CARDS && <AvatarCircle person={sp} size="xs" />}
                <span className="min-w-0 flex-1 text-[12.5px] font-medium text-[#1C1917] truncate">
                  {formatFullName(sp)}
                  {sp.nickname && (
                    <span className="font-normal text-[11px] text-[#78746E] ml-1">
                      ({sp.nickname})
                    </span>
                  )}
                </span>
                {sp.isLate && (
                  <span className="w-2 h-2 rounded-full bg-[#B95A5A] shrink-0" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        )}

        {/* Thumb-friendly quick-add chips shown automatically in Edit Mode */}
        {isEditMode && (
          <div className="px-3 py-2 border-t border-[#F0EEE8] bg-[#FAF9F6] flex flex-wrap gap-1.5">
            {getParentIds(data, person.id).length === 0 && (
              <button
                type="button"
                onClick={() => onQuickAddParents(person.id)}
                className="h-8 px-2.5 rounded-full bg-white border border-[#D4D4CE] text-[11.5px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#14532D]" />
                Parents
              </button>
            )}
            <button
              type="button"
              onClick={() => onQuickAddSpouse(person.id)}
              className="h-8 px-2.5 rounded-full bg-white border border-[#D4D4CE] text-[11.5px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3 h-3 text-[#14532D]" />
              Spouse
            </button>
            <button
              type="button"
              onClick={() => onQuickAddChild(person.id)}
              className="h-8 px-2.5 rounded-full bg-[#EAF3EE] border border-[#14532D]/25 text-[11.5px] font-semibold text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
            >
              <Baby className="w-3 h-3" />
              Add Child
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderBranchThread = (person: Person, depth = 0, visited = new Set<string>()): React.ReactNode => {
    if (visited.has(person.id) || depth > 8) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(person.id);

    const unions = getUnionsForPerson(data, person.id);
    const spouseIds = Array.from(
      new Set(unions.flatMap((u) => u.partnerIds.filter((id) => id !== person.id)))
    );
    spouseIds.forEach((id) => nextVisited.add(id));

    const children = unions
      .flatMap((u) => u.childrenIds)
      .map((cid) => data.people[cid])
      .filter((c): c is Person => Boolean(c) && !nextVisited.has(c.id));

    const isCollapsed = collapsedIds.has(person.id);
    const lineTheme = THREAD_LINE_COLORS[Math.min(depth, THREAD_LINE_COLORS.length - 1)];

    // Cap horizontal indent on deeper generations so cards stay wide & readable on narrow phones!
    const indentClass =
      depth === 0 ? 'ml-3 pl-3' : depth === 1 ? 'ml-2 pl-2.5' : 'ml-1.5 pl-2';

    return (
      <div key={person.id} className="relative">
        {renderPersonCard(person, {
          compact: depth >= 2,
          spouseIds,
          hasChildren: children.length > 0,
          childCount: children.length,
          isCollapsed,
          onToggleCollapse: () => toggleBranch(person.id),
        })}

        {children.length > 0 && !isCollapsed && (
          <div
            className={`mt-2.5 ${indentClass} border-l-[2.5px] rounded-bl-md space-y-2.5 relative`}
            style={{ borderColor: lineTheme.border }}
          >
            {/* Subtle matching colored dot at the top of this generation branch */}
            <span
              className="w-2 h-2 rounded-full absolute -left-[5.25px] -top-0.5 ring-2 ring-[#F7F7F5]"
              style={{ backgroundColor: lineTheme.dot }}
              aria-hidden="true"
            />
            {children.map((child) => renderBranchThread(child, depth + 1, nextVisited))}
          </div>
        )}
      </div>
    );
  };

  const stickyTopClass = showDemoBanner ? 'top-[84px]' : 'top-[60px]';
  const feedTopPadClass = showDemoBanner ? 'pt-[84px]' : 'pt-[60px]';
  const feedBgClass = isEditMode ? 'bg-[#EFECE5]' : 'bg-[#F7F7F5]';

  if (peopleList.length === 0) {
    return (
      <div className={`md:hidden fixed inset-0 ${feedTopPadClass} pb-28 px-5 overflow-y-auto ${feedBgClass} flex items-center justify-center`}>
        <div className="w-full max-w-sm bg-white rounded-3xl border border-[#E5E5E0] shadow-sm p-6 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Your family tree is empty
          </h2>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Start by adding yourself or a grandparent, or load everyone at once from an Excel spreadsheet.
          </p>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onStartBlankAdd}
              className="w-full min-h-[44px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
            >
              Add First Person
            </button>
            <button
              type="button"
              onClick={onOpenSpreadsheet}
              className="w-full min-h-[44px] rounded-xl border border-[#D4D4CE] bg-white text-xs font-semibold text-[#1C1917] cursor-pointer"
            >
              Import Spreadsheet (.csv)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`md:hidden fixed inset-0 overflow-y-auto overscroll-contain smooth-500 ${feedBgClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className={`${feedTopPadClass} pb-28 px-3.5 max-w-lg mx-auto space-y-3`}>
        {/* Clean feed title & single member count */}
        <div className="px-0.5 pt-2">
          <h1 className="font-display text-[22px] font-semibold text-[#1C1917] leading-tight truncate">
            {data.treeTitle || 'Family Tree'}
          </h1>
          <p className="text-xs text-[#66635E] mt-0.5 tabular-nums">
            {peopleList.length} {peopleList.length === 1 ? 'person' : 'people'} · Swipe left or right for generations
          </p>
        </div>

        {/* Solid opaque sticky generation filter chips flush under mobile top bar */}
        <div
          ref={chipStripRef}
          className={`sticky ${stickyTopClass} z-20 -mx-3.5 px-3.5 py-2 border-b border-[#E5E5E0] flex gap-1.5 overflow-x-auto no-scrollbar ${feedBgClass}`}
        >
          <button
            ref={(el) => {
              chipRefs.current['all'] = el;
            }}
            type="button"
            onClick={() => setActiveGenFilter('all')}
            className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
              activeGenFilter === 'all'
                ? 'bg-[#1C1917] border-[#1C1917] text-white'
                : 'bg-white border-[#E5E5E0] text-[#57544F]'
            }`}
          >
            Family Thread
          </button>

          {selection.selectedId && (
            <button
              ref={(el) => {
                chipRefs.current['line'] = el;
              }}
              type="button"
              onClick={() => setActiveGenFilter('line')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                activeGenFilter === 'line'
                  ? 'bg-[#14532D] border-[#14532D] text-white'
                  : 'bg-[#EAF3EE] border-[#14532D]/30 text-[#14532D]'
              }`}
            >
              Selected Line
            </button>
          )}

          {distinctGens.map((gen) => (
            <button
              key={gen}
              ref={(el) => {
                chipRefs.current[String(gen)] = el;
              }}
              type="button"
              onClick={() => setActiveGenFilter(gen)}
              className={`h-8 px-3.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
                activeGenFilter === gen
                  ? 'bg-[#1C1917] border-[#1C1917] text-white'
                  : 'bg-white border-[#E5E5E0] text-[#57544F]'
              }`}
            >
              {ordinal(gen)} Gen
            </button>
          ))}
        </div>

        {/* Vertical Family Thread Cards */}
        <div className="space-y-2.5">
          {activeGenFilter === 'all'
            ? groupedRoots.map((root) => renderBranchThread(root, 0, new Set<string>()))
            : filteredFlatList.map((p) => (
                <div key={p.id}>
                  {renderPersonCard(p, { showParentsLine: true })}
                </div>
              ))}
        </div>

        {/* Quiet maker footer at bottom of phone scroll feed */}
        <div className="pt-5 pb-2 text-center">
          <p className="text-[11px] text-[#78746E]">
            Love this? Made by <strong className="text-[#1C1917] font-semibold">Pankaj Kukreti</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
