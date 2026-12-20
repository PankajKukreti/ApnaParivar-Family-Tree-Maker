import React from 'react';
import { Eye, FileText, Image as ImageIcon, X } from 'lucide-react';

interface DownloadConfirmModalProps {
  treeTitle: string;
  selectedPersonName?: string | null;
  onDownloadPdf: (scope: 'full' | 'direct') => void;
  onPreviewPdf?: (scope: 'full' | 'direct') => void;
  onChoosePng: () => void;
  onClose: () => void;
}

/**
 * Single clean download picker — NO double confirmation modal!
 * Tapping PDF downloads the A4 PDF immediately (Full Tree or Selected Person's Line).
 */
export function DownloadConfirmModal({
  treeTitle,
  selectedPersonName,
  onDownloadPdf,
  onPreviewPdf,
  onChoosePng,
  onClose,
}: DownloadConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Download family tree"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFECE6]">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            Download Family Tree
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          <p className="text-xs text-[#66635E] leading-relaxed pb-1">
            Save <strong>{treeTitle}</strong> directly to your device. Every child shows their parent link and code across generations.
          </p>

          <button
            type="button"
            onClick={() => {
              onClose();
              onDownloadPdf('full');
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white flex items-center gap-3 text-left cursor-pointer shadow-xs"
          >
            <FileText className="w-5 h-5 shrink-0" />
            <span>
              <span className="block text-sm font-semibold">Full Tree (PDF)</span>
              <span className="block text-[11px] text-white/80">Downloads A4 PDF right away</span>
            </span>
          </button>

          {selectedPersonName && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onDownloadPdf('direct');
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#EAF3EE] hover:bg-[#DCF0E4] border border-[#14532D]/25 text-[#14532D] flex items-center gap-3 text-left cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold truncate">
                  Only {selectedPersonName}&apos;s Line (PDF)
                </span>
                <span className="block text-[10.5px] text-[#3D6B50]">Parents, partners &amp; descendants only</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onChoosePng();
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#E5E5E0] hover:bg-[#F7F7F4] text-[#1C1917] flex items-center gap-3 text-left cursor-pointer"
          >
            <ImageIcon className="w-4 h-4 text-[#57544F] shrink-0" />
            <span>
              <span className="block text-xs font-semibold">Save as Image (PNG)</span>
              <span className="block text-[11px] text-[#78746E]">Easy to share in WhatsApp groups</span>
            </span>
          </button>

          {onPreviewPdf && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreviewPdf(selectedPersonName ? 'direct' : 'full');
              }}
              className="hidden md:flex w-full pt-2 items-center justify-center gap-1.5 text-[11px] font-medium text-[#66635E] hover:text-[#1C1917] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Preview layout before downloading
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
