import { ArrowLeft, Hand, MousePointer2, Printer, Search, Undo2, UserPlus } from 'lucide-react';
import { FaqSection } from './FaqSection';
import { FeedbackSection } from './FeedbackSection';

interface GuidePageProps {
  onBack: () => void;
}

/** Plain non-clickable shortcut text (so users never mistake hints for buttons). */
function ShortcutHint({ text }: { text: string }) {
  return (
    <p className="text-[11px] text-[#78746E] leading-snug">
      Tip: <span className="font-semibold text-[#44403C]">{text}</span>
    </p>
  );
}

export function GuidePage({ onBack }: GuidePageProps) {
  return (
    <div className="min-h-screen dot-canvas text-[#1C1917] px-4 sm:px-8 py-6 no-print smooth-500">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="floating-pill min-h-[44px] px-4 py-2 rounded-full text-sm font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tree
          </button>
        </div>

        <section className="bg-white border border-[#E5E5E0] rounded-3xl p-6 sm:p-10 shadow-sm">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] leading-tight">
            Family Tree Guide
          </h1>
          <p className="text-base text-[#66635E] mt-2">
            Simple, free, and made for kids, parents, grandparents, and anyone tracing family roots.
          </p>

          <hr className="border-[#E5E5E0] my-6" />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#14532D] mb-2">
                Good For
              </h2>
              <p className="text-sm text-[#44403C] leading-relaxed">
                Tracing roots, honoring Late elders, school projects, and sharing clear family charts at reunions.
              </p>
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#14532D] mb-2">
                Who Uses It
              </h2>
              <p className="text-sm text-[#44403C] leading-relaxed">
                Kids learning relatives, families keeping records, and professionals making clean charts — completely free.
              </p>
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#14532D] mb-2">
                What You Can Do
              </h2>
              <p className="text-sm text-[#44403C] leading-relaxed">
                Highlight ancestors, add spouses and kids, search nicknames, save on this device, and download readable PDFs.
              </p>
            </div>
          </div>
        </section>

        <div>
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#E5E5E0] text-[#1C1917] text-xs font-semibold mb-4">
            Quick Tips
          </span>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Select &amp; Highlight</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Click any person to light up Parents, Grandparents, and Great-Grandparents. Everything updates from their view.
                </p>
                <ShortcutHint text="tap any card, or press V on a keyboard" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex flex-col items-center justify-center gap-1.5">
                <div className="w-12 h-5 rounded bg-[#FBE082] border border-[#E5BE42]" />
                <div className="w-px h-3 bg-[#14532D]" />
                <div className="flex gap-1.5">
                  <div className="w-10 h-5 rounded bg-[#CDDDFC] border border-[#14532D]" />
                  <div className="w-10 h-5 rounded bg-[#C4F0CE]/50 border border-[#E5E5E0]" />
                </div>
                <MousePointer2 className="w-3.5 h-3.5 text-[#14532D] self-end mr-4 -mt-1" />
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Move &amp; Zoom</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Drag anywhere on the screen to move around. Pinch or scroll to zoom only the tree, never your browser.
                </p>
                <ShortcutHint text="on a computer, hold Space while dragging" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex flex-col items-center justify-center gap-2">
                <Hand className="w-7 h-7 text-[#14532D]" />
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#E5E5E0]">
                  − &nbsp;100%&nbsp; +
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Find Anyone Fast</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Search by full name, title, nickname, city, or type &ldquo;Late&rdquo; to find elders and jump right to them.
                </p>
                <ShortcutHint text="on a computer, press / to start searching" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex items-center justify-center p-2">
                <div className="w-full rounded-lg bg-white border border-[#E5E5E0] px-2 py-1.5 flex items-center gap-1.5 text-[10px] text-[#66635E]">
                  <Search className="w-3 h-3 text-[#14532D] shrink-0" />
                  <span className="truncate">Raju...</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Add Spouse &amp; Kids</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Turn on Edit Mode to add a 1st or 2nd spouse, add boy/girl mixes in one go, or copy a similar child row.
                </p>
                <ShortcutHint text="tap Edit Mode in the toolbar" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex flex-col items-center justify-center gap-1.5">
                <UserPlus className="w-6 h-6 text-[#14532D]" />
                <div className="flex gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-[#CDDDFC] text-[9px] font-semibold">2 Boys</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FDD9C3] text-[9px] font-semibold">1 Girl</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Safe Auto-Save &amp; Undo</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Every change saves right away on this device. Made a mistake? Step back safely with Undo.
                </p>
                <ShortcutHint text="on a computer, press Ctrl + Z to undo" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex flex-col items-center justify-center gap-1.5">
                <Undo2 className="w-6 h-6 text-[#14532D]" />
                <span className="text-[10px] font-medium text-[#14532D]">Saved</span>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 flex items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2 flex-1">
                <h3 className="text-base font-bold text-[#1C1917]">Download Printable PDF</h3>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Download clean A4 PDF pages you can keep, share on WhatsApp, or print for family elders.
                </p>
                <ShortcutHint text="tap Download from the top or bottom bar" />
              </div>
              <div className="w-28 h-24 rounded-xl bg-[#F7F7F5] border border-[#E5E5E0] shrink-0 flex flex-col items-center justify-center gap-1.5">
                <Printer className="w-6 h-6 text-[#14532D]" />
                <span className="text-[9px] text-[#66635E]">A4 PDF</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-3xl p-6 sm:p-8 shadow-sm space-y-8">
          <FaqSection embedded />
          <hr className="border-[#E5E5E0]" />
          <FeedbackSection embedded />
        </div>
      </div>
    </div>
  );
}
