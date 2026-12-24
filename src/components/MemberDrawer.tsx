import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  MapPin,
  MessageSquarePlus,
  Pencil,
  Pin,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FamilyTreeData, MARITAL_LABELS, RoleMode } from '../types/family';
import {
  SelectionContext,
  formatFullName,
  getChildrenIdsForPerson,
  getLifespanText,
  getParentIds,
  getShortBirthOrderText,
  getSiblingsIds,
  getSpouseId,
  getUnionsForPerson,
  isUnknownName,
} from '../utils/lineage';
import { getShortRelationLabel } from '../utils/relationships';
import {
  STORAGE_KEYS,
  checkCooldown,
  compressImageFile,
  copyToClipboard,
  markCooldown,
  sanitizeText,
} from '../utils/storage';
import { getDefaultCoverForPerson, getSampleGalleryForPerson, isExampleFamilyPerson } from '../assets/sampleImages';
import { AppLang, t } from '../utils/i18n';
import { AvatarCircle } from './AvatarCircle';

interface MemberDrawerProps {
  data: FamilyTreeData;
  personId: string | null;
  roleMode: RoleMode;
  selection: SelectionContext;
  showDemoBanner?: boolean;
  pinnedMeId?: string | null;
  lang?: AppLang;
  mobileSheetMode?: 'peek' | 'full';
  onChangeMobileSheetMode?: (mode: 'peek' | 'full') => void;
  onShowFamilyTree?: (personId: string) => void;
  onTogglePinMe?: (personId: string) => void;
  onClose: () => void;
  onJumpToPerson: (personId: string) => void;
  onDownloadPersonTree: (personId: string) => void;
  onQuickUpdatePhoto: (personId: string, dataUrl: string) => void;
  onQuickUpdateCover: (personId: string, dataUrl: string) => void;
  onQuickRename: (personId: string, nextName: string) => void;
  onOpenEdit: (personId: string) => void;
  onOpenAddParents: (personId: string) => void;
  onOpenAddSpouse: (personId: string) => void;
  onOpenAddChildren: (personId: string) => void;
  onDuplicateSibling: (personId: string) => void;
  onDeletePerson: (personId: string) => void;
  onAddAlbumPhoto: (personId: string, dataUrl: string, caption: string, year: string) => void;
  onRemoveAlbumPhoto: (personId: string, photoId: string) => void;
  onSubmitSuggestion: (personId: string, author: string, message: string) => void;
}

export function MemberDrawer({
  data,
  personId,
  roleMode,
  selection,
  showDemoBanner = false,
  pinnedMeId = null,
  lang = 'en',
  mobileSheetMode = 'full',
  onChangeMobileSheetMode,
  onShowFamilyTree,
  onTogglePinMe,
  onClose,
  onJumpToPerson,
  onDownloadPersonTree,
  onQuickUpdatePhoto,
  onQuickUpdateCover,
  onQuickRename,
  onOpenEdit,
  onOpenAddParents,
  onOpenAddSpouse,
  onOpenAddChildren,
  onDuplicateSibling,
  onDeletePerson,
  onAddAlbumPhoto,
  onRemoveAlbumPhoto,
  onSubmitSuggestion,
}: MemberDrawerProps) {
  const [copiedName, setCopiedName] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [showSuggestForm, setShowSuggestForm] = useState(false);
  const [sAuthor, setSAuthor] = useState('');
  const [sMessage, setSMessage] = useState('');
  const [sHoneypot, setSHoneypot] = useState('');
  const [sFeedback, setSFeedback] = useState<string | null>(null);
  const [showAddPhotoBox, setShowAddPhotoBox] = useState(false);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoYear, setPhotoYear] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const albumInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const touchStartYRef = useRef<number | null>(null);
  const fullScrollRef = useRef<HTMLDivElement>(null);
  const [sheetDragY, setSheetDragY] = useState(0);

  useEffect(() => {
    setEditingName(false);
    setConfirmDelete(false);
    setAvatarError(null);
    setPhotoError(null);
    setSFeedback(null);
    setShowSuggestForm(false);
    setShowAddPhotoBox(false);
    setLightboxIndex(null);
  }, [personId]);

  const person = personId ? data.people[personId] : null;
  // Sample scenery photos only for the built-in example family; real families start with an empty album
  const usingSampleGallery = Boolean(person && person.album.length === 0 && isExampleFamilyPerson(person.id));
  const galleryItems = person
    ? person.album.length > 0
      ? person.album
      : usingSampleGallery
        ? getSampleGalleryForPerson(person.id)
        : []
    : [];

  // Layered Escape + Arrow navigation inside full-screen Photo Lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight' && galleryItems.length > 1) {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % galleryItems.length));
      } else if (e.key === 'ArrowLeft' && galleryItems.length > 1) {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + galleryItems.length) % galleryItems.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [lightboxIndex, galleryItems.length]);

  if (!personId || !person) return null;

  const fullName = formatFullName(person);
  const unknownName = isUnknownName(person.name);
  const isPinnedMe = Boolean(pinnedMeId && pinnedMeId === personId);
  const relationToMe = pinnedMeId ? getShortRelationLabel(data, pinnedMeId, personId) : null;
  const isExampleMember = isExampleFamilyPerson(person.id);
  const coverSrc = person.coverUrl || (isExampleMember ? getDefaultCoverForPerson(person.id) : null);
  const lifespanText = getLifespanText(person);
  const shortOrder = getShortBirthOrderText(data, personId);
  const parentIds = getParentIds(data, personId);
  const siblingIds = getSiblingsIds(data, personId);
  const unions = getUnionsForPerson(data, personId);
  const childIds = getChildrenIdsForPerson(data, personId);
  const canAddSecondSpouse = unions.length < 2;
  const canAddParents = parentIds.length === 0;

  const firstSpouseName = (() => {
    for (const u of unions) {
      const spId = getSpouseId(u, personId);
      if (spId && data.people[spId]) return data.people[spId].name;
    }
    return null;
  })();

  const handleCopyName = async () => {
    const ok = await copyToClipboard(fullName);
    if (ok) {
      setCopiedName(true);
      window.setTimeout(() => setCopiedName(false), 1800);
    }
  };

  const handleQuickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 220, 0.8);
      onQuickUpdatePhoto(personId, compressed);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not update photo.');
    } finally {
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleQuickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      onQuickUpdateCover(personId, compressed);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not update cover photo.');
    } finally {
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const commitInlineName = () => {
    const clean = sanitizeText(nameDraft, 80);
    setEditingName(false);
    if (clean && clean !== person.name) {
      onQuickRename(personId, clean);
    }
  };

  const handleAlbumUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 560, 0.76);
      onAddAlbumPhoto(
        personId,
        dataUrl,
        sanitizeText(photoCaption, 80) || 'Family photo',
        sanitizeText(photoYear, 12)
      );
      setPhotoCaption('');
      setPhotoYear('');
      setShowAddPhotoBox(false);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not add photo.');
    } finally {
      if (albumInputRef.current) albumInputRef.current.value = '';
    }
  };

  const handleSuggestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSFeedback(null);
    if (sHoneypot) return;
    const wait = checkCooldown(STORAGE_KEYS.LAST_SUGGESTION_TS, 15000);
    if (wait > 0) {
      setSFeedback(`Please wait ${wait}s before sending another note.`);
      return;
    }
    const cleanMsg = sanitizeText(sMessage, 320);
    if (cleanMsg.length < 3) {
      setSFeedback('Please write a short comment or correction.');
      return;
    }
    const cleanAuthor = sanitizeText(sAuthor, 60) || 'Family Member';
    onSubmitSuggestion(personId, cleanAuthor, cleanMsg);
    markCooldown(STORAGE_KEYS.LAST_SUGGESTION_TS);
    setSMessage('');
    setSAuthor('');
    setShowSuggestForm(false);
    setSFeedback('Note sent — review it inside Edit Mode.');
  };

  // Slightly larger calm muted dots (9px) + soft dusty-red for Late
  const renderDot = (isLate: boolean, roleColor: string) => (
    <span
      className="inline-block w-[9px] h-[9px] rounded-full shrink-0"
      style={{ backgroundColor: isLate ? '#B95A5A' : roleColor }}
      aria-hidden="true"
    />
  );

  const activeLightboxItem = lightboxIndex !== null ? galleryItems[lightboxIndex] : null;
  const isMobilePeek = mobileSheetMode === 'peek';

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartYRef.current = e.touches[0].clientY;
    setSheetDragY(0);
  };

  const handleSheetTouchMove = (e: React.TouchEvent, requireScrollTop = false) => {
    const startY = touchStartYRef.current;
    if (startY === null || e.touches.length !== 1) return;
    if (requireScrollTop && fullScrollRef.current && fullScrollRef.current.scrollTop > 2) {
      touchStartYRef.current = null;
      setSheetDragY(0);
      return;
    }
    const dy = e.touches[0].clientY - startY;
    if (dy > 0) {
      setSheetDragY(Math.min(dy * 0.72, 160));
    }
  };

  const handleSheetTouchEnd = (e: React.TouchEvent) => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    setSheetDragY(0);
    if (startY === null || e.changedTouches.length !== 1) return;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dy) < 38) return;
    if (dy < 0 && isMobilePeek) {
      onChangeMobileSheetMode?.('full');
    } else if (dy > 0) {
      if (!isMobilePeek && onChangeMobileSheetMode) {
        onChangeMobileSheetMode('peek');
      } else {
        onClose();
      }
    }
  };

  return (
    <>
      {/* Subtle tap-outside backdrop on phones */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`md:hidden fixed inset-0 z-40 transition-opacity duration-200 ${
          isMobilePeek ? 'bg-black/15' : 'bg-black/35'
        }`}
      />

      <aside
        aria-label="Selected family member profile"
        style={sheetDragY > 0 ? { transform: `translateY(${sheetDragY}px)`, transition: 'none' } : undefined}
        className={`sheet-slide-up fixed z-50 flex flex-col overflow-hidden smooth-500 no-print bg-white inset-x-0 bottom-0 rounded-t-3xl rounded-b-none shadow-2xl border-t border-[#E5E5E0] md:border md:floating-pill md:z-40 md:left-auto md:bottom-4 md:right-4 md:w-[388px] md:max-h-none md:rounded-2xl ${
          isMobilePeek ? 'max-h-[60vh]' : 'max-h-[92vh]'
        } ${showDemoBanner ? 'md:top-[90px]' : 'md:top-[72px]'}`}
      >
        {/* Single clean mobile drag handle + single close × (swipe up to expand, down to collapse/close) */}
        <div
          onTouchStart={handleSheetTouchStart}
          onTouchMove={(e) => handleSheetTouchMove(e, false)}
          onTouchEnd={handleSheetTouchEnd}
          onTouchCancel={() => {
            touchStartYRef.current = null;
            setSheetDragY(0);
          }}
          className="md:hidden sticky top-0 z-20 bg-white pt-2.5 pb-2 px-4 flex flex-col items-center shrink-0 touch-none"
        >
          <button
            type="button"
            onClick={() => onChangeMobileSheetMode?.(isMobilePeek ? 'full' : 'peek')}
            aria-label={isMobilePeek ? 'Expand profile' : 'Minimize profile'}
            className="w-16 h-4 flex items-center justify-center cursor-pointer"
          >
            <span className="w-10 h-1 rounded-full bg-[#D6D3CB]" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-1.5 right-2.5 w-9 h-9 rounded-full text-[#57544F] hover:bg-[#F5F5F1] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile PEEK mode: compact preview + parents + Show tree + This is me + View profile */}
        {isMobilePeek && (
          <div
            onTouchStart={handleSheetTouchStart}
            onTouchMove={(e) => handleSheetTouchMove(e, false)}
            onTouchEnd={handleSheetTouchEnd}
            onTouchCancel={() => {
              touchStartYRef.current = null;
              setSheetDragY(0);
            }}
            className="md:hidden overflow-y-auto bg-white pb-5"
          >
            {coverSrc && (
              <div className="relative h-14 w-full bg-[#ECECE6] overflow-hidden">
                <img src={coverSrc} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
              </div>
            )}
            <div className={`px-4 relative z-10 space-y-3 ${coverSrc ? 'pt-2.5' : 'pt-1'}`}>
              <div className="flex items-start gap-3">
                <div className={`rounded-full ring-[3px] ring-white shadow-sm bg-white shrink-0 ${coverSrc ? '-mt-9' : ''}`}>
                  <AvatarCircle person={person} size="md" />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="font-display text-[19px] font-semibold text-[#1C1917] leading-snug break-words">
                      {fullName}
                    </h2>
                    {relationToMe && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#14532D] text-white text-[10px] font-semibold shrink-0">
                        <Pin className="w-2.5 h-2.5" />
                        {relationToMe}
                      </span>
                    )}
                  </div>
                  {person.nickname && !unknownName && (
                    <p className="text-[11.5px] text-[#78746E] truncate">“{person.nickname}”</p>
                  )}
                </div>
              </div>

              {parentIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 text-xs text-[#14532D]">
                  <span>{person.gender === 'female' ? 'Daughter of' : 'Son of'}</span>
                  {parentIds.map((pid, idx) => (
                    <span key={pid} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onJumpToPerson(pid)}
                        className="font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        {formatFullName(data.people[pid])}
                      </button>
                      {idx < parentIds.length - 1 && <span>&amp;</span>}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onChangeMobileSheetMode?.('full')}
                  className="min-h-[44px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                >
                  {t(lang, 'viewProfile')}
                </button>
                <button
                  type="button"
                  onClick={() => onShowFamilyTree?.(personId)}
                  className="min-h-[44px] rounded-xl border border-[#E5E5E0] bg-white text-[#1C1917] text-xs font-semibold cursor-pointer"
                >
                  {isPinnedMe ? t(lang, 'showMyTree') : t(lang, 'showFamilyTree')}
                </button>
              </div>

              {onTogglePinMe && (
                <button
                  type="button"
                  onClick={() => onTogglePinMe(personId)}
                  className={`w-full min-h-[40px] rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    isPinnedMe
                      ? 'bg-[#EEF5F0] border-[#14532D]/35 text-[#14532D]'
                      : 'bg-white border-[#E5E5E0] text-[#44403C]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  {isPinnedMe ? t(lang, 'pinnedAsMe') : t(lang, 'thisIsMe')}
                </button>
              )}
            </div>
          </div>
        )}

        <div
          ref={fullScrollRef}
          onTouchStart={(e) => {
            if (fullScrollRef.current && fullScrollRef.current.scrollTop <= 2) {
              handleSheetTouchStart(e);
            }
          }}
          onTouchMove={(e) => handleSheetTouchMove(e, true)}
          onTouchEnd={handleSheetTouchEnd}
          onTouchCancel={() => {
            touchStartYRef.current = null;
            setSheetDragY(0);
          }}
          className={`${isMobilePeek ? 'hidden md:block' : 'block'} flex-1 overflow-y-auto bg-white pb-8 md:pb-0 md:bg-transparent`}
        >
          {/* 1. Profile Cover Photo Banner (calm muted gradient for real families without custom cover) */}
          <div className="relative h-28 md:h-28 w-full bg-gradient-to-br from-[#EFECE5] via-[#F4F2EC] to-[#E8EFEA] overflow-hidden shrink-0">
            {coverSrc && (
              <img
                src={coverSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-black/5 pointer-events-none" />

            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleQuickCover}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              title="Change cover photo"
              aria-label="Change cover photo"
              className="absolute top-2.5 left-3 h-7 px-2.5 rounded-full bg-white/90 hover:bg-white text-[#1C1917] text-[11px] font-medium flex items-center gap-1 shadow-xs backdrop-blur-[4px] cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              Cover
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="hidden md:flex absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#1C1917] items-center justify-center shadow-xs backdrop-blur-[4px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2. Profile Avatar overlapping cover + 3. Name & Important Identity Details */}
          <div className="px-5 pb-5">
            <div className="flex items-end justify-between -mt-9 mb-3 relative z-10">
              <div className="relative shrink-0 rounded-full ring-[3px] ring-white shadow-sm bg-white">
                <AvatarCircle person={person} size="lg" />
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQuickAvatar}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  title="Change profile photo"
                  aria-label="Change profile photo"
                  className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#1C1917] text-white border-2 border-white flex items-center justify-center shadow-sm hover:bg-[#14532D] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {onTogglePinMe && (
                  <button
                    type="button"
                    onClick={() => onTogglePinMe(personId)}
                    title={isPinnedMe ? 'Unpin yourself' : 'Pin as yourself ("This is me")'}
                    className={`min-h-[34px] px-2.5 rounded-full border text-xs font-medium flex items-center gap-1 shadow-2xs cursor-pointer ${
                      isPinnedMe
                        ? 'bg-[#EEF5F0] border-[#14532D]/35 text-[#14532D]'
                        : 'bg-white border-[#E2E1DC] hover:bg-[#F5F5F1] text-[#44403C]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{isPinnedMe ? 'Me' : 'This is me'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenEdit(personId)}
                  className="min-h-[34px] px-3 rounded-full border border-[#E2E1DC] bg-white hover:bg-[#F5F5F1] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#57544F]" />
                  Edit Profile
                </button>
              </div>
            </div>

            {editingName ? (
              <div className="flex items-center gap-1.5 mb-1">
                <input
                  type="text"
                  value={nameDraft}
                  autoFocus
                  maxLength={80}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  className="w-full min-w-0 px-2.5 py-1 rounded-lg border border-[#14532D] text-base font-semibold text-[#1C1917] bg-white"
                />
                <button
                  type="button"
                  onClick={commitInlineName}
                  aria-label="Save name"
                  className="w-8 h-8 rounded-lg bg-[#14532D] text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-start gap-1.5">
                <h2 className="font-display text-[22px] font-semibold text-[#1C1917] leading-tight break-words">
                  {person.isLate && !unknownName && (
                    <span
                      className="inline-block w-2 h-2 rounded-full bg-[#B95A5A] mr-1.5 align-middle -mt-0.5"
                      title="Late"
                      aria-hidden="true"
                    />
                  )}
                  <span>{fullName}</span>
                  {person.nickname && !unknownName && (
                    <span className="font-sans text-[13px] font-normal text-[#78746C] ml-1.5 whitespace-nowrap">
                      ({person.nickname})
                    </span>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(person.name);
                    setEditingName(true);
                  }}
                  title="Edit name"
                  aria-label="Edit name"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#78746E] hover:bg-[#F4F0E8] hover:text-[#14532D] shrink-0 mt-0.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Scannable quiet icon meta chips (replaces stacked grey lines!) */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {relationToMe && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#14532D] text-white text-[11px] font-semibold">
                  <Pin className="w-3 h-3" />
                  {relationToMe}
                </span>
              )}
              {shortOrder && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#EEF5F0] border border-[#14532D]/18 text-[11px] font-semibold text-[#14532D]">
                  {shortOrder}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F5F1] border border-[#E5E4DE] text-[11px] font-medium text-[#4B4944]">
                <Heart className="w-3 h-3 text-[#78746C]" />
                {MARITAL_LABELS[person.maritalStatus]}
              </span>
              {person.hometown && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F5F1] border border-[#E5E4DE] text-[11px] font-medium text-[#4B4944]">
                  <MapPin className="w-3 h-3 text-[#78746C]" />
                  {person.hometown}
                </span>
              )}
              {lifespanText && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F5F1] border border-[#E5E4DE] text-[11px] font-medium text-[#4B4944] tabular-nums">
                  <Calendar className="w-3 h-3 text-[#78746C]" />
                  {lifespanText}
                </span>
              )}
            </div>
            {avatarError && <p className="text-[11px] text-[#991B1B] mt-1.5">{avatarError}</p>}

            {/* #2 Most Important Action: Direct 1-tap PDF download for this person */}
            <button
              type="button"
              onClick={() => onDownloadPersonTree(personId)}
              className="mt-4 w-full h-11 px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span className="truncate">Download {person.name}&rsquo;s family PDF</span>
            </button>

            {/* 4. About / Family Note right under identity */}
            {person.notes && (
              <div className="mt-4 p-3 rounded-xl bg-[#F7F7F4] border border-[#ECEBE6]">
                <p className="text-[13px] text-[#292524] leading-relaxed whitespace-pre-line select-text">
                  {person.notes}
                </p>
              </div>
            )}

            {/* 5. Profile Photo Gallery Strip — hide empty box when there are no photos yet */}
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#57544F]">
                  Photos{usingSampleGallery ? ' (Sample scenery)' : ''}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddPhotoBox((v) => !v)}
                  className="text-[11px] font-medium text-[#14532D] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Add photo
                </button>
              </div>

              {galleryItems.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {galleryItems.map((item, idx) => (
                    <figure
                      key={item.id}
                      className="group relative rounded-xl overflow-hidden border border-[#E5E5E0] bg-[#F5F5F1] aspect-[4/3]"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        className="block w-full h-full cursor-pointer"
                        aria-label={`View photo: ${item.caption}`}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.caption}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover hover:scale-105 smooth-500"
                        />
                      </button>
                      {!usingSampleGallery && roleMode === 'master' && (
                        <button
                          type="button"
                          onClick={() => onRemoveAlbumPhoto(personId, item.id)}
                          aria-label={`Remove ${item.caption}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 smooth-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </figure>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAddPhotoBox(true)}
                    className="aspect-[4/3] rounded-xl border border-dashed border-[#CFCFC8] hover:border-[#14532D]/50 hover:bg-[#F3F8F5] text-[#66635E] hover:text-[#14532D] flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span className="text-[10px] font-medium">Add</span>
                  </button>
                </div>
              )}

              {showAddPhotoBox && (
                <div className="p-3 rounded-xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Short label"
                      maxLength={80}
                      className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E5E0] bg-white"
                    />
                    <input
                      type="text"
                      value={photoYear}
                      onChange={(e) => setPhotoYear(e.target.value)}
                      placeholder="Year"
                      maxLength={12}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E5E0] bg-white tabular-nums"
                    />
                  </div>
                  <input
                    ref={albumInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAlbumUpload}
                    className="hidden"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => albumInputRef.current?.click()}
                      className="flex-1 min-h-[36px] rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                    >
                      Choose Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddPhotoBox(false)}
                      className="min-h-[36px] px-3 rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#66635E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  {photoError && <p className="text-xs text-[#991B1B]">{photoError}</p>}
                </div>
              )}
            </div>

            {/* 6. Email-Thread Family Links (Grandparents -> Parents -> You & Spouse / Siblings -> Children) */}
            <div className="mt-5 pt-4 border-t border-[#EAE9E4] space-y-2.5">
              <h3 className="text-xs font-semibold text-[#57544F]">Family Line</h3>

              {/* Grandparents row when available (3 generations visible at once!) */}
              {(() => {
                const grandparentIds = Array.from(
                  new Set(parentIds.flatMap((pid) => getParentIds(data, pid)))
                ).filter((gid) => Boolean(data.people[gid]));
                if (grandparentIds.length === 0) return null;
                return (
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F5F4F0] border border-[#E5E3DC] text-[10px] font-medium text-[#666059]">
                      Grandparents
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {grandparentIds.map((id) => {
                        const rel = data.people[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onJumpToPerson(id)}
                            className="min-h-[32px] px-2.5 py-1 rounded-full bg-[#FAF9F6] hover:bg-[#ECECE7] border border-[#E5E4DF] text-[11.5px] font-medium text-[#44403C] flex items-center gap-1.5 cursor-pointer"
                          >
                            {renderDot(Boolean(rel?.isLate), '#9CA3AF')}
                            <span>{formatFullName(rel)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Thread node: Parents */}
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F1F2F4] border border-[#E2E4E8] text-[10.5px] font-medium text-[#525866]">
                  Parents
                </span>
                {parentIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {parentIds.map((id) => {
                      const rel = data.people[id];
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onJumpToPerson(id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-full bg-[#F6F6F3] hover:bg-[#ECECE7] border border-[#E5E4DF] text-xs font-medium text-[#292524] flex items-center gap-2 cursor-pointer"
                        >
                          {renderDot(Boolean(rel?.isLate), '#7D8896')}
                          <span>{formatFullName(rel)}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAddParents(personId)}
                    className="block text-[11.5px] text-[#66635E] hover:text-[#14532D] border border-dashed border-[#D4D3CC] rounded-full px-3 py-1 cursor-pointer"
                  >
                    + Add parents above
                  </button>
                )}
              </div>

              {/* Indented Thread Level 2: This Person (highlighted) + Spouse + Siblings */}
              <div className="ml-2.5 pl-4 border-l-[1.5px] border-[#D4D3CC] space-y-2.5 pt-1">
                <div className="relative">
                  <span
                    className="absolute -left-4 top-4 w-3 h-[1.5px] bg-[#D4D3CC]"
                    aria-hidden="true"
                  />
                  {/* Currently viewed person inside calm soft-sage capsule */}
                  <div className="rounded-xl bg-[#EEF5F0] border border-[#14532D]/22 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      {renderDot(person.isLate, '#3F7054')}
                      <span className="text-xs font-semibold text-[#14532D] truncate">
                        {fullName}
                      </span>
                    </span>
                    <span className="text-[10px] font-medium text-[#3F7054] shrink-0">
                      Viewing
                    </span>
                  </div>
                </div>

                {/* Spouse(s) nested beside/under current person */}
                {unions.length > 0 && (
                  <div className="relative space-y-1.5">
                    <span
                      className="absolute -left-4 top-3 w-3 h-[1.5px] bg-[#D4D3CC]"
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F4F2EE] border border-[#E5E1DA] text-[10.5px] font-medium text-[#666059]">
                      {unions.length > 1 ? 'Spouses' : 'Spouse'}
                    </span>
                    <div className="space-y-1.5">
                      {unions.map((u) => {
                        const spId = getSpouseId(u, personId);
                        if (!spId || !data.people[spId]) return null;
                        const sp = data.people[spId];
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => onJumpToPerson(spId)}
                            className="w-full min-h-[36px] text-left px-3 py-1.5 rounded-full bg-[#F6F6F3] hover:bg-[#ECECE7] border border-[#E5E4DF] text-xs font-medium text-[#292524] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {renderDot(sp.isLate, '#8C867D')}
                              <span className="truncate">{formatFullName(sp)}</span>
                            </span>
                            {unions.length > 1 && (
                              <span className="text-[10.5px] text-[#66635E] shrink-0">
                                {u.order === 1 ? '1st' : '2nd'} · {u.status}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Indented Thread Level 3: Children directly under You & Spouse (hidden when 0 children to avoid confusion!) */}
                {childIds.length > 0 && (
                  <div className="ml-2.5 pl-4 border-l-[1.5px] border-[#D4D3CC] space-y-1.5 pt-0.5">
                    <div className="relative">
                      <span
                        className="absolute -left-4 top-2.5 w-3 h-[1.5px] bg-[#D4D3CC]"
                        aria-hidden="true"
                      />
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EEF4F0] border border-[#D8E5DC] text-[10.5px] font-medium text-[#3D6349]">
                        Children
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {childIds.map((id) => {
                        const rel = data.people[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onJumpToPerson(id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-full bg-[#F6F6F3] hover:bg-[#ECECE7] border border-[#E5E4DF] text-xs font-medium text-[#292524] flex items-center gap-2 cursor-pointer"
                          >
                            {renderDot(Boolean(rel?.isLate), '#4F7A5E')}
                            <span>{formatFullName(rel)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Siblings sharing the same Parents line */}
                {siblingIds.length > 0 && (
                  <div className="relative space-y-1.5 pt-1">
                    <span
                      className="absolute -left-4 top-3.5 w-3 h-[1.5px] bg-[#D4D3CC]"
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F2F3F5] border border-[#E3E5E8] text-[10.5px] font-medium text-[#5C6470]">
                      Siblings
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {siblingIds.map((id) => {
                        const rel = data.people[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onJumpToPerson(id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-full bg-[#F6F6F3] hover:bg-[#ECECE7] border border-[#E5E4DF] text-xs font-medium text-[#292524] flex items-center gap-2 cursor-pointer"
                          >
                            {renderDot(Boolean(rel?.isLate), '#8E9AAB')}
                            <span>{formatFullName(rel)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 7. Balanced Action Buttons (symmetric 2-column grid on BOTH mobile & desktop) */}
            <div className="mt-5 pt-4 border-t border-[#EAE9E4]">
              <div className="grid grid-cols-2 gap-2">
                {canAddParents && (
                  <button
                    type="button"
                    onClick={() => onOpenAddParents(personId)}
                    className="min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#57544F] shrink-0" />
                    <span className="truncate">Add Parents</span>
                  </button>
                )}
                {canAddSecondSpouse && (
                  <button
                    type="button"
                    onClick={() => onOpenAddSpouse(personId)}
                    className="min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#57544F] shrink-0" />
                    <span className="truncate">{unions.length === 1 ? 'Add 2nd Spouse' : 'Add Spouse'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenAddChildren(personId)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#57544F] shrink-0" />
                  <span className="truncate">Add Children</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateSibling(personId)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#57544F] shrink-0" />
                  <span className="truncate">Copy Person</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyName}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedName ? <Check className="w-3.5 h-3.5 text-[#14532D] shrink-0" /> : <Copy className="w-3.5 h-3.5 text-[#57544F] shrink-0" />}
                  <span className="truncate">{copiedName ? 'Copied' : 'Copy Name'}</span>
                </button>
              </div>
            </div>

            {/* View-only Suggestion Form */}
            {roleMode === 'guest' && (
              <div className="mt-4 pt-4 border-t border-[#EAE9E4] space-y-2">
                {!showSuggestForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuggestForm(true);
                      setSFeedback(null);
                    }}
                    className="min-h-[40px] w-full px-3.5 py-2 rounded-xl border border-[#E5E5E0] bg-[#F7F7F4] hover:bg-[#ECEBE6] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageSquarePlus className="w-4 h-4 text-[#57544F]" />
                    Suggest a Correction
                  </button>
                ) : (
                  <form
                    onSubmit={handleSuggestionSubmit}
                    className="space-y-2 bg-[#F7F7F5] p-3 rounded-xl border border-[#E5E5E0]"
                  >
                    <input
                      type="text"
                      name="website"
                      value={sHoneypot}
                      onChange={(e) => setSHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      className="hidden"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={sAuthor}
                      onChange={(e) => setSAuthor(e.target.value)}
                      placeholder="Your name (optional)"
                      maxLength={60}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E5E0] bg-white"
                    />
                    <textarea
                      value={sMessage}
                      onChange={(e) => setSMessage(e.target.value)}
                      placeholder="Write a correction, nickname, or family memory..."
                      maxLength={320}
                      rows={3}
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E5E0] bg-white resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                      >
                        Send Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSuggestForm(false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs text-[#66635E] hover:bg-[#E5E5E0] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {sFeedback && <p className="text-xs text-[#14532D]">{sFeedback}</p>}
              </div>
            )}

            {/* Remove Person (Edit Mode) */}
            {roleMode === 'master' && (
              <div className="mt-4 pt-4 border-t border-[#EAE9E4]">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Person
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                    <p className="text-xs text-[#991B1B] leading-relaxed">
                      Remove {fullName}?
                      {childIds.length > 0
                        ? ` Their ${childIds.length} ${childIds.length === 1 ? 'child' : 'children'} will stay linked${firstSpouseName ? ` to ${firstSpouseName}` : ''}.`
                        : ' You can bring them back with Undo.'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          onDeletePerson(personId);
                        }}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#991B1B] text-white text-xs font-medium cursor-pointer"
                      >
                        Yes, Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#E5E5E0] text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Full-Screen Photo Lightbox with Swipe Left/Right, Swipe Down & Esc Close */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 smooth-500"
          onClick={() => setLightboxIndex(null)}
          onTouchStart={(e) => {
            if (e.touches.length !== 1) return;
            (e.currentTarget as HTMLElement).dataset.sx = String(e.touches[0].clientX);
            (e.currentTarget as HTMLElement).dataset.sy = String(e.touches[0].clientY);
          }}
          onTouchEnd={(e) => {
            const sx = Number((e.currentTarget as HTMLElement).dataset.sx || 'NaN');
            const sy = Number((e.currentTarget as HTMLElement).dataset.sy || 'NaN');
            if (!Number.isFinite(sx) || !Number.isFinite(sy) || e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.2) {
              setLightboxIndex(null);
            } else if (galleryItems.length > 1 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              setLightboxIndex(
                dx < 0
                  ? (lightboxIndex + 1) % galleryItems.length
                  : (lightboxIndex - 1 + galleryItems.length) % galleryItems.length
              );
            }
          }}
          role="dialog"
          aria-label="Photo viewer"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo"
            className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="relative flex items-center justify-center max-w-4xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + galleryItems.length) % galleryItems.length)
                }
                aria-label="Previous photo"
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/28 text-white flex items-center justify-center mr-3 shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activeLightboxItem.dataUrl}
              alt={activeLightboxItem.caption}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[78vh] rounded-2xl object-contain shadow-2xl"
            />

            {galleryItems.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % galleryItems.length)}
                aria-label="Next photo"
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/28 text-white flex items-center justify-center ml-3 shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <p className="mt-4 text-sm text-white/90 text-center">
            {activeLightboxItem.caption}
            {activeLightboxItem.year ? ` (${activeLightboxItem.year})` : ''}
            {galleryItems.length > 1 && (
              <span className="text-white/55 ml-2 text-xs tabular-nums">
                {lightboxIndex + 1} / {galleryItems.length}
              </span>
            )}
          </p>
        </div>
      )}
    </>
  );
}
