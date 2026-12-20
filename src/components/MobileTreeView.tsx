import React, { useMemo, useState } from 'react';
import {
  Baby,
  Heart,
  MapPin,
  Plus,
  Share2,
  UserPlus,
} from 'lucide-react';
import { FamilyTreeData, Person } from '../types/family';
import {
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
  onSelectPerson: (personId: string) => void;
  onQuickAddParents: (personId: string) => void;
  onQuickAddSpouse: (personId: string) => void;
  onQuickAddChild: (personId: string) => void;
  onShare: () => void;
  onStartBlankAdd: () => void;
  onOpenSpreadsheet: () => void;
}

/**
 * Purpose-built mobile vertical thread layout (< 768px):
 * Combines Instagram-style horizontal generation filter chips with Twitter/Threads-style
 * indented vertical family lines so phones NEVER require awkward sideways zoom & pan.
 */
export function MobileTreeView({
  data,
  generations,
  selection,
  isEditMode,
  onSelectPerson,
  onQuickAddParents,
  onQuickAddSpouse,
  onQuickAddChild,
  onShare,
  onStartBlankAdd,
  onOpenSpreadsheet,
}: MobileTreeViewProps) {
  const [activeGenFilter, setActiveGenFilter] = useState<number | 'all' | 'line'>('all');

  const peopleList = useMemo(() => Object.values(data.people), [data.people]);

  const distinctGens = useMemo(() => {
    const set = new Set<number>();
    for (const p of peopleList) {
      set.add(generations[p.id] ?? 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [peopleList, generations]);

  // Build ordered vertical thread branches starting from root ancestors (or filtered generation)
  const groupedRoots = useMemo(() => {
    const roots = peopleList
      .filter((p) => getParentIds(data, p.id).length === 0)
      .sort((a, b) => (generations[a.id] ?? 1) - (generations[b.id] ?? 1) || a.birthOrder - b.birthOrder);

    // Avoid listing a spouse as a separate root if their partner already represents the couple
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

  const renderPersonCard = (person: Person, opts?: { compact?: boolean; spouseIds?: string[] }) => {
    const isSelected = selection.selectedId === person.id;
    const isHighlighted = selection.highlightedPersonIds.has(person.id);
    const hasSelection = Boolean(selection.selectedId);
    const dimmed = hasSelection && !isHighlighted && activeGenFilter === 'all';
    const lifespan = getLifespanText(person);
    const kidsCount = getChildrenIdsForPerson(data, person.id).length;
    const gen = generations[person.id] ?? 1;
    const spouses = (opts?.spouseIds || [])
      .map((id) => data.people[id])
      .filter(Boolean);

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
        <button
          type="button"
          onClick={() => onSelectPerson(person.id)}
          className="w-full p-3 flex items-center gap-3 text-left cursor-pointer"
        >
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

          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-semibold text-[#1C1917] leading-snug">
              {formatFullName(person)}
              {person.nickname && (
                <span className="font-normal text-[12px] text-[#78746E] ml-1.5">
                  ({person.nickname})
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11.5px] text-[#66635E]">
              <span>{ordinal(gen)} Gen</span>
              {lifespan && <span>{lifespan}</span>}
              {person.hometown && (
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3 text-[#8C8276]" />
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

        {/* Partner strip inside the same calm thread card (like quoted card inside Threads!) */}
        {spouses.length > 0 && (
          <div className="px-3 pb-2.5 space-y-1.5">
            {spouses.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onSelectPerson(sp.id)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#F7F7F4] border border-[#EAE8E1] flex items-center gap-2.5 text-left cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-[#8C8276] shrink-0" />
                <AvatarCircle person={sp} size="xs" />
                <span className="min-w-0 flex-1 text-[13px] font-medium text-[#1C1917] truncate">
                  {formatFullName(sp)}
                  {sp.nickname && (
                    <span className="font-normal text-[11.5px] text-[#78746E] ml-1">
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
    if (visited.has(person.id) || depth > 6) return null;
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

    return (
      <div key={person.id} className="relative">
        {renderPersonCard(person, { compact: depth >= 2, spouseIds })}

        {children.length > 0 && (
          <div className="mt-2.5 ml-4 pl-3.5 border-l-2 border-[#D8E2DC] space-y-2.5">
            {children.map((child) => renderBranchThread(child, depth + 1, nextVisited))}
          </div>
        )}
      </div>
    );
  };

  if (peopleList.length === 0) {
    return (
      <div className="md:hidden fixed inset-0 pt-24 pb-24 px-5 overflow-y-auto bg-[#F7F7F5] flex items-center justify-center">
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
      className={`md:hidden fixed inset-0 overflow-y-auto smooth-500 ${
        isEditMode ? 'bg-[#EFECE5]' : 'bg-[#F7F7F5]'
      }`}
    >
      {/* Top padding clears fixed header */}
      <div className="pt-[122px] pb-24 px-3.5 max-w-lg mx-auto space-y-3.5">
        {/* Title & member count header */}
        <div className="flex items-end justify-between gap-2 px-0.5">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1917] leading-tight">
              {data.treeTitle || 'Family Tree'}
            </h1>
            <p className="text-xs text-[#66635E] mt-0.5">
              {peopleList.length} {peopleList.length === 1 ? 'person' : 'people'} · Scroll down to browse branches
            </p>
          </div>
          <button
            type="button"
            onClick={onShare}
            className="h-8 px-3 rounded-full bg-[#14532D] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Share2 className="w-3 h-3" />
            Share
          </button>
        </div>

        {/* Instagram-style horizontal scrollable generation chips */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-3.5 px-3.5">
          <button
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
        <div className="space-y-3">
          {activeGenFilter === 'all'
            ? groupedRoots.map((root) => renderBranchThread(root, 0, new Set<string>()))
            : filteredFlatList.map((p) => (
                <div key={p.id}>{renderPersonCard(p)}</div>
              ))}
        </div>

        {/* Quiet maker footer at bottom of phone scroll feed */}
        <div className="pt-6 pb-2 text-center space-y-2">
          <p className="text-[11px] text-[#78746E]">
            Love this? Made by <strong className="text-[#1C1917] font-semibold">Pankaj Kukreti</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
