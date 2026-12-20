import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import portraitHarish from '../assets/images/portrait_elder_man_1797753362471.jpg';
import portraitKamla from '../assets/images/portrait_elder_woman_1797753361983.jpg';
import portraitPriya from '../assets/images/portrait_priya_1797755679913.jpg';
import portraitAnanya from '../assets/images/portrait_girl_child_1797753363495.jpg';

interface QuickStartModalProps {
  /** Ref to the top-right Settings button so closing glides the card visibly straight into it */
  targetButtonRef: React.RefObject<HTMLButtonElement | null>;
  onExplore: () => void;
  onStartEditing: () => void;
  onOpenSpreadsheet: () => void;
  onCloseComplete: (glided: boolean) => void;
}

const TOTAL_STEPS = 3;

export function QuickStartModal({
  targetButtonRef,
  onExplore,
  onStartEditing,
  onOpenSpreadsheet,
  onCloseComplete,
}: QuickStartModalProps) {
  const [step, setStep] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const [closingStyle, setClosingStyle] = useState<React.CSSProperties | undefined>(undefined);
  const [backdropOpacity, setBackdropOpacity] = useState(1);
  const isClosingRef = useRef(false);

  const dismissWithGlide = (after?: () => void) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const cardEl = cardRef.current;
    const btnEl = targetButtonRef.current;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (cardEl && btnEl && !prefersReduced) {
      const cardRect = cardEl.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();
      const dx = btnRect.left + btnRect.width / 2 - (cardRect.left + cardRect.width / 2);
      const dy = btnRect.top + btnRect.height / 2 - (cardRect.top + cardRect.height / 2);

      setBackdropOpacity(0);
      setClosingStyle({
        transform: `translate(${dx}px, ${dy}px) scale(0.08)`,
        opacity: 0,
        transition: 'transform 560ms cubic-bezier(0.32, 0.72, 0.25, 1), opacity 500ms ease-in-out',
      });

      window.setTimeout(() => {
        onCloseComplete(true);
        after?.();
      }, 570);
    } else {
      onCloseComplete(false);
      after?.();
    }
  };

  const dismissDirect = (after?: () => void) => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReduced) {
      setBackdropOpacity(0);
      setClosingStyle({
        transform: 'scale(0.96)',
        opacity: 0,
        transition: 'transform 220ms ease-in-out, opacity 220ms ease-in-out',
      });
      window.setTimeout(() => {
        onCloseComplete(false);
        after?.();
      }, 225);
    } else {
      onCloseComplete(false);
      after?.();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      style={{
        backgroundColor: 'rgba(28, 25, 23, 0.36)',
        backdropFilter: 'blur(3px)',
        opacity: backdropOpacity,
        transition: 'opacity 500ms ease-in-out',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Start Guide"
      onClick={() => dismissWithGlide(onExplore)}
    >
      <div
        ref={cardRef}
        style={closingStyle}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden"
      >
        {/* Minimal top bar: tiny brand word + Skip/Close */}
        <div className="px-5 pt-4 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
            Step {step + 1} of {TOTAL_STEPS}
          </span>
          <button
            type="button"
            onClick={() => dismissWithGlide(onExplore)}
            aria-label="Skip guide"
            className="h-8 px-2.5 -mr-1.5 rounded-full inline-flex items-center gap-1 text-xs font-medium text-[#78746E] hover:bg-[#F4F0E8] hover:text-[#1C1917] cursor-pointer"
          >
            Skip
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* One calm visual stage per screen — zero walls of text */}
        <div className="px-6 pt-3 pb-6 text-center">
          <div className="h-[190px] rounded-2xl bg-[#F7F7F4] border border-[#EFECE6] mb-5 flex items-center justify-center overflow-hidden relative px-4">
            {step === 0 && (
              <div className="relative w-full max-w-[260px] h-[154px] flex flex-col items-center justify-center">
                {/* Animated connector lines connecting grandparents -> mother -> child */}
                <svg
                  viewBox="0 0 260 154"
                  className="absolute inset-0 w-full h-full pointer-events-none text-[#14532D]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M96 42H164M130 42V82M130 82H92V104M130 82H168V104"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="roots-draw"
                  />
                </svg>

                <div className="relative z-10 flex items-center gap-7 mb-7">
                  <img
                    src={portraitHarish}
                    alt=""
                    className="w-12 h-12 rounded-full object-cover ring-3 ring-white shadow-md roots-node"
                  />
                  <img
                    src={portraitKamla}
                    alt=""
                    className="w-12 h-12 rounded-full object-cover ring-3 ring-white shadow-md roots-node"
                  />
                </div>
                <div className="relative z-10 flex items-center gap-9">
                  <img
                    src={portraitPriya}
                    alt=""
                    className="w-12 h-12 rounded-full object-cover ring-3 ring-[#14532D]/80 shadow-md"
                  />
                  <img
                    src={portraitAnanya}
                    alt=""
                    className="w-12 h-12 rounded-full object-cover ring-3 ring-white shadow-md"
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-col items-center gap-3.5 w-full max-w-[260px]">
                <div className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[#14532D] text-white text-xs font-semibold shadow-sm roots-node">
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Mode
                </div>

                <div className="w-full bg-white rounded-2xl border border-[#E5E5E0] shadow-xs p-3 flex items-center gap-3">
                  <img
                    src={portraitPriya}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                  <div className="text-left min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">Mrs. Priya Nair</p>
                    <p className="text-[11px] text-[#78746E]">Tap + to add family</p>
                  </div>
                  <span className="w-8 h-8 rounded-full border-2 border-dashed border-[#14532D] bg-[#EAF3EE] text-[#14532D] flex items-center justify-center shrink-0">
                    <Plus className="w-4 h-4" />
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => dismissDirect(onOpenSpreadsheet)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D4D4CE] hover:border-[#14532D] text-[11px] font-medium text-[#14532D] cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Or upload an Excel (.csv) file
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="flex items-center justify-center gap-4">
                <div className="w-28 rounded-2xl bg-white border border-[#DCE8E0] shadow-sm p-3 flex flex-col items-center gap-2 -rotate-3 roots-node">
                  <span className="w-9 h-9 rounded-xl bg-[#EAF3EE] text-[#14532D] flex items-center justify-center">
                    <Cloud className="w-5 h-5" />
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#1C1917]">Google Sheet</span>
                  <span className="text-[10px] text-[#78746E]">Private backup</span>
                </div>

                <div className="w-28 rounded-2xl bg-white border border-[#E5E5E0] shadow-sm p-3 flex flex-col items-center gap-2 rotate-3">
                  <span className="w-9 h-9 rounded-xl bg-[#F4F0E8] text-[#1C1917] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#1C1917]">Print PDF</span>
                  <span className="text-[10px] text-[#78746E]">Clean &amp; shareable</span>
                </div>
              </div>
            )}
          </div>

          {/* Crisp human-sized headline + ONE short sentence */}
          {step === 0 && (
            <>
              <h2 className="font-display text-[22px] font-semibold text-[#1C1917] leading-snug">
                Tap anyone to see their story
              </h2>
              <p className="text-[13px] text-[#66635E] mt-1.5 leading-relaxed max-w-[290px] mx-auto">
                Click any family card to light up their parents, partners, and kids.
              </p>
            </>
          )}

          {step === 1 && (
            <>
              <h2 className="font-display text-[22px] font-semibold text-[#1C1917] leading-snug">
                Add your own family easily
              </h2>
              <p className="text-[13px] text-[#66635E] mt-1.5 leading-relaxed max-w-[290px] mx-auto">
                Tap <strong>Edit Mode</strong> at the top right, then press any <strong>+</strong> button.
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="font-display text-[22px] font-semibold text-[#1C1917] leading-snug">
                Keep it safe &amp; print anytime
              </h2>
              <p className="text-[13px] text-[#66635E] mt-1.5 leading-relaxed max-w-[290px] mx-auto">
                Back up free in Google Sheets or download a neat PDF to share.
              </p>
            </>
          )}

          {/* Clean progress dots */}
          <div className="flex items-center justify-center gap-1.5 mt-5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full smooth-500 cursor-pointer ${
                  i === step ? 'w-6 bg-[#14532D]' : 'w-1.5 bg-[#D4D4CE]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Calm bottom navigation */}
        <div className="px-6 py-4 bg-[#FAF9F7] border-t border-[#EFECE6] flex items-center justify-between gap-2.5">
          {step === 0 ? (
            <button
              type="button"
              onClick={() => dismissWithGlide(onExplore)}
              className="min-h-[42px] px-4 rounded-xl text-xs font-medium text-[#66635E] hover:bg-[#EFECE6] cursor-pointer"
            >
              Explore now
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F4F0E8] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          )}

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
              className="min-h-[42px] px-5 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => dismissWithGlide(onExplore)}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D4D4CE] bg-white hover:bg-[#F4F0E8] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                Explore
              </button>
              <button
                type="button"
                onClick={() => dismissDirect(onStartEditing)}
                className="min-h-[42px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Add Family
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
