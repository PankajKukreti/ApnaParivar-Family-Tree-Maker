import React, { useMemo, useState } from 'react';
import { CalendarHeart, Check, GitFork, Share2, X } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import { formatFullName, getChildrenIdsForPerson, getParentIds } from '../utils/lineage';
import { describeRelationship, getUpcomingFamilyDates } from '../utils/relationships';
import { copyToClipboard } from '../utils/storage';
import { AvatarCircle } from './AvatarCircle';

interface FamilyToolsModalProps {
  data: FamilyTreeData;
  initialTab?: 'relationship' | 'dates';
  initialFromId?: string | null;
  onJumpToPerson: (personId: string) => void;
  onClose: () => void;
}

export function FamilyToolsModal({
  data,
  initialTab = 'relationship',
  initialFromId,
  onJumpToPerson,
  onClose,
}: FamilyToolsModalProps) {
  const peopleList = useMemo(
    () => Object.values(data.people).sort((a, b) => a.name.localeCompare(b.name)),
    [data.people]
  );

  // Pick a close, intuitive default pair (parent <-> child) instead of two random alphabetical names
  const defaultPair = useMemo(() => {
    const startId =
      initialFromId && data.people[initialFromId]
        ? initialFromId
        : peopleList.find((p) => getParentIds(data, p.id).length > 0)?.id ||
          peopleList[0]?.id ||
          '';
    const parents = startId ? getParentIds(data, startId).filter((id) => Boolean(data.people[id])) : [];
    const kids = startId ? getChildrenIdsForPerson(data, startId).filter((id) => Boolean(data.people[id])) : [];
    const peerId =
      parents[0] ||
      kids[0] ||
      peopleList.find((p) => p.id !== startId)?.id ||
      startId;
    return { from: startId, to: peerId };
  }, [data, initialFromId, peopleList]);

  const [tab, setTab] = useState<'relationship' | 'dates'>(initialTab);
  const [fromId, setFromId] = useState<string>(defaultPair.from);
  const [toId, setToId] = useState<string>(defaultPair.to);
  const [birthdayPersonId, setBirthdayPersonId] = useState<string>(defaultPair.from);
  const [sharedKind, setSharedKind] = useState<'rel' | 'dates' | null>(null);

  const relationship = useMemo(
    () => (fromId && toId ? describeRelationship(data, fromId, toId) : null),
    [data, fromId, toId]
  );

  const dates = useMemo(() => getUpcomingFamilyDates(data), [data]);

  const shareText = async (text: string, kind: 'rel' | 'dates') => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    const ok = await copyToClipboard(text);
    if (ok) {
      setSharedKind(kind);
      window.setTimeout(() => setSharedKind(null), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Family tools"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFECE6]">
          <div className="flex gap-1.5 bg-[#F4F0E8] p-1 rounded-full">
            <button
              type="button"
              onClick={() => setTab('relationship')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'relationship' ? 'bg-white text-[#1C1917] shadow-2xs' : 'text-[#66635E]'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              How Related?
            </button>
            <button
              type="button"
              onClick={() => setTab('dates')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'dates' ? 'bg-white text-[#1C1917] shadow-2xs' : 'text-[#66635E]'
              }`}
            >
              <CalendarHeart className="w-3.5 h-3.5" />
              Dates
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'relationship' ? (
            <div className="space-y-4">
              <p className="text-xs text-[#66635E]">
                Pick any two family members to see how they are connected in plain English.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#57544F] mb-1">
                    From person
                  </label>
                  <select
                    value={fromId}
                    onChange={(e) => setFromId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                  >
                    {peopleList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatFullName(p)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#57544F] mb-1">
                    Compare with
                  </label>
                  <select
                    value={toId}
                    onChange={(e) => setToId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                  >
                    {peopleList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatFullName(p)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {relationship && (
                <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-[#DCE8E0] text-center space-y-2">
                  <p className="font-display text-2xl font-semibold text-[#14532D]">
                    {relationship.title}
                  </p>
                  <p className="text-xs text-[#44403C]">{relationship.explanation}</p>
                  {relationship.pathNames.length > 1 && (
                    <p className="text-[11px] text-[#66635E] leading-relaxed">
                      {relationship.pathNames.join(' → ')}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void shareText(
                        `${relationship.title} — ${relationship.explanation}${
                          relationship.pathNames.length > 1 ? `\n${relationship.pathNames.join(' → ')}` : ''
                        }`,
                        'rel'
                      )
                    }
                    className="mt-1 min-h-[36px] px-4 rounded-xl bg-white border border-[#CBE0D1] text-xs font-semibold text-[#14532D] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {sharedKind === 'rel' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    {sharedKind === 'rel' ? 'Copied!' : 'Share'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#66635E]">
                  Upcoming birthdays and remembrance days.
                </p>
                {dates.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      void shareText(
                        dates
                          .slice(0, 10)
                          .map((ev) => `${ev.label}: ${formatFullName(ev.person)} (${ev.type === 'remembrance' ? 'Remembrance' : 'Birthday'})`)
                          .join('\n'),
                        'dates'
                      )
                    }
                    className="shrink-0 h-8 px-3 rounded-lg bg-[#F4F7F5] border border-[#CBE0D1] text-[11px] font-semibold text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {sharedKind === 'dates' ? <Check className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
                    {sharedKind === 'dates' ? 'Copied!' : 'Share'}
                  </button>
                )}
              </div>

              {dates.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] text-center space-y-3">
                  <p className="text-xs text-[#57544F]">
                    No birth dates saved yet. Pick someone to add their birthday.
                  </p>
                  {peopleList.length > 0 && (
                    <div className="flex gap-2">
                      <select
                        value={birthdayPersonId}
                        onChange={(e) => setBirthdayPersonId(e.target.value)}
                        className="flex-1 min-h-[40px] px-2.5 rounded-xl border border-[#D4D4CE] bg-white text-xs text-[#1C1917]"
                      >
                        {peopleList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatFullName(p)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!birthdayPersonId) return;
                          onClose();
                          onJumpToPerson(birthdayPersonId);
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-[#14532D] text-white text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Add birthday
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-[#EFECE6] rounded-2xl border border-[#E5E5E0] overflow-hidden">
                  {dates.slice(0, 12).map((ev) => (
                    <li key={`${ev.person.id}_${ev.type}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToPerson(ev.person.id);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#F7F7F4] text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <AvatarCircle person={ev.person} size="xs" />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[#1C1917] truncate">
                              {formatFullName(ev.person)}
                            </span>
                            <span className="block text-[11px] text-[#78746E]">
                              {ev.type === 'remembrance' ? 'Remembrance day' : 'Birthday'}
                              {ev.isThisMonth ? ' · This month' : ''}
                            </span>
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-[#14532D] shrink-0 tabular-nums">
                          {ev.label}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
