import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  KeyRound,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  FamilyTreeData,
  Gender,
  MARITAL_LABELS,
  MaritalStatus,
  Person,
  Suggestion,
  TITLE_OPTIONS,
  TitlePrefix,
  UnionStatus,
} from '../types/family';
import {
  SelectionContext,
  findDuplicatePeople,
  formatFullName,
  getAvatarPalette,
  getChildrenIdsForPerson,
  getInitials,
  getParentIds,
  getSpouseId,
  getSpouseSummary,
  getUnionsForPerson,
  guessLastName,
} from '../utils/lineage';
import { compressImageFile, loadLastPdfPassword, sanitizeText, saveLastPdfPassword } from '../utils/storage';
import { buildFamilyTreePdf, generatePdfPassword } from '../utils/pdfExport';
import { AvatarCircle } from './AvatarCircle';
import { FeedbackSection } from './FeedbackSection';

interface ModalFrameProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  dirty?: boolean;
  onDiscardDraft?: () => void;
}

export function ModalFrame({
  title,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
  dirty = false,
  onDiscardDraft,
}: ModalFrameProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [dragY, setDragY] = useState(0);
  const touchStartYRef = useRef<number | null>(null);

  const attemptClose = () => {
    if (dirty) {
      setConfirmDiscard(true);
    } else {
      onDiscardDraft?.();
      onClose();
    }
  };

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    if (dy > 0) setDragY(dy);
  };

  const handleSheetTouchEnd = () => {
    const pulled = dragY;
    touchStartYRef.current = null;
    setDragY(0);
    if (pulled > 80) attemptClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        attemptClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 overflow-y-auto no-print smooth-500"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={attemptClose}
    >
      <div
        className={`w-full ${maxWidthClass} bg-white border border-[#E5E5E0] rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden md:my-auto max-h-[92vh] md:max-h-none flex flex-col sheet-slide-up`}
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : { transition: 'transform 220ms ease-out' }
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 cursor-grab md:cursor-default touch-pan-y"
          onTouchStart={handleSheetTouchStart}
          onTouchMove={handleSheetTouchMove}
          onTouchEnd={handleSheetTouchEnd}
        >
          <div className="md:hidden w-10 h-1 rounded-full bg-[#D4D4CE] mx-auto mt-2.5" aria-hidden="true" />
          <div className="flex items-center justify-between px-5 py-3.5 md:py-4 border-b border-[#E5E5E0]">
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">{title}</h2>
            <button
              type="button"
              onClick={attemptClose}
              aria-label="Close"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F7F7F5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {confirmDiscard && (
          <div className="px-5 py-3 bg-[#FFFBEB] border-b border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E] shrink-0">
            <span>Discard what you typed?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDiscard(false);
                  onDiscardDraft?.();
                  onClose();
                }}
                className="min-h-[34px] px-3 rounded-lg bg-[#92400E] text-white font-medium cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="min-h-[34px] px-3 rounded-lg bg-white border border-[#FDE68A] text-[#92400E] font-medium cursor-pointer"
              >
                Keep Editing
              </button>
            </div>
          </div>
        )}

        <div className="p-5 pb-7 md:pb-5 max-h-[82vh] md:max-h-[80vh] overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

/* ---------- 1. Simplified Add / Edit Person Modal (Photo + Name + Male/Female + Marital + Late, rest under More) ---------- */
export interface MemberFormPayload {
  title: TitlePrefix;
  name: string;
  nickname: string;
  gender: Gender;
  isLate: boolean;
  birthDate: string;
  deathYear: string;
  maritalStatus: MaritalStatus;
  hometown: string;
  notes: string;
  photoUrl?: string;
}

interface MemberFormModalProps {
  mode: 'create' | 'edit';
  data: FamilyTreeData;
  initial?: Person;
  initialDraft?: Partial<MemberFormPayload>;
  onDraftChange?: (values: Record<string, unknown>) => void;
  onClearDraft?: () => void;
  onSave: (payload: MemberFormPayload) => void;
  onClose: () => void;
}

const MARITAL_CHOICES: Array<{ value: MaritalStatus; label: string }> = [
  { value: 'unmarried', label: 'Unmarried' },
  { value: 'married', label: 'Married' },
  { value: 'widowed', label: 'Widowed' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'married_twice', label: 'Married twice' },
];

export function MemberFormModal({
  mode,
  data,
  initial,
  initialDraft,
  onDraftChange,
  onClearDraft,
  onSave,
  onClose,
}: MemberFormModalProps) {
  const [title, setTitle] = useState<TitlePrefix>(
    (initialDraft?.title as TitlePrefix) ?? initial?.title ?? 'Mr.'
  );
  const [titleTouched, setTitleTouched] = useState(Boolean(initial?.title));
  const [name, setName] = useState((initialDraft?.name as string) ?? initial?.name ?? '');
  const [nickname, setNickname] = useState((initialDraft?.nickname as string) ?? initial?.nickname ?? '');
  const [gender, setGender] = useState<Gender>((initialDraft?.gender as Gender) ?? initial?.gender ?? 'male');
  const [isLate, setIsLate] = useState<boolean>(
    typeof initialDraft?.isLate === 'boolean' ? initialDraft.isLate : initial?.isLate ?? false
  );
  const [birthDate, setBirthDate] = useState((initialDraft?.birthDate as string) ?? initial?.birthDate ?? '');
  const [deathYear, setDeathYear] = useState((initialDraft?.deathYear as string) ?? initial?.deathYear ?? '');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>(
    (initialDraft?.maritalStatus as MaritalStatus) ?? initial?.maritalStatus ?? 'unmarried'
  );
  const [hometown, setHometown] = useState((initialDraft?.hometown as string) ?? initial?.hometown ?? '');
  const [notes, setNotes] = useState((initialDraft?.notes as string) ?? initial?.notes ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(
    (initialDraft?.photoUrl as string | undefined) ?? initial?.photoUrl
  );
  const [showMore, setShowMore] = useState(
    Boolean(nickname || hometown || birthDate || deathYear || notes)
  );
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(Boolean(initialDraft));
  const fileRef = useRef<HTMLInputElement>(null);

  const hasLinkedSpouse = initial ? getUnionsForPerson(data, initial.id).length > 0 : false;
  const duplicates = useMemo(
    () => findDuplicatePeople(data, name, initial?.id),
    [data, name, initial?.id]
  );

  // Auto-save unfinished draft privately on this device
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setDirty(true);
    onDraftChange?.({
      title,
      name,
      nickname,
      gender,
      isLate,
      birthDate,
      deathYear,
      maritalStatus,
      hometown,
      notes,
      photoUrl,
    });
  }, [title, name, nickname, gender, isLate, birthDate, deathYear, maritalStatus, hometown, notes, photoUrl]);

  const handleGenderPick = (nextGender: Gender) => {
    setGender(nextGender);
    if (!titleTouched || title === 'Mr.' || title === 'Mrs.' || title === 'Ms.' || title === 'Miss' || title === 'Master') {
      setTitle(nextGender === 'male' ? 'Mr.' : maritalStatus === 'unmarried' ? 'Ms.' : 'Mrs.');
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 220, 0.8);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that photo.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, 80);
    if (!cleanName) {
      setError('Please enter a name.');
      return;
    }
    onClearDraft?.();
    onSave({
      title,
      name: cleanName,
      nickname: sanitizeText(nickname, 40),
      gender,
      isLate,
      birthDate: sanitizeText(birthDate, 20),
      deathYear: isLate ? sanitizeText(deathYear, 12) : '',
      maritalStatus,
      hometown: sanitizeText(hometown, 50),
      notes: sanitizeText(notes, 450),
      photoUrl,
    });
  };

  const palette = getAvatarPalette(initial?.id || 'new');
  const previewInitials = getInitials(name || 'F');

  return (
    <ModalFrame
      title={mode === 'create' ? 'Add First Person' : 'Edit Details'}
      onClose={onClose}
      dirty={dirty}
      onDiscardDraft={onClearDraft}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Top Priority: Photo Circle with Camera button */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="relative">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Profile preview"
                className="w-20 h-20 rounded-full object-cover border-2 border-[#E5E5E0]"
              />
            ) : (
              <div
                style={{ backgroundColor: palette.bg, color: palette.text }}
                className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-semibold border-2 border-[#E5E5E0]"
              >
                {previewInitials}
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title={photoUrl ? 'Change photo' : 'Add photo'}
              aria-label={photoUrl ? 'Change photo' : 'Add photo'}
              className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#1C1917] text-white border-2 border-white flex items-center justify-center hover:bg-[#14532D] cursor-pointer shadow-sm"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>
          {photoUrl && (
            <button
              type="button"
              onClick={() => setPhotoUrl(undefined)}
              className="text-xs text-[#66635E] hover:text-[#991B1B] cursor-pointer"
            >
              Use letter circle instead
            </button>
          )}
        </div>

        {/* Essential 1: Name + non-blocking duplicate warning */}
        <div>
          <label className="block text-xs font-semibold text-[#44403C] mb-1">Full Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="e.g. Rajesh Sharma"
            required
            autoFocus
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E5E5E0] bg-white text-sm font-medium"
          />
          {duplicates.length > 0 && (
            <p className="mt-1.5 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-2.5 py-1.5">
              {formatFullName(duplicates[0])} is already in this tree — you can still save if this is a different person.
            </p>
          )}
        </div>

        {/* Essential 2: Two big Male / Female buttons */}
        <div>
          <p className="text-xs font-semibold text-[#44403C] mb-1.5">Male or Female</p>
          <div className="grid grid-cols-2 gap-2.5">
            {(['male', 'female'] as Gender[]).map((g) => {
              const active = gender === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGenderPick(g)}
                  aria-pressed={active}
                  className={`min-h-[48px] rounded-xl border text-sm font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0] hover:bg-[#E5E5E0]/70'
                  }`}
                >
                  {g === 'male' ? 'Male' : 'Female'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Essential 3: Clean Marital Status tap buttons */}
        <div>
          <p className="text-xs font-semibold text-[#44403C] mb-1.5">Marital Status</p>
          <div className="flex flex-wrap gap-1.5">
            {MARITAL_CHOICES.map((opt) => {
              const active = maritalStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMaritalStatus(opt.value)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0] hover:bg-[#E5E5E0]/70'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {maritalStatus === 'unmarried' && hasLinkedSpouse && (
            <p className="mt-1.5 text-xs text-[#92400E]">
              Note: A spouse is still linked to this person on the tree.
            </p>
          )}
        </div>

        {/* Essential 4: Late tick */}
        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer min-h-[42px]">
          <input
            type="checkbox"
            checked={isLate}
            onChange={(e) => setIsLate(e.target.checked)}
            className="w-4 h-4 accent-[#DC2626]"
          />
          <span className="inline-block w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
          Late (passed away)
        </label>

        {/* Optional Details tucked cleanly inside "+ More details" */}
        <div className="border-t border-[#E5E5E0] pt-3">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="min-h-[40px] w-full px-3 rounded-xl bg-[#F7F7F5] hover:bg-[#ECECE6] text-xs font-semibold text-[#44403C] flex items-center justify-between cursor-pointer"
          >
            <span>{showMore ? 'Hide more details' : '+ More details (optional)'}</span>
            {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMore && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#66635E] mb-1">Title</label>
                  <select
                    value={title}
                    onChange={(e) => {
                      setTitleTouched(true);
                      setTitle(e.target.value as TitlePrefix);
                    }}
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#E5E5E0] bg-white text-sm"
                  >
                    {TITLE_OPTIONS.map((t) => (
                      <option key={t || 'none'} value={t}>
                        {t || 'None'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#66635E] mb-1">Nickname</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={40}
                    placeholder="e.g. Raju, Guddi"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#66635E] mb-1">City or Village</label>
                  <input
                    type="text"
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                    maxLength={50}
                    placeholder="e.g. Jaipur"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#66635E] mb-1">Birthday</label>
                  <input
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    maxLength={20}
                    placeholder="e.g. 12 May 1972"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm tabular-nums"
                  />
                </div>
              </div>

              {isLate && (
                <div>
                  <label className="block text-xs font-medium text-[#66635E] mb-1">Passing Year</label>
                  <input
                    type="text"
                    value={deathYear}
                    onChange={(e) => setDeathYear(e.target.value)}
                    maxLength={12}
                    placeholder="e.g. 2018"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm tabular-nums"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#66635E] mb-1">Family Note</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={450}
                  rows={2}
                  placeholder="Short life story or favorite memory..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E5E0] bg-white text-sm resize-none"
                />
              </div>
            </div>
          )}
        </div>

        {error && <p className="text-xs text-[#991B1B]">{error}</p>}

        <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E0]">
          <button
            type="button"
            onClick={() => {
              onClearDraft?.();
              onClose();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E5E0] text-sm text-[#44403C] hover:bg-[#F7F7F5] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
          >
            {mode === 'create' ? 'Add Person' : 'Save Changes'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- 2. Add Spouse / 2nd Spouse Modal (matching simple big buttons + More details) ---------- */
interface AddSpouseModalProps {
  data: FamilyTreeData;
  target: Person;
  existingUnionCount: number;
  initialDraft?: Record<string, unknown>;
  onDraftChange?: (values: Record<string, unknown>) => void;
  onClearDraft?: () => void;
  onSave: (payload: {
    title: TitlePrefix;
    name: string;
    nickname: string;
    gender: Gender;
    isLate: boolean;
    deathYear: string;
    prevUnionStatus?: UnionStatus;
  }) => void;
  onClose: () => void;
}

export function AddSpouseModal({
  data,
  target,
  existingUnionCount,
  initialDraft,
  onDraftChange,
  onClearDraft,
  onSave,
  onClose,
}: AddSpouseModalProps) {
  const defaultGender: Gender = target.gender === 'male' ? 'female' : 'male';
  const [gender, setGender] = useState<Gender>((initialDraft?.gender as Gender) ?? defaultGender);
  const [title, setTitle] = useState<TitlePrefix>(
    (initialDraft?.title as TitlePrefix) ?? (defaultGender === 'male' ? 'Mr.' : 'Mrs.')
  );
  const [name, setName] = useState((initialDraft?.name as string) ?? '');
  const [nickname, setNickname] = useState((initialDraft?.nickname as string) ?? '');
  const [isLate, setIsLate] = useState<boolean>(Boolean(initialDraft?.isLate));
  const [deathYear, setDeathYear] = useState((initialDraft?.deathYear as string) ?? '');
  const [prevUnionStatus, setPrevUnionStatus] = useState<UnionStatus>(
    (initialDraft?.prevUnionStatus as UnionStatus) ??
      (target.maritalStatus === 'divorced' ? 'divorced' : 'widowed')
  );
  const [showMore, setShowMore] = useState(Boolean(nickname || deathYear));
  const [dirty, setDirty] = useState(Boolean(initialDraft));
  const [error, setError] = useState<string | null>(null);

  const duplicates = useMemo(() => findDuplicatePeople(data, name), [data, name]);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setDirty(true);
    onDraftChange?.({ title, name, nickname, gender, isLate, deathYear, prevUnionStatus });
  }, [title, name, nickname, gender, isLate, deathYear, prevUnionStatus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, 80);
    if (!cleanName) {
      setError('Please enter a name.');
      return;
    }
    onClearDraft?.();
    onSave({
      title,
      name: cleanName,
      nickname: sanitizeText(nickname, 40),
      gender,
      isLate,
      deathYear: isLate ? sanitizeText(deathYear, 12) : '',
      prevUnionStatus: existingUnionCount >= 1 ? prevUnionStatus : undefined,
    });
  };

  return (
    <ModalFrame
      title={existingUnionCount >= 1 ? `Add 2nd Spouse for ${target.name}` : `Add Spouse for ${target.name}`}
      onClose={onClose}
      dirty={dirty}
      onDiscardDraft={onClearDraft}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#44403C] mb-1">Full Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder={gender === 'male' ? "Enter husband's name" : "Enter wife's name"}
            required
            autoFocus
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E5E5E0] bg-white text-sm font-medium"
          />
          {duplicates.length > 0 && (
            <p className="mt-1.5 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-2.5 py-1.5">
              {formatFullName(duplicates[0])} is already in this tree — you can still save if this is someone else.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(['male', 'female'] as Gender[]).map((g) => {
            const active = gender === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGender(g);
                  setTitle(g === 'male' ? 'Mr.' : 'Mrs.');
                }}
                aria-pressed={active}
                className={`min-h-[46px] rounded-xl border text-sm font-semibold cursor-pointer ${
                  active
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0] hover:bg-[#E5E5E0]/70'
                }`}
              >
                {g === 'male' ? 'Husband' : 'Wife'}
              </button>
            );
          })}
        </div>

        {existingUnionCount >= 1 && (
          <div>
            <p className="text-xs font-semibold text-[#44403C] mb-1.5">Earlier Marriage</p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { v: 'widowed', l: 'Widowed' },
                  { v: 'divorced', l: 'Divorced' },
                  { v: 'previous', l: 'Earlier marriage' },
                ] as Array<{ v: UnionStatus; l: string }>
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setPrevUnionStatus(opt.v)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    prevUnionStatus === opt.v
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0]'
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer min-h-[42px]">
          <input
            type="checkbox"
            checked={isLate}
            onChange={(e) => setIsLate(e.target.checked)}
            className="w-4 h-4 accent-[#DC2626]"
          />
          <span className="inline-block w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
          Late (passed away)
        </label>

        <div className="border-t border-[#E5E5E0] pt-3">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="min-h-[40px] w-full px-3 rounded-xl bg-[#F7F7F5] hover:bg-[#ECECE6] text-xs font-semibold text-[#44403C] flex items-center justify-between cursor-pointer"
          >
            <span>{showMore ? 'Hide more details' : '+ More details (optional)'}</span>
            {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMore && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#66635E] mb-1">Title</label>
                <select
                  value={title}
                  onChange={(e) => setTitle(e.target.value as TitlePrefix)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#E5E5E0] bg-white text-sm"
                >
                  {TITLE_OPTIONS.map((t) => (
                    <option key={t || 'none'} value={t}>
                      {t || 'None'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#66635E] mb-1">Nickname</label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={40}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
                />
              </div>
              {isLate && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#66635E] mb-1">Passing Year</label>
                  <input
                    type="text"
                    value={deathYear}
                    onChange={(e) => setDeathYear(e.target.value)}
                    placeholder="e.g. 2010"
                    maxLength={12}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm tabular-nums"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {error && <p className="text-xs text-[#991B1B]">{error}</p>}

        <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E0]">
          <button
            type="button"
            onClick={() => {
              onClearDraft?.();
              onClose();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-medium cursor-pointer"
          >
            Add Spouse
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- 3. Add Parents Above Top-Row Founder Modal (NEW!) ---------- */
interface AddParentsModalProps {
  child: Person;
  initialDraft?: Record<string, unknown>;
  onDraftChange?: (values: Record<string, unknown>) => void;
  onClearDraft?: () => void;
  onSave: (payload: {
    fatherName: string;
    fatherLate: boolean;
    motherName: string;
    motherLate: boolean;
  }) => void;
  onClose: () => void;
}

export function AddParentsModal({
  child,
  initialDraft,
  onDraftChange,
  onClearDraft,
  onSave,
  onClose,
}: AddParentsModalProps) {
  const words = child.name.trim().split(/\s+/);
  const guessSur = words.length >= 2 ? ` ${words[words.length - 1]}` : '';
  const [fatherName, setFatherName] = useState((initialDraft?.fatherName as string) ?? '');
  const [fatherLate, setFatherLate] = useState<boolean>(Boolean(initialDraft?.fatherLate));
  const [motherName, setMotherName] = useState((initialDraft?.motherName as string) ?? '');
  const [motherLate, setMotherLate] = useState<boolean>(Boolean(initialDraft?.motherLate));
  const [dirty, setDirty] = useState(Boolean(initialDraft));
  const [error, setError] = useState<string | null>(null);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setDirty(true);
    onDraftChange?.({ fatherName, fatherLate, motherName, motherLate });
  }, [fatherName, fatherLate, motherName, motherLate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const f = sanitizeText(fatherName, 80);
    const m = sanitizeText(motherName, 80);
    if (!f && !m) {
      setError('Please enter at least a father or mother name.');
      return;
    }
    onClearDraft?.();
    onSave({ fatherName: f, fatherLate, motherName: m, motherLate });
  };

  return (
    <ModalFrame
      title={`Add Parents for ${child.name}`}
      onClose={onClose}
      dirty={dirty}
      onDiscardDraft={onClearDraft}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-[#66635E]">
          Add one or both parents above {child.name} to extend your family tree upward.
        </p>

        <div className="p-3.5 rounded-xl bg-[#F7F7F5] space-y-2">
          <label className="block text-xs font-semibold text-[#1C1917]">Father&apos;s Name</label>
          <input
            type="text"
            value={fatherName}
            onChange={(e) => setFatherName(e.target.value)}
            maxLength={80}
            autoFocus
            placeholder={`e.g. Mohan${guessSur}`}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
            <input
              type="checkbox"
              checked={fatherLate}
              onChange={(e) => setFatherLate(e.target.checked)}
              className="w-4 h-4 accent-[#DC2626]"
            />
            Late (passed away)
          </label>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F7F7F5] space-y-2">
          <label className="block text-xs font-semibold text-[#1C1917]">Mother&apos;s Name</label>
          <input
            type="text"
            value={motherName}
            onChange={(e) => setMotherName(e.target.value)}
            maxLength={80}
            placeholder={`e.g. Savitri${guessSur}`}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
            <input
              type="checkbox"
              checked={motherLate}
              onChange={(e) => setMotherLate(e.target.checked)}
              className="w-4 h-4 accent-[#DC2626]"
            />
            Late (passed away)
          </label>
        </div>

        {error && <p className="text-xs text-[#991B1B]">{error}</p>}

        <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E0]">
          <button
            type="button"
            onClick={() => {
              onClearDraft?.();
              onClose();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-medium cursor-pointer"
          >
            Add Parents
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- 4. Add Children Modal (Boy/Girl combos + Copy Row + blank warning) ---------- */
export interface ChildDraft {
  gender: Gender;
  firstName: string;
  lastName: string;
  nickname: string;
  title: TitlePrefix;
}

interface AddChildrenModalProps {
  data: FamilyTreeData;
  parentPersonId: string;
  initialDraft?: Record<string, unknown>;
  onDraftChange?: (values: Record<string, unknown>) => void;
  onClearDraft?: () => void;
  onSave: (targetUnionId: string | null, children: ChildDraft[]) => void;
  onClose: () => void;
}

const PRESETS: Array<{ label: string; boys: number; girls: number }> = [
  { label: '1 Boy', boys: 1, girls: 0 },
  { label: '1 Girl', boys: 0, girls: 1 },
  { label: '2 Boys', boys: 2, girls: 0 },
  { label: '3 Boys', boys: 3, girls: 0 },
  { label: '1 Boy · 1 Girl', boys: 1, girls: 1 },
  { label: '2 Boys · 2 Girls', boys: 2, girls: 2 },
];

export function AddChildrenModal({
  data,
  parentPersonId,
  initialDraft,
  onDraftChange,
  onClearDraft,
  onSave,
  onClose,
}: AddChildrenModalProps) {
  const unions = getUnionsForPerson(data, parentPersonId);
  const [selectedUnionId, setSelectedUnionId] = useState<string | null>(
    (initialDraft?.selectedUnionId as string | null) ?? unions[0]?.id ?? null
  );
  const suggestedSurname =
    guessLastName(data, selectedUnionId) ||
    (() => {
      const words = (data.people[parentPersonId]?.name || '').trim().split(/\s+/);
      return words.length >= 2 ? words[words.length - 1] : '';
    })();

  const [drafts, setDrafts] = useState<ChildDraft[]>(
    Array.isArray(initialDraft?.drafts)
      ? (initialDraft.drafts as ChildDraft[])
      : [{ gender: 'male', firstName: '', lastName: suggestedSurname, nickname: '', title: 'Master' }]
  );
  const [dirty, setDirty] = useState(Boolean(initialDraft));

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setDirty(true);
    onDraftChange?.({ selectedUnionId, drafts });
  }, [selectedUnionId, drafts]);

  const boys = drafts.filter((d) => d.gender === 'male').length;
  const girls = drafts.filter((d) => d.gender === 'female').length;
  const hasBlankName = drafts.some((d) => !d.firstName.trim());

  const applyCounts = (nextBoys: number, nextGirls: number) => {
    const safeB = Math.max(0, Math.min(8, nextBoys));
    const safeG = Math.max(0, Math.min(8, nextGirls));
    const curBoys = drafts.filter((d) => d.gender === 'male');
    const curGirls = drafts.filter((d) => d.gender === 'female');
    const list: ChildDraft[] = [];
    for (let i = 0; i < safeB; i++) {
      list.push(
        curBoys[i] || {
          gender: 'male',
          firstName: '',
          lastName: suggestedSurname,
          nickname: '',
          title: 'Master',
        }
      );
    }
    for (let i = 0; i < safeG; i++) {
      list.push(
        curGirls[i] || {
          gender: 'female',
          firstName: '',
          lastName: suggestedSurname,
          nickname: '',
          title: 'Miss',
        }
      );
    }
    setDrafts(list);
  };

  const duplicateRow = (idx: number) => {
    if (drafts.length >= 12) return;
    const src = drafts[idx];
    const copy: ChildDraft = {
      gender: src.gender,
      firstName: '',
      lastName: src.lastName,
      nickname: '',
      title: src.title,
    };
    setDrafts((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const handleUnionChange = (uid: string) => {
    setSelectedUnionId(uid);
    const nextSur = guessLastName(data, uid);
    setDrafts((prev) => prev.map((d) => ({ ...d, lastName: d.firstName ? d.lastName : nextSur })));
  };

  const updateDraft = (index: number, patch: Partial<ChildDraft>) => {
    setDrafts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (drafts.length === 0) return;
    let bCounter = 0;
    let gCounter = 0;
    const finalized = drafts.map((d) => ({
      ...d,
      firstName:
        sanitizeText(d.firstName, 50) ||
        (d.gender === 'male' ? `Son ${++bCounter}` : `Daughter ${++gCounter}`),
      lastName: sanitizeText(d.lastName, 40),
      nickname: sanitizeText(d.nickname, 30),
    }));
    onClearDraft?.();
    onSave(selectedUnionId, finalized);
  };

  return (
    <ModalFrame
      title={`Add Children for ${data.people[parentPersonId]?.name || 'Member'}`}
      onClose={onClose}
      dirty={dirty}
      onDiscardDraft={onClearDraft}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {unions.length > 1 && (
          <div>
            <label className="block text-xs font-medium text-[#66635E] mb-1">Which marriage?</label>
            <select
              value={selectedUnionId || ''}
              onChange={(e) => handleUnionChange(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
            >
              {unions.map((u) => {
                const spId = getSpouseId(u, parentPersonId);
                const spName =
                  spId && data.people[spId] ? formatFullName(data.people[spId]) : 'Single parent';
                return (
                  <option key={u.id} value={u.id}>
                    {u.order === 1 ? '1st' : '2nd'} Marriage — with {spName}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-[#66635E] mb-2">Quick Mix</p>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => {
              const active = boys === p.boys && girls === p.girls;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyCounts(p.boys, p.girls)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0] hover:bg-[#E5E5E0]/70'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#F7F7F5] flex items-center justify-between">
            <span className="text-sm font-medium text-[#1C1917]">Boys</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyCounts(boys - 1, girls)}
                aria-label="Fewer boys"
                className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E0] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-semibold tabular-nums">{boys}</span>
              <button
                type="button"
                onClick={() => applyCounts(boys + 1, girls)}
                aria-label="More boys"
                className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E0] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F7F7F5] flex items-center justify-between">
            <span className="text-sm font-medium text-[#1C1917]">Girls</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyCounts(boys, girls - 1)}
                aria-label="Fewer girls"
                className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E0] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-semibold tabular-nums">{girls}</span>
              <button
                type="button"
                onClick={() => applyCounts(boys, girls + 1)}
                aria-label="More girls"
                className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E0] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {drafts.length > 0 && (
          <div className="space-y-2 pt-1">
            {drafts.map((d, idx) => (
              <div
                key={`${d.gender}_${idx}`}
                className="grid grid-cols-12 gap-1.5 items-center p-2 rounded-xl border border-[#E5E5E0] bg-[#F7F7F5]"
              >
                <span className="col-span-2 text-xs font-semibold text-[#14532D] pl-1">
                  {d.gender === 'male' ? 'Boy' : 'Girl'}
                </span>
                <input
                  type="text"
                  value={d.firstName}
                  onChange={(e) => updateDraft(idx, { firstName: e.target.value })}
                  placeholder="First name"
                  maxLength={50}
                  className="col-span-4 min-h-[38px] px-2 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                />
                <input
                  type="text"
                  value={d.lastName}
                  onChange={(e) => updateDraft(idx, { lastName: e.target.value })}
                  placeholder="Last name"
                  maxLength={40}
                  className="col-span-3 min-h-[38px] px-2 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                />
                <input
                  type="text"
                  value={d.nickname}
                  onChange={(e) => updateDraft(idx, { nickname: e.target.value })}
                  placeholder="Nick"
                  maxLength={30}
                  className="col-span-2 min-h-[38px] px-2 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => duplicateRow(idx)}
                  title="Copy this row"
                  aria-label="Copy child row"
                  className="col-span-1 min-h-[38px] rounded-lg bg-white border border-[#E5E5E0] hover:border-[#14532D] text-[#44403C] flex items-center justify-center cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {hasBlankName && (
              <p className="text-[11px] text-[#66635E]">
                Blank first names save as &ldquo;Son 1&rdquo; / &ldquo;Daughter 1&rdquo; so you can fill them in later.
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E0]">
          <button
            type="button"
            onClick={() => {
              onClearDraft?.();
              onClose();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5E5E0] text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={drafts.length === 0}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            Add {drafts.length} {drafts.length === 1 ? 'Child' : 'Children'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- 5. On-Screen Print & PDF Preview Modal (Fixes iframe blank print silence!) ---------- */
interface PrintPreviewModalProps {
  data: FamilyTreeData;
  generations: Record<string, number>;
  selection: SelectionContext;
  initialScope: 'full' | 'direct';
  /** Kept optional for backwards compatibility; preview now focuses cleanly on Download PDF only */
  onSaveImage?: () => void;
  /** Editable footer details shown right before generating the A4 PDF */
  preparedFor?: string;
  onChangePreparedFor?: (text: string) => void;
  /** When passed from a view-only shared link, the PDF always uses this download password */
  fixedPdfPassword?: string | null;
  onClose: () => void;
}

/**
 * Download PDF preview: always A4 landscape with real rendered PDF pages.
 * Controls stack cleanly top-to-bottom on mobile.
 */
function ProtectedPdfPageCanvas({
  dataUrl,
  width,
  height,
  pageNumber,
  totalPages,
}: {
  dataUrl: string;
  width: number;
  height: number;
  pageNumber: number;
  totalPages: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
    };
    img.src = dataUrl;
    return () => {
      cancelled = true;
    };
  }, [dataUrl, width, height]);

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg bg-white shadow-sm border border-[#E5E3DD] select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{ WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      <canvas
        ref={canvasRef}
        aria-label={`Low-resolution preview of page ${pageNumber} of ${totalPages}`}
        data-pin-nopin="true"
        className="w-full h-auto block pointer-events-none"
        style={{ filter: 'blur(0.55px)' }}
      />
      {/* Transparent interaction shield prevents right-click/long-press/Pinterest Save overlays */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-end justify-end p-2"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      >
        <span className="px-2 py-0.5 rounded-full bg-white/85 border border-[#E5E3DD] text-[10px] font-medium text-[#57534F] shadow-2xs pointer-events-none">
          Low-res preview · Page {pageNumber}/{totalPages}
        </span>
      </div>
    </div>
  );
}

export function PrintPreviewModal({
  data,
  generations,
  selection,
  initialScope,
  preparedFor = '',
  onChangePreparedFor,
  fixedPdfPassword = null,
  onClose,
}: PrintPreviewModalProps) {
  const [scope, setScope] = useState<'full' | 'direct'>(
    initialScope === 'direct' && selection.selectedId ? 'direct' : 'full'
  );
  const [pdfPassword, setPdfPassword] = useState(() =>
    fixedPdfPassword === null ? loadLastPdfPassword() : ''
  );
  const [pwVariant, setPwVariant] = useState(0);
  const [copiedPw, setCopiedPw] = useState(false);
  const [previewPages, setPreviewPages] = useState<Array<{ dataUrl: string; width: number; height: number }>>([]);
  const [busy, setBusy] = useState(true);
  const [savingPdf, setSavingPdf] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [built, setBuilt] = useState<{ blob: Blob; filename: string; pageCount: number } | null>(null);

  const activePassword = fixedPdfPassword !== null ? fixedPdfPassword : pdfPassword.trim();
  const lineName =
    scope === 'direct' && selection.selectedId ? data.people[selection.selectedId]?.name || null : null;

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    setMessage(null);
    setBuilt(null);
    setPreviewPages([]);
    (async () => {
      try {
        const { doc, filename, pageCount } = await buildFamilyTreePdf(data, generations, selection, scope, 'a4');
        const blob = doc.output('blob') as Blob;
        if (cancelled) return;
        setBuilt({ blob, filename, pageCount });
        const pdfjs = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        const pages: Array<{ dataUrl: string; width: number; height: number }> = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          // Intentionally low-resolution preview only — full crisp PDF is served ONLY on Download PDF!
          const viewport = page.getViewport({ scale: 0.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport }).promise;
          pages.push({
            dataUrl: canvas.toDataURL('image/jpeg', 0.42),
            width: canvas.width,
            height: canvas.height,
          });
          if (cancelled) return;
        }
        if (!cancelled) setPreviewPages(pages);
      } catch {
        if (!cancelled) setMessage('Could not show the preview right now. Download still works.');
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data, generations, selection, scope, preparedFor]);

  const passwordReady = fixedPdfPassword !== null ? true : pdfPassword.trim().length >= 4;

  const handleDownload = async () => {
    if (!built && busy) return;
    if (!passwordReady) {
      setMessage('Set a password (at least 4 characters) or tap Generate before downloading.');
      return;
    }
    setSavingPdf(true);
    try {
      const target = activePassword || !built
        ? await (async () => {
            const { doc, filename, pageCount } = await buildFamilyTreePdf(
              data,
              generations,
              selection,
              scope,
              'a4',
              activePassword || null
            );
            return { blob: doc.output('blob') as Blob, filename, pageCount };
          })()
        : built;
      const url = URL.createObjectURL(target.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = target.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (fixedPdfPassword === null && activePassword) {
        saveLastPdfPassword(activePassword);
      }
      setMessage(
        activePassword
          ? `Saved ${target.filename} (${target.pageCount} ${target.pageCount === 1 ? 'page' : 'pages'}). Password remembered on this device: ${activePassword}`
          : `Saved ${target.filename} (${target.pageCount} ${target.pageCount === 1 ? 'page' : 'pages'}).`
      );
    } catch {
      setMessage('Could not create the PDF right now. Please try again.');
    } finally {
      setSavingPdf(false);
    }
  };

  const handleGeneratePw = () => {
    const hintPerson =
      (selection.selectedId && data.people[selection.selectedId]) ||
      Object.values(data.people)[0] ||
      null;
    const hintName = hintPerson?.name || data.treeTitle || 'Family';
    const nextCode = generatePdfPassword(hintName, hintPerson?.birthDate, pwVariant);
    setPdfPassword(nextCode);
    saveLastPdfPassword(nextCode);
    setPwVariant((v) => v + 1);
    setCopiedPw(false);
  };

  const handleCopyPw = async () => {
    if (!pdfPassword.trim()) return;
    try {
      await navigator.clipboard.writeText(pdfPassword.trim());
      setCopiedPw(true);
      window.setTimeout(() => setCopiedPw(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const modalTitle =
    scope === 'direct' && lineName ? `${lineName}'s line` : data.treeTitle || 'Family Tree';

  const chip = (active: boolean) =>
    `min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
      active ? 'bg-[#1C1917] text-white border-[#1C1917]' : 'bg-[#F7F7F5] text-[#1C1917] border-[#E5E5E0]'
    }`;

  return (
    <ModalFrame title={modalTitle} maxWidthClass="max-w-4xl" onClose={onClose}>
      <div className="space-y-3">
        {/* Step 1: Scope selector */}
        <div className="grid grid-cols-2 md:flex md:items-center gap-2 pb-2.5 border-b border-[#EFECE6]">
          <button type="button" onClick={() => setScope('full')} className={chip(scope === 'full')}>
            Full Tree
          </button>
          {selection.selectedId && (
            <button type="button" onClick={() => setScope('direct')} className={chip(scope === 'direct')}>
              Only This Line
            </button>
          )}
        </div>

        {/* Step 2: Compact required PDF password bar */}
        {fixedPdfPassword === null ? (
          <div className="rounded-2xl bg-[#FFFDF5] border border-[#E5C97B] p-3 space-y-2 shadow-2xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1C1917]">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#92400E]" />
                PDF password <span className="text-[#991B1B]">*</span>
              </span>
              <span className="text-[10.5px] font-medium text-[#92400E]">Watermarked</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                name="ap-doc-code"
                enterKeyHint="done"
                value={pdfPassword}
                onChange={(e) => {
                  setPdfPassword(e.target.value);
                  setCopiedPw(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="4+ characters"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-bwignore="true"
                data-form-type="other"
                aria-label="Document lock code (at least 4 characters)"
                className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D4C79D] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
              />
              <button
                type="button"
                onClick={handleGeneratePw}
                className="shrink-0 min-h-[42px] px-3.5 rounded-xl border border-[#D4C79D] bg-white hover:bg-[#FAF5E6] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                Generate
              </button>
              {pdfPassword.trim() && (
                <button
                  type="button"
                  onClick={() => void handleCopyPw()}
                  aria-label={copiedPw ? 'Copied password' : 'Copy password'}
                  title={copiedPw ? 'Copied' : 'Copy password'}
                  className="shrink-0 min-w-[42px] min-h-[42px] px-2.5 md:px-3.5 rounded-xl border border-[#CBE0D1] bg-[#F2F8F4] text-xs font-semibold text-[#14532D] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedPw ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{copiedPw ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-[11.5px] text-[#14532D] bg-[#F2F8F4] border border-[#CBE0D1] rounded-xl px-3.5 py-2">
            Password-locked &amp; watermarked A4 PDF.
          </p>
        )}

        {/* Step 3: Download PDF */}
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={!built || savingPdf || !passwordReady}
          className="btn-disabled-clean w-full min-h-[46px] px-6 rounded-xl bg-[#14532D] text-white hover:bg-[#166534] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {savingPdf ? 'Preparing PDF…' : 'Download PDF'}
        </button>

        {message && (
          <p className="text-xs text-[#14532D] bg-[#F2F8F4] border border-[#CBE0D1] rounded-xl px-3.5 py-2">{message}</p>
        )}

        <div className="flex items-center justify-between text-[11px] text-[#66635E] px-0.5">
          <span>
            {built
              ? `${built.pageCount} ${built.pageCount === 1 ? 'page' : 'pages'} · A4 PDF`
              : 'Preparing preview…'}
          </span>
          {built && <span className="truncate max-w-[55%] text-[#8A867F]">{built.filename}</span>}
        </div>

        <div
          className="max-h-[60vh] overflow-y-auto rounded-xl bg-[#F4F3EF] p-3 space-y-3 select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          {busy && previewPages.length === 0 && (
            <p className="py-12 text-center text-xs text-[#66635E]">Preparing preview…</p>
          )}
          {previewPages.map((pg, i) => (
            <ProtectedPdfPageCanvas
              key={i}
              dataUrl={pg.dataUrl}
              width={pg.width}
              height={pg.height}
              pageNumber={i + 1}
              totalPages={previewPages.length}
            />
          ))}
        </div>
      </div>
    </ModalFrame>
  );
}

interface SuggestionsModalProps {
  suggestions: Suggestion[];
  peopleOptions?: Array<{ id: string; name: string }>;
  onAddNote?: (personId: string, personName: string, message: string) => void;
  onShareLink?: () => void;
  onApprove: (id: string) => void;
  onDismiss: (id: string) => void;
  onClose: () => void;
}

export function SuggestionsModal({
  suggestions,
  peopleOptions = [],
  onAddNote,
  onShareLink,
  onApprove,
  onDismiss,
  onClose,
}: SuggestionsModalProps) {
  const openItems = suggestions.filter((s) => s.status === 'open');
  const [showAdd, setShowAdd] = useState(false);
  const [personId, setPersonId] = useState(peopleOptions[0]?.id || '');
  const [noteText, setNoteText] = useState('');

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(noteText, 300);
    if (!clean || !onAddNote) return;
    const chosen = peopleOptions.find((p) => p.id === personId) || peopleOptions[0];
    if (!chosen) return;
    onAddNote(chosen.id, chosen.name, clean);
    setNoteText('');
    setShowAdd(false);
  };

  return (
    <ModalFrame title="Family Notes & Suggestions" onClose={onClose}>
      <div className="space-y-4">
        {openItems.length === 0 && !showAdd && (
          <div className="py-5 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#14532D] flex items-center justify-center mx-auto">
              <Plus className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[#1C1917] text-sm">No family notes yet</p>
              <p className="text-xs text-[#66635E] max-w-xs mx-auto leading-relaxed">
                Add a memory or reminder for someone, or share a link so relatives can send corrections.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 pt-1">
              {onAddNote && peopleOptions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add a note
                </button>
              )}
              {onShareLink && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onShareLink();
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-semibold text-[#1C1917] cursor-pointer"
                >
                  Share link for feedback
                </button>
              )}
            </div>
          </div>
        )}

        {openItems.length > 0 && !showAdd && onAddNote && peopleOptions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="w-full min-h-[40px] px-4 rounded-xl border border-dashed border-[#CBE0D1] bg-[#F4F8F5] hover:bg-[#EAF3EE] text-xs font-semibold text-[#14532D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add a note
          </button>
        )}

        {showAdd && onAddNote && peopleOptions.length > 0 && (
          <form onSubmit={handleAddSubmit} className="rounded-2xl bg-[#F7F7F5] border border-[#E5E5E0] p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">About who?</label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E5E5E0] bg-white text-sm"
              >
                {peopleOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">Note or reminder</label>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                maxLength={300}
                rows={3}
                autoFocus
                placeholder="e.g. Check birth year or add favorite memory"
                className="w-full px-3 py-2 rounded-xl border border-[#E5E5E0] bg-white text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setNoteText('');
                }}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#E5E5E0] bg-white text-xs font-medium text-[#57544F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={noteText.trim().length < 2}
                className="btn-disabled-clean min-h-[38px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
              >
                Save note
              </button>
            </div>
          </form>
        )}

        {openItems.length > 0 && (
          <div className="space-y-3">
            {openItems.map((s) => (
              <div key={s.id} className="p-3.5 rounded-xl border border-[#E5E5E0] bg-[#F7F7F5] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1C1917]">{s.personName}</span>
                  <span className="text-[#66635E]">by {s.author}</span>
                </div>
                <p className="text-sm text-[#1C1917] leading-relaxed">{s.message}</p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onApprove(s.id)}
                    className="min-h-[38px] px-3 py-1 rounded-xl bg-[#14532D] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Add to Note
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismiss(s.id)}
                    className="min-h-[38px] px-3 py-1 rounded-xl border border-[#E5E5E0] bg-white text-xs text-[#66635E] cursor-pointer"
                  >
                    Skip
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

/* ---------- 7. Backup Modal (Option A clarity: Restore Saved Copy) ---------- */
interface BackupModalProps {
  isEditMode: boolean;
  hasSelection: boolean;
  onExport: () => void;
  onImport: (file: File) => void;
  onMakeCopy: () => void;
  onResetSample: () => void;
  onPrint: (scope: 'full' | 'direct') => void;
  onClose: () => void;
}

export function BackupModal({
  isEditMode,
  hasSelection,
  onExport,
  onImport,
  onMakeCopy,
  onResetSample,
  onPrint,
  onClose,
}: BackupModalProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ModalFrame title="Save & Restore Your Tree" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#1C1917]">Save Your Copy</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExport}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Your Tree
            </button>
            <button
              type="button"
              onClick={() => {
                onMakeCopy();
                onClose();
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Save My Own Copy
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPrint(hasSelection ? 'direct' : 'full');
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#14532D] text-white text-xs font-medium cursor-pointer"
            >
              Open Print Preview
            </button>
          </div>
        </div>

        {isEditMode && (
          <div className="pt-3 border-t border-[#E5E5E0] space-y-2">
            <h3 className="text-sm font-semibold text-[#1C1917]">Restore Saved Copy</h3>
            <p className="text-xs text-[#66635E]">
              Only for a backup file downloaded from this app.
            </p>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImport(f);
                if (importRef.current) importRef.current.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore Saved Copy
            </button>
          </div>
        )}

        {isEditMode && (
          <div className="pt-3 border-t border-[#E5E5E0]">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[42px] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Start Over with Example
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#991B1B]">Replace your tree with the example family?</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSample();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1 rounded-xl bg-[#991B1B] text-white text-xs font-medium cursor-pointer"
                  >
                    Yes, Start Over
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] px-3 py-1 rounded-xl bg-white border border-[#E5E5E0] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

/* ---------- 8. Send Feedback Modal ---------- */
export function FeedbackModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame title="Send Feedback" onClose={onClose}>
      <FeedbackSection compact />
    </ModalFrame>
  );
}
