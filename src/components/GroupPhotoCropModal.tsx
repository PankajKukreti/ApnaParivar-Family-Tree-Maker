import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Upload, Users } from 'lucide-react';
import { FamilyTreeData } from '../types/family';
import { formatFullName } from '../utils/lineage';
import { ModalFrame } from './Modals';

interface GroupPhotoCropModalProps {
  data: FamilyTreeData;
  onSaveAvatar: (personId: string, dataUrl: string) => void;
  onClose: () => void;
}

interface NormalizedCircle {
  id: string;
  /** Center X in [0..1] of natural image width */
  cx: number;
  /** Center Y in [0..1] of natural image height */
  cy: number;
  /** Radius in fraction of min(naturalWidth, naturalHeight) */
  r: number;
  savedPersonId?: string;
}

interface NativeFaceResult {
  boundingBox?: DOMRectReadOnly;
}

interface NativeFaceDetector {
  detect: (source: ImageBitmapSource) => Promise<NativeFaceResult[]>;
}

type FaceDetectorCtor = new (options?: { maxDetectedFaces?: number; fastMode?: boolean }) => NativeFaceDetector;

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const AVATAR_SIZE = 256;
const JPEG_WEBP_QUALITY = 0.82;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function cropCircleToDataUrl(
  img: HTMLImageElement,
  circle: NormalizedCircle,
  outputSize = AVATAR_SIZE
): string | null {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return null;

  const baseDim = Math.min(natW, natH);
  const srcR = Math.max(8, circle.r * baseDim);
  const srcSize = srcR * 2;
  const srcX = circle.cx * natW - srcR;
  const srcY = circle.cy * natH - srcR;

  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outputSize, outputSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Intersect requested square with natural image bounds so edges stay clean and never stretch
  const clipLeft = Math.max(0, srcX);
  const clipTop = Math.max(0, srcY);
  const clipRight = Math.min(natW, srcX + srcSize);
  const clipBottom = Math.min(natH, srcY + srcSize);
  const clipW = clipRight - clipLeft;
  const clipH = clipBottom - clipTop;

  if (clipW > 0 && clipH > 0) {
    const scale = outputSize / srcSize;
    const dstX = (clipLeft - srcX) * scale;
    const dstY = (clipTop - srcY) * scale;
    const dstW = clipW * scale;
    const dstH = clipH * scale;
    ctx.drawImage(img, clipLeft, clipTop, clipW, clipH, dstX, dstY, dstW, dstH);
  }

  const webp = canvas.toDataURL('image/webp', JPEG_WEBP_QUALITY);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', JPEG_WEBP_QUALITY);
}

/**
 * Built-in, 100% private Group-Photo / Bulk Face-Cropper.
 * Everything runs directly on the user's device — zero uploads and zero paid services.
 */
export function GroupPhotoCropModal({ data, onSaveAvatar, onClose }: GroupPhotoCropModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCx: number;
    startCy: number;
    frameW: number;
    frameH: number;
  } | null>(null);

  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [circles, setCircles] = useState<NormalizedCircle[]>([]);
  const [activeCircleId, setActiveCircleId] = useState<string | null>(null);
  const [detectedCount, setDetectedCount] = useState<number>(0);
  const [selectedPersonId, setSelectedPersonId] = useState<string>('');
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Release object URL on replace / unmount
  useEffect(() => {
    return () => {
      if (photoSrc && photoSrc.startsWith('blob:')) {
        URL.revokeObjectURL(photoSrc);
      }
    };
  }, [photoSrc]);

  const sortedPeople = useMemo(() => {
    return Object.values(data.people).sort((a, b) =>
      formatFullName(a).localeCompare(formatFullName(b), undefined, { sensitivity: 'base' })
    );
  }, [data.people]);

  const peopleWithoutPhoto = useMemo(
    () => sortedPeople.filter((p) => !p.photoUrl && !savedIds.has(p.id)),
    [sortedPeople, savedIds]
  );

  const peopleWithPhoto = useMemo(
    () => sortedPeople.filter((p) => Boolean(p.photoUrl) || savedIds.has(p.id)),
    [sortedPeople, savedIds]
  );

  // Default picker to first person without a photo (if any)
  useEffect(() => {
    if (!selectedPersonId) {
      const first = peopleWithoutPhoto[0] || sortedPeople[0];
      if (first) setSelectedPersonId(first.id);
    }
  }, [selectedPersonId, peopleWithoutPhoto, sortedPeople]);

  const activeCircle = useMemo(
    () => circles.find((c) => c.id === activeCircleId) || circles[0] || null,
    [circles, activeCircleId]
  );

  const syncFrameSize = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setFrameSize({ w: rect.width, h: rect.height });
    }
  }, []);

  useEffect(() => {
    if (!photoSrc) return;
    const onResize = () => syncFrameSize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [photoSrc, syncFrameSize]);

  // Keep live tiny circular preview updated while moving/resizing
  useEffect(() => {
    if (!activeCircle || !imgRef.current || !natSize.w || !natSize.h) {
      setPreviewUrl(null);
      return;
    }
    const timer = window.setTimeout(() => {
      if (imgRef.current) {
        setPreviewUrl(cropCircleToDataUrl(imgRef.current, activeCircle, 128));
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [activeCircle, natSize]);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setDetectedCount(0);
    setNatSize({ w: 0, h: 0 });
    setFrameSize({ w: 0, h: 0 });
    setPreviewUrl(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose a photo file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('This photo is larger than 12 MB. Please choose a smaller photo.');
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    setPhotoSrc(nextUrl);
  };

  const runInitialCircleSetup = async (img: HTMLImageElement) => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    setNatSize({ w, h });
    syncFrameSize();

    const fallback: NormalizedCircle = {
      id: 'c-1',
      cx: 0.5,
      cy: h > w ? 0.34 : 0.42,
      r: 0.17,
    };

    try {
      const Detector = (window as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
      if (typeof Detector === 'function') {
        const detector = new Detector({ maxDetectedFaces: 24, fastMode: true });
        const faces = await detector.detect(img);
        const valid = faces
          .map((f) => f.boundingBox)
          .filter((b): b is DOMRectReadOnly => Boolean(b && b.width > 12 && b.height > 12));

        if (valid.length > 0) {
          const baseDim = Math.min(w, h);
          const sorted = [...valid].sort((a, b) => a.x - b.x);
          const mapped: NormalizedCircle[] = sorted.map((b, idx) => {
            const boxRadius = (Math.max(b.width, b.height) * 0.68) / baseDim;
            return {
              id: `f-${idx + 1}`,
              cx: clamp((b.x + b.width / 2) / w, 0.04, 0.96),
              cy: clamp((b.y + b.height / 2) / h, 0.04, 0.96),
              r: clamp(boxRadius, 0.06, 0.42),
            };
          });
          setDetectedCount(mapped.length);
          setCircles(mapped);
          setActiveCircleId(mapped[0].id);
          setStatusMsg(
            mapped.length === 1
              ? '1 face found — pick a name and tap Save.'
              : `${mapped.length} faces found — tap a circle, pick a name, and save.`
          );
          return;
        }
      }
    } catch {
      // Silently fall back to one draggable circle when built-in face detection is unavailable
    }

    setDetectedCount(0);
    setCircles([fallback]);
    setActiveCircleId(fallback.id);
    setStatusMsg('Drag the circle over a face, pick a name, and tap Save.');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, circle: NormalizedCircle) => {
    e.stopPropagation();
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    setActiveCircleId(circle.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCx: circle.cx,
      startCy: circle.cy,
      frameW: rect.width,
      frameH: rect.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !activeCircleId) return;

    const dx = (e.clientX - drag.startX) / drag.frameW;
    const dy = (e.clientY - drag.startY) / drag.frameH;

    setCircles((prev) =>
      prev.map((c) =>
        c.id === activeCircleId
          ? {
              ...c,
              cx: clamp(drag.startCx + dx, 0.02, 0.98),
              cy: clamp(drag.startCy + dy, 0.02, 0.98),
            }
          : c
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleRadiusChange = (nextR: number) => {
    if (!activeCircle) return;
    setCircles((prev) =>
      prev.map((c) => (c.id === activeCircle.id ? { ...c, r: clamp(nextR, 0.06, 0.45) } : c))
    );
  };

  const handleSaveCurrent = () => {
    if (!activeCircle || !imgRef.current || !selectedPersonId) return;
    const person = data.people[selectedPersonId];
    if (!person) return;

    const dataUrl = cropCircleToDataUrl(imgRef.current, activeCircle, AVATAR_SIZE);
    if (!dataUrl) {
      setErrorMsg('Could not save this face. Please try a different photo.');
      return;
    }

    onSaveAvatar(person.id, dataUrl);

    const nextSavedIds = new Set(savedIds);
    nextSavedIds.add(person.id);
    setSavedIds(nextSavedIds);

    const updatedCircles = circles.map((c) =>
      c.id === activeCircle.id ? { ...c, savedPersonId: person.id } : c
    );
    setCircles(updatedCircles);

    const nextUnsavedCircle = updatedCircles.find((c) => c.id !== activeCircle.id && !c.savedPersonId);
    if (nextUnsavedCircle) {
      setActiveCircleId(nextUnsavedCircle.id);
    }

    const nextPerson =
      sortedPeople.find((p) => !p.photoUrl && !nextSavedIds.has(p.id)) ||
      sortedPeople.find((p) => !nextSavedIds.has(p.id));
    if (nextPerson) {
      setSelectedPersonId(nextPerson.id);
    }

    setErrorMsg(null);
    setStatusMsg(
      nextUnsavedCircle
        ? `Saved ${formatFullName(person)} — next face selected.`
        : `Saved ${formatFullName(person)} — move the circle to the next face.`
    );
  };

  const openFilePicker = () => fileInputRef.current?.click();

  const minFrameDim = Math.min(frameSize.w || 0, frameSize.h || 0);
  const canSave = Boolean(activeCircle && selectedPersonId && natSize.w > 0 && data.people[selectedPersonId]);

  return (
    <ModalFrame title="Crop from group photo" maxWidthClass="max-w-2xl" onClose={onClose}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
      />

      {!photoSrc ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={openFilePicker}
            className="w-full py-10 px-6 rounded-2xl border-2 border-dashed border-[#D4D4CE] bg-[#FAF9F7] hover:bg-[#F3F1EC] hover:border-[#14532D]/50 transition-colors flex flex-col items-center justify-center gap-3 text-center cursor-pointer"
          >
            <span className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#14532D] flex items-center justify-center">
              <Users className="w-6 h-6" />
            </span>
            <div className="space-y-1">
              <p className="text-[15px] font-semibold text-[#1C1917]">Choose a group or family photo</p>
              <p className="text-xs text-[#66635E]">
                Move the circle over each face and save crisp small photos directly to family cards.
              </p>
            </div>
            <span className="mt-1 min-h-[42px] px-5 rounded-xl bg-[#14532D] text-white text-sm font-semibold inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Choose photo
            </span>
          </button>

          {errorMsg && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <p className="text-[11.5px] text-[#78746C] text-center">
            Everything stays private on your device. Nothing is uploaded anywhere.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive photo crop area */}
          <div className="w-full rounded-2xl bg-[#F4F3EE] border border-[#E5E5E0] p-2.5 flex items-center justify-center overflow-hidden">
            <div
              ref={frameRef}
              className="relative inline-block max-w-full leading-none select-none touch-none"
            >
              <img
                ref={imgRef}
                src={photoSrc}
                alt="Group photo to crop"
                draggable={false}
                onLoad={(e) => void runInitialCircleSetup(e.currentTarget)}
                className="block max-w-full max-h-[42vh] w-auto h-auto rounded-xl pointer-events-none select-none"
              />

              {minFrameDim > 0 &&
                circles.map((circle, idx) => {
                  const isActive = circle.id === activeCircle?.id;
                  const diameter = Math.max(32, circle.r * 2 * minFrameDim);
                  const left = circle.cx * frameSize.w - diameter / 2;
                  const top = circle.cy * frameSize.h - diameter / 2;
                  const isDone = Boolean(circle.savedPersonId);

                  return (
                    <div
                      key={circle.id}
                      role="button"
                      tabIndex={0}
                      aria-label={isDone ? `Face ${idx + 1} saved` : `Face circle ${idx + 1}`}
                      onPointerDown={(e) => handlePointerDown(e, circle)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      style={{
                        width: `${diameter}px`,
                        height: `${diameter}px`,
                        left: `${left}px`,
                        top: `${top}px`,
                        boxShadow: isActive ? '0 0 0 9999px rgba(15, 23, 18, 0.34)' : 'none',
                      }}
                      className={`absolute rounded-full touch-none cursor-grab active:cursor-grabbing ${
                        isActive
                          ? 'z-20 border-[2.5px] border-white ring-2 ring-[#14532D]'
                          : isDone
                            ? 'z-10 border-2 border-[#16A34A] bg-[#16A34A]/15'
                            : 'z-10 border-2 border-white/90 bg-white/10'
                      }`}
                    >
                      {(detectedCount > 1 || isDone) && (
                        <span
                          className={`absolute -top-2 -right-2 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shadow-sm ${
                            isDone
                              ? 'bg-[#16A34A] text-white'
                              : isActive
                                ? 'bg-[#14532D] text-white'
                                : 'bg-white text-[#1C1917] border border-[#D4D4CE]'
                          }`}
                        >
                          {isDone ? <Check className="w-3 h-3" strokeWidth={2.5} /> : idx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Circle size slider */}
          {activeCircle && (
            <label className="flex items-center gap-3 text-xs font-medium text-[#57544F]">
              <span className="shrink-0">Circle size</span>
              <input
                type="range"
                min={0.06}
                max={0.45}
                step={0.005}
                value={activeCircle.r}
                onChange={(e) => handleRadiusChange(parseFloat(e.target.value))}
                className="flex-1 accent-[#14532D] cursor-pointer"
              />
            </label>
          )}

          {/* Live avatar preview + family member picker */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F7] p-3">
            <div className="w-14 h-14 rounded-full overflow-hidden border border-[#D4D4CE] bg-white shrink-0 flex items-center justify-center">
              {previewUrl ? (
                <img src={previewUrl} alt="Cropped preview" className="w-full h-full object-cover" />
              ) : (
                <Users className="w-5 h-5 text-[#A8A29E]" />
              )}
            </div>

            <label className="flex-1 min-w-0 space-y-1">
              <span className="block text-xs font-semibold text-[#44403C]">Who is this?</span>
              <select
                value={selectedPersonId}
                onChange={(e) => setSelectedPersonId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
              >
                {sortedPeople.length === 0 && <option value="">No people in your tree yet</option>}
                {peopleWithoutPhoto.length > 0 && (
                  <optgroup label="Needs a photo">
                    {peopleWithoutPhoto.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatFullName(p)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {peopleWithPhoto.length > 0 && (
                  <optgroup label="Has a photo">
                    {peopleWithPhoto.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatFullName(p)}
                        {savedIds.has(p.id) ? ' ✓' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2">
              {errorMsg}
            </p>
          )}

          {statusMsg && !errorMsg && (
            <p className="text-xs font-medium text-[#14532D] bg-[#EEF5F0] border border-[#CBE0D1] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
              <span>{statusMsg}</span>
              {savedIds.size > 0 && (
                <span className="shrink-0 tabular-nums font-semibold">{savedIds.size} saved</span>
              )}
            </p>
          )}

          {/* 50/50 bottom buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={openFilePicker}
              className="min-h-[44px] px-4 rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F7F7F5] text-sm font-medium text-[#1C1917] cursor-pointer"
            >
              Change photo
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={handleSaveCurrent}
              className="btn-disabled-clean min-h-[44px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer"
            >
              Save to person
            </button>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}
