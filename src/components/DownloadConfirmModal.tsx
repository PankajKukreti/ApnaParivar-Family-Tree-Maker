import React from 'react';
import { FileText, Image as ImageIcon, X } from 'lucide-react';

interface DownloadConfirmModalProps {
  treeTitle: string;
  selectedPersonName?: string | null;
  onChoosePdf: (scope: 'full' | 'direct') => void;
  onChoosePng: () => void;
  onClose: () => void;
}

export function DownloadConfirmModal({
  treeTitle,
  selectedPersonName,
  onChoosePdf,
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
            Download Family Tree?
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

        <div className="p-5 space-y-3">
          <p className="text-xs text-[#66635E] leading-relaxed">
            Choose how you would like to save <strong>{treeTitle}</strong>. Nothing downloads until you pick an option below.
          </p>

          <button
            type="button"
            onClick={() => {
              onClose();
              onChoosePdf(selectedPersonName ? 'direct' : 'full');
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white flex items-center gap-3 text-left cursor-pointer shadow-xs"
          >
            <FileText className="w-5 h-5 shrink-0" />
            <span>
              <span className="block text-sm font-semibold">
                {selectedPersonName ? `Download PDF — ${selectedPersonName}` : 'Download as PDF'}
              </span>
              <span className="block text-[11px] text-white/80">
                Clean printable newspaper-style pages
              </span>
            </span>
          </button>

          {selectedPersonName && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onChoosePdf('full');
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl border border-[#E5E5E0] hover:bg-[#F7F7F4] text-[#1C1917] flex items-center gap-3 text-left cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#57544F] shrink-0" />
              <span className="text-xs font-semibold">Download Complete Tree (PDF)</span>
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
              <span className="block text-[11px] text-[#78746E]">Easy to share in family WhatsApp groups</span>
            </span>
          </button>

          <p className="text-[11px] text-[#78746E] text-center pt-1">
            Looking for an editable backup copy? Open <strong>Settings → Save Backup Copy</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
