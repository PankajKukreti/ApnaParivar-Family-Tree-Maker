import React, { useMemo, useState } from 'react';
import { CalendarHeart, Check, GitFork, Share2, Sparkles, X } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import { formatFullName, getChildrenIdsForPerson, getParentIds } from '../utils/lineage';
import { describeRelationship, getUpcomingFamilyDates } from '../utils/relationships';
import { copyToClipboard } from '../utils/storage';
import { AvatarCircle } from './AvatarCircle';

interface FamilyToolsModalProps {
  data: FamilyTreeData;
  initialTab?: 'relationship' | 'dates' | 'quiz';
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

  const [tab, setTab] = useState<'relationship' | 'dates' | 'quiz'>(initialTab);
  const [fromId, setFromId] = useState<string>(defaultPair.from);
  const [toId, setToId] = useState<string>(defaultPair.to);
  const [birthdayPersonId, setBirthdayPersonId] = useState<string>(defaultPair.from);
  const [sharedKind, setSharedKind] = useState<'rel' | 'dates' | null>(null);
  const [quizRound, setQuizRound] = useState(0);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0 });

  const relationship = useMemo(
    () => (fromId && toId ? describeRelationship(data, fromId, toId) : null),
    [data, fromId, toId]
  );

  const quizQuestion = useMemo(() => {
    if (peopleList.length < 3) return null;
    const pool = peopleList.filter((p) => !/^not known$/i.test(p.name.trim()));
    if (pool.length < 3) return null;
    const maxTries = 24;
    for (let t = 0; t < maxTries; t++) {
      const aIdx = (quizRound * 7 + t * 3) % pool.length;
      const bIdx = (quizRound * 11 + t * 5 + 1) % pool.length;
      if (aIdx === bIdx) continue;
      const pA = pool[aIdx];
      const pB = pool[bIdx];
      const rel = describeRelationship(data, pA.id, pB.id);
      if (!rel || !rel.title || /same person|not connected/i.test(rel.title)) continue;
      const distractorsPool = [
        'Grandfather',
        'Grandmother',
        'Uncle',
        'Aunt',
        'Cousin',
        'Father',
        'Mother',
        'Brother',
        'Sister',
        'Nephew',
        'Niece',
        'Spouse',
        'Son',
        'Daughter',
      ];
      const lowerAnswer = rel.title.toLowerCase();
      const picks = distractorsPool.filter((d) => d.toLowerCase() !== lowerAnswer);
      const chosenDistractors = [
        picks[(quizRound + t) % picks.length],
        picks[(quizRound + t + 3) % picks.length],
        picks[(quizRound + t + 7) % picks.length],
      ];
      const options = Array.from(new Set([rel.title, ...chosenDistractors])).slice(0, 4);
      // Stable per-round shuffle
      options.sort((x, y) => ((x.charCodeAt(0) + quizRound * 13) % 17) - ((y.charCodeAt(0) + quizRound * 13) % 17));
      return { from: pA, to: pB, answer: rel.title, explanation: rel.explanation, options };
    }
    return null;
  }, [data, peopleList, quizRound]);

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
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'dates' ? 'bg-white text-[#1C1917] shadow-2xs' : 'text-[#66635E]'
              }`}
            >
              <CalendarHeart className="w-3.5 h-3.5" />
              Dates
            </button>
            <button
              type="button"
              onClick={() => setTab('quiz')}
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'quiz' ? 'bg-white text-[#14532D] shadow-2xs' : 'text-[#66635E]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Quiz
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
          ) : tab === 'dates' ? (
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
          ) : (
            <div className="space-y-4">
              {quizQuestion ? (
                <>
                  <div className="flex items-center justify-between text-xs text-[#66635E]">
                    <span>Guess how they&apos;re related</span>
                    <span className="font-semibold text-[#14532D] tabular-nums">
                      Score: {quizScore.correct}/{quizScore.total}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F7F5] border border-[#DCE8E0] text-center space-y-2">
                    <div className="flex items-center justify-center gap-3">
                      <div className="flex flex-col items-center gap-1 min-w-0 max-w-[110px]">
                        <AvatarCircle person={quizQuestion.from} size="md" />
                        <span className="text-xs font-semibold text-[#1C1917] truncate w-full">
                          {quizQuestion.from.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#14532D] px-2">→</span>
                      <div className="flex flex-col items-center gap-1 min-w-0 max-w-[110px]">
                        <AvatarCircle person={quizQuestion.to} size="md" />
                        <span className="text-xs font-semibold text-[#1C1917] truncate w-full">
                          {quizQuestion.to.name}
                        </span>
                      </div>
                    </div>
                    <p className="text-[12.5px] text-[#44403C] pt-1">
                      Who is <strong>{quizQuestion.to.name}</strong> to <strong>{quizQuestion.from.name}</strong>?
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {quizQuestion.options.map((opt) => {
                      const answered = quizChoice !== null;
                      const isRight = opt === quizQuestion.answer;
                      const isPicked = opt === quizChoice;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered}
                          onClick={() => {
                            setQuizChoice(opt);
                            setQuizScore((prev) => ({
                              correct: prev.correct + (isRight ? 1 : 0),
                              total: prev.total + 1,
                            }));
                          }}
                          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            answered
                              ? isRight
                                ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                                : isPicked
                                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                                  : 'bg-[#F7F7F5] border-[#E5E5E0] text-[#8C8880]'
                              : 'bg-white border-[#D4D4CE] hover:border-[#14532D] text-[#1C1917]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizChoice !== null && (
                    <div className="space-y-2.5 text-center">
                      <p className="text-xs text-[#44403C]">
                        {quizChoice === quizQuestion.answer ? 'Spot on! ' : `It's ${quizQuestion.answer}. `}
                        {quizQuestion.explanation}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizChoice(null);
                          setQuizRound((r) => r + 1);
                        }}
                        className="w-full min-h-[44px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
                      >
                        Next question
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#66635E] text-center py-6">
                  Add at least 3 connected family members to play the quiz.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
