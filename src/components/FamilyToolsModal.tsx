import React, { useMemo, useState } from 'react';
import { CalendarHeart, GitFork, X } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import { formatFullName } from '../utils/lineage';
import { describeRelationship, getUpcomingFamilyDates } from '../utils/relationships';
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

  const [tab, setTab] = useState<'relationship' | 'dates'>(initialTab);
  const [fromId, setFromId] = useState<string>(
    initialFromId && data.people[initialFromId] ? initialFromId : peopleList[0]?.id || ''
  );
  const [toId, setToId] = useState<string>(
    peopleList.find((p) => p.id !== (initialFromId || peopleList[0]?.id))?.id || peopleList[0]?.id || ''
  );

  const relationship = useMemo(
    () => (fromId && toId ? describeRelationship(data, fromId, toId) : null),
    [data, fromId, toId]
  );

  const dates = useMemo(() => getUpcomingFamilyDates(data), [data]);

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
                <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-[#DCE8E0] text-center space-y-1.5">
                  <p className="font-display text-2xl font-semibold text-[#14532D]">
                    {relationship.title}
                  </p>
                  <p className="text-xs text-[#44403C]">{relationship.explanation}</p>
                  {relationship.pathNames.length > 1 && (
                    <p className="text-[11px] text-[#66635E] pt-1 leading-relaxed">
                      {relationship.pathNames.join(' → ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#66635E]">
                Upcoming birthdays and remembrance days based on the birth dates saved in your tree.
              </p>

              {dates.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] text-center text-xs text-[#66635E]">
                  No full birth dates added yet. Open any person in Edit Mode and add a birth date (e.g., <strong>1985-08-14</strong>) to see reminders here.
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
