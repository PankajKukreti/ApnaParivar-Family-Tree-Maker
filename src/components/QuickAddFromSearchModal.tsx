import React, { useMemo, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { FamilyTreeData, Gender, TitlePrefix } from '../types/family';
import { formatFullName, normalizeSearchName } from '../utils/lineage';

export type QuickConnectionMode = 'unlinked' | 'childOfUnion' | 'spouseOf' | 'parentOf';

interface QuickAddFromSearchModalProps {
  data: FamilyTreeData;
  initialName: string;
  onSave: (payload: {
    name: string;
    title: TitlePrefix;
    gender: Gender;
    nickname: string;
    connection: QuickConnectionMode;
    targetId: string;
  }) => void;
  onSelectExisting: (personId: string) => void;
  onClose: () => void;
}

export function QuickAddFromSearchModal({
  data,
  initialName,
  onSave,
  onSelectExisting,
  onClose,
}: QuickAddFromSearchModalProps) {
  const [name, setName] = useState(initialName.trim());
  const [gender, setGender] = useState<Gender>('male');
  const [title, setTitle] = useState<TitlePrefix>('Mr.');
  const [nickname, setNickname] = useState('');
  const [connection, setConnection] = useState<QuickConnectionMode>('childOfUnion');
  const [targetId, setTargetId] = useState('');

  const unionOptions = useMemo(() => {
    return Object.values(data.unions)
      .filter((u) => u.partnerIds.length > 0)
      .map((u) => {
        const names = u.partnerIds
          .map((pid) => data.people[pid]?.name || '')
          .filter(Boolean)
          .join(' & ');
        return { id: u.id, label: names || 'Family couple' };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  const peopleOptions = useMemo(() => {
    return Object.values(data.people).sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  const rootPeopleOptions = useMemo(() => {
    return peopleOptions.filter((p) => !p.parentUnionId);
  }, [peopleOptions]);

  // Helpful duplicate guard: warn if a very similar name/nickname already exists
  const closeMatches = useMemo(() => {
    const q = normalizeSearchName(name);
    if (q.length < 3) return [];
    const prefix = q.slice(0, 3);
    return Object.values(data.people)
      .filter((p) => {
        const clean = normalizeSearchName(p.name);
        return clean.includes(prefix) || (p.nickname || '').toLowerCase().includes(prefix);
      })
      .slice(0, 3);
  }, [data.people, name]);

  const resolvedTargetId = useMemo(() => {
    if (connection === 'childOfUnion') {
      return targetId && unionOptions.some((u) => u.id === targetId)
        ? targetId
        : unionOptions[0]?.id || '';
    }
    if (connection === 'spouseOf') {
      return targetId && peopleOptions.some((p) => p.id === targetId)
        ? targetId
        : peopleOptions[0]?.id || '';
    }
    if (connection === 'parentOf') {
      return targetId && rootPeopleOptions.some((p) => p.id === targetId)
        ? targetId
        : rootPeopleOptions[0]?.id || '';
    }
    return '';
  }, [connection, targetId, unionOptions, peopleOptions, rootPeopleOptions]);

  const handleGenderChange = (nextGender: Gender) => {
    setGender(nextGender);
    if (nextGender === 'female' && (title === 'Mr.' || title === 'Master')) setTitle('Mrs.');
    if (nextGender === 'male' && (title === 'Mrs.' || title === 'Ms.' || title === 'Miss'))
      setTitle('Mr.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Add ${name || 'person'} to tree`}
      onClick={onClose}
    >
      <form
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({
            name: name.trim(),
            title,
            gender,
            nickname: nickname.trim(),
            connection,
            targetId: resolvedTargetId,
          });
        }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#14532D]" />
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Add {name.trim() || 'New Person'}
            </h2>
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

        <div className="p-5 space-y-4">
          {closeMatches.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs space-y-1.5">
              <p className="font-medium text-[#92400E]">Did you mean someone already here?</p>
              <div className="flex flex-wrap gap-1.5">
                {closeMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectExisting(m.id);
                    }}
                    className="px-2.5 py-1 rounded-full bg-white border border-[#FCD34D] text-[#78350F] font-medium hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    {formatFullName(m)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#57544F] mb-1">Title</label>
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value as TitlePrefix)}
                className="w-full h-10 px-2.5 rounded-xl border border-[#D4D4CE] bg-white text-sm"
              >
                <option value="Mr.">Mr.</option>
                <option value="Mrs.">Mrs.</option>
                <option value="Ms.">Ms.</option>
                <option value="Miss">Miss</option>
                <option value="Master">Master</option>
                <option value="Dr.">Dr.</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-[#57544F] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Mahesh Sharma"
                className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                autoFocus
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#57544F] mb-1">Gender</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['male', 'female'] as Gender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGenderChange(g)}
                    className={`h-10 rounded-xl text-xs font-semibold border cursor-pointer ${
                      gender === g
                        ? 'bg-[#14532D] border-[#14532D] text-white'
                        : 'bg-white border-[#D4D4CE] text-[#57544F]'
                    }`}
                  >
                    {g === 'male' ? 'Male' : 'Female'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#57544F] mb-1">
                Nickname <span className="font-normal text-[#8C8276]">(optional)</span>
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Home name"
                className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2.5">
            <label className="block text-xs font-semibold text-[#1C1917]">
              How is {name.trim() || 'this person'} connected?
            </label>
            <select
              value={connection}
              onChange={(e) => {
                setConnection(e.target.value as QuickConnectionMode);
                setTargetId('');
              }}
              className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
            >
              {unionOptions.length > 0 && <option value="childOfUnion">Child of…</option>}
              {peopleOptions.length > 0 && <option value="spouseOf">Spouse of…</option>}
              {rootPeopleOptions.length > 0 && <option value="parentOf">Parent of…</option>}
              <option value="unlinked">Leave unlinked for now</option>
            </select>

            {connection === 'childOfUnion' && unionOptions.length > 0 && (
              <select
                value={resolvedTargetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
              >
                {unionOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            )}

            {connection === 'spouseOf' && peopleOptions.length > 0 && (
              <select
                value={resolvedTargetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
              >
                {peopleOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatFullName(p)}
                  </option>
                ))}
              </select>
            )}

            {connection === 'parentOf' && rootPeopleOptions.length > 0 && (
              <select
                value={resolvedTargetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
              >
                {rootPeopleOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatFullName(p)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[#EFECE6] bg-[#FAF9F7]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-[#E5E5E0] bg-white text-xs font-medium text-[#44403C] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="h-10 px-5 rounded-xl bg-[#14532D] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            Save &amp; Go to {name.trim().split(' ')[0] || 'Person'}
          </button>
        </div>
      </form>
    </div>
  );
}
