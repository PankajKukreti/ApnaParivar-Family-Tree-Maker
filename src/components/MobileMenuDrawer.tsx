import React, { useState } from 'react';
import {
  CalendarHeart,
  Cloud,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  GitFork,
  HelpCircle,
  Inbox,
  LogIn,
  LogOut,
  Pencil,
  RotateCcw,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ApnaParivarLogo } from './ApnaParivarLogo';

interface MobileMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  isEditMode: boolean;
  openSuggestionsCount: number;
  googleUser: User | null;
  highlightSignIn?: boolean;
  canInstallApp: boolean;
  onInstallApp: () => void;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onOpenGoogleSheets: () => void;
  onOpenDownload: () => void;
  onOpenPrint?: () => void;
  onOpenSpreadsheetImport: () => void;
  onSaveBackupCopy: () => void;
  onOpenRelationshipFinder: () => void;
  onOpenDates: () => void;
  onOpenRestoreBackup: () => void;
  onOpenSuggestions: () => void;
  onOpenQuickStart: () => void;
  onOpenGuide: () => void;
  onShareApp: () => void;
  onStartBlankTree: () => void;
  onResetSample: () => void;
}

function SectionHeading({ label }: { label: string }) {
  return (
    <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8C8276]">
      {label}
    </p>
  );
}

/**
 * Calm, clearly categorized slide-out left drawer menu for mobile (< 768px).
 * Sits above every floating pill and search bar (z-[60]) so nothing ever overlaps it.
 */
export function MobileMenuDrawer({
  open,
  onClose,
  isEditMode,
  openSuggestionsCount,
  googleUser,
  highlightSignIn = false,
  canInstallApp,
  onInstallApp,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenGoogleSheets,
  onOpenDownload,
  onOpenSpreadsheetImport,
  onSaveBackupCopy,
  onOpenRelationshipFinder,
  onOpenDates,
  onOpenRestoreBackup,
  onOpenSuggestions,
  onOpenQuickStart,
  onOpenGuide,
  onShareApp,
  onStartBlankTree,
  onResetSample,
}: MobileMenuDrawerProps) {
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNote, setAuthNote] = useState<string | null>(null);

  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    setConfirmBackup(false);
    setConfirmBlank(false);
    setConfirmReset(false);
    setAuthNote(null);
    onClose();
    fn();
  };

  const handleSignInClick = async () => {
    setAuthBusy(true);
    setAuthNote(null);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      setAuthNote(
        err instanceof Error
          ? err.message
          : 'Google Sign-In is optional and not configured on this copy yet.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setAuthBusy(true);
    try {
      await onGoogleSignOut();
      onClose();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      className="md:hidden fixed inset-0 z-[60] flex no-print"
      role="dialog"
      aria-modal="true"
      aria-label="ApnaParivar menu"
    >
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out left sheet */}
      <aside className="relative z-10 w-[82vw] max-w-[304px] h-full bg-white shadow-2xl border-r border-[#E5E5E0] flex flex-col">
        {/* Top brand bar */}
        <div className="px-4 h-14 border-b border-[#EFECE6] flex items-center justify-between shrink-0">
          <ApnaParivarLogo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#57544F] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable categorized menu body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {/* Account (Optional Google Sign-In / Log out) */}
          <div className="rounded-2xl bg-[#F7F7F4] border border-[#EAE7E0] p-3 mb-2 space-y-2.5">
            {googleUser ? (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {googleUser.photoURL ? (
                    <img
                      src={googleUser.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-black/10"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-[#14532D] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {(googleUser.displayName || googleUser.email || 'U')[0].toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">
                      {googleUser.displayName || 'Google Account'}
                    </p>
                    <p className="text-[11px] text-[#66635E] truncate">
                      {googleUser.email}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenGoogleSheets)}
                    className="flex-1 h-9 rounded-xl bg-[#14532D] text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    My Sheets
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignOutClick()}
                    className="h-9 px-3 rounded-xl border border-[#D4D4CE] bg-white text-[11.5px] font-semibold text-[#1C1917] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Log out
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[11px] text-[#66635E] leading-snug">
                  Optional: sign in to back up privately to your own Google Sheet.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignInClick()}
                  className={`w-full h-10 rounded-xl bg-white border hover:bg-[#FAF9F7] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-2 shadow-2xs cursor-pointer disabled:opacity-50 ${
                    highlightSignIn
                      ? 'border-[#14532D] ring-2 ring-[#14532D]/35 settings-landing-pulse'
                      : 'border-[#D4D4CE]'
                  }`}
                >
                  <LogIn className="w-4 h-4 text-[#14532D]" />
                  {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </button>
                {authNote && (
                  <p className="text-[10.5px] text-[#78746E] leading-snug">{authNote}</p>
                )}
              </>
            )}
          </div>

          {/* Category 1: Data & Backup */}
          <SectionHeading label="Data & Backup" />

          <button
            type="button"
            onClick={() => runAndClose(onOpenDownload)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#44403C]" />
            Download PDF / Image
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenSpreadsheetImport)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#44403C]" />
            Import Spreadsheet (.csv)
          </button>

          {!confirmBackup ? (
            <button
              type="button"
              onClick={() => setConfirmBackup(true)}
              className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#44403C]" />
              Save Backup Copy
            </button>
          ) : (
            <div className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#DCE8E0] space-y-2">
              <p className="text-[11px] text-[#1C1917] leading-snug">
                Download an editable backup file to restore later?
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => runAndClose(onSaveBackupCopy)}
                  className="flex-1 min-h-[36px] rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBackup(false)}
                  className="flex-1 min-h-[36px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isEditMode && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenRestoreBackup)}
              className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#44403C]" />
              Restore Saved Copy
            </button>
          )}

          <hr className="border-[#EFECE6] my-2" />

          {/* Category 2: Family Tools */}
          <SectionHeading label="Family Tools" />

          <button
            type="button"
            onClick={() => runAndClose(onOpenRelationshipFinder)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <GitFork className="w-4 h-4 text-[#44403C]" />
            Relationship Finder
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenDates)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <CalendarHeart className="w-4 h-4 text-[#44403C]" />
            Birthdays &amp; Dates
          </button>

          {isEditMode && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenSuggestions)}
              className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Inbox className="w-4 h-4 text-[#44403C]" />
                Family Notes
              </span>
              {openSuggestionsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#14532D] text-[11px] font-semibold tabular-nums">
                  {openSuggestionsCount}
                </span>
              )}
            </button>
          )}

          <hr className="border-[#EFECE6] my-2" />

          {/* Category 3: Help & Sharing */}
          <SectionHeading label="Help & Sharing" />

          <button
            type="button"
            onClick={() => runAndClose(onOpenQuickStart)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <Pencil className="w-4 h-4 text-[#44403C]" />
            Quick Start Guide
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenGuide)}
            className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#44403C]" />
            How It Works &amp; FAQ
          </button>

          {canInstallApp && (
            <button
              type="button"
              onClick={() => runAndClose(onInstallApp)}
              className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-semibold text-[#14532D] bg-[#EAF3EE] flex items-center gap-3 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Install ApnaParivar
            </button>
          )}

          {isEditMode && (
            <>
              <hr className="border-[#EFECE6] my-2" />

              {/* Category 4: Manage Tree (Edit Mode only) */}
              <SectionHeading label="Manage Tree" />

              {!confirmBlank ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmBlank(true);
                    setConfirmReset(false);
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center gap-3 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 text-[#14532D]" />
                  Start Blank Tree
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-[#F4F7F5] border border-[#DCE8E0] space-y-2">
                  <p className="text-[11px] text-[#1C1917] leading-snug">
                    Clear all cards to start your own blank tree? (Undo works anytime.)
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => runAndClose(onStartBlankTree)}
                      className="flex-1 min-h-[36px] rounded-lg bg-[#14532D] text-white text-xs font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBlank(false)}
                      className="flex-1 min-h-[36px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(true);
                    setConfirmBlank(false);
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl text-left text-[13px] font-medium text-[#991B1B] hover:bg-[#FEF2F2] flex items-center gap-3 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Start Over with Example
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                  <p className="text-[11px] text-[#991B1B] leading-snug">
                    Replace your tree with the example family?
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => runAndClose(onResetSample)}
                      className="flex-1 min-h-[36px] rounded-lg bg-[#991B1B] text-white text-xs font-medium cursor-pointer"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 min-h-[36px] rounded-lg bg-white border border-[#E5E5E0] text-xs text-[#44403C] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Prominent Share button pinned right above maker credit */}
        <div className="p-3 border-t border-[#EFECE6] bg-[#FAF9F7] space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={() => runAndClose(onShareApp)}
            className="w-full h-11 rounded-2xl bg-[#14532D] hover:bg-[#166534] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Share ApnaParivar
          </button>
          <p className="text-[11px] text-[#78746E] text-center">
            Made by <strong className="text-[#1C1917] font-semibold">Pankaj Kukreti</strong>
          </p>
        </div>
      </aside>
    </div>
  );
}
