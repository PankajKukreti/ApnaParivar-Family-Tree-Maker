import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Cloud,
  ExternalLink,
  FolderPlus,
  Loader2,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FamilyTreeData } from '../types/family';
import {
  GoogleAuthExpiredError,
  SheetMetadata,
  addNewSheetTab,
  createAppSpreadsheet,
  fetchSpreadsheetMetadata,
  findAppSpreadsheet,
  loadSavedSheetLink,
  loadTreeFromSheetTab,
  peekTabLastUpdated,
  sanitizeTabName,
  saveSheetLink,
  saveTreeToSheetTab,
} from '../utils/googleSheets';
import { formatGoogleAuthError, signInWithGoogleRedirect } from '../utils/googleAuth';
import { copyToClipboard } from '../utils/storage';

interface GoogleSheetsModalProps {
  user: User | null;
  accessToken: string | null;
  currentTree: FamilyTreeData;
  highlightSignIn?: boolean;
  onSignIn: () => Promise<string | null>;
  onSignOut?: () => void | Promise<void>;
  onTokenExpired: () => void;
  onLoadTree: (nextTree: FamilyTreeData, tabName: string, notes: string[]) => void;
  onSavedToSheet?: (tabName: string, updatedAt: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function GoogleSheetsModal({
  user,
  accessToken,
  currentTree,
  highlightSignIn = false,
  onSignIn,
  onTokenExpired,
  onLoadTree,
  onSavedToSheet,
  onNotify,
  onClose,
}: GoogleSheetsModalProps) {
  const [busy, setBusy] = useState(false);
  const [loadingTabName, setLoadingTabName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<SheetMetadata | null>(null);
  const [activeTab, setActiveTab] = useState('');
  const [newTabName, setNewTabName] = useState('');
  const [showNewTabInput, setShowNewTabInput] = useState(false);
  const [confirmSaveTab, setConfirmSaveTab] = useState<{
    tabName: string;
    remoteUpdatedAt: string | null;
  } | null>(null);
  const [authHint, setAuthHint] = useState<{ suggestRedirect: boolean; suggestBrowserCopy: boolean } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const initSpreadsheet = async (token: string) => {
    setBusy(true);
    setError(null);
    try {
      const saved = loadSavedSheetLink();
      let foundId = saved.spreadsheetId;
      let loadedMeta: SheetMetadata | null = null;

      if (foundId) {
        loadedMeta = await fetchSpreadsheetMetadata(token, foundId);
      }
      if (!loadedMeta) {
        foundId = await findAppSpreadsheet(token);
        if (foundId) {
          loadedMeta = await fetchSpreadsheetMetadata(token, foundId);
        }
      }
      if (!loadedMeta) {
        loadedMeta = await createAppSpreadsheet(token, currentTree.treeTitle || 'Main Family');
        onNotify('Created your ApnaParivar Google Sheet');
      }

      setMeta(loadedMeta);
      const preferredTab =
        saved.tabName && loadedMeta.tabs.some((t) => t.title === saved.tabName)
          ? saved.tabName
          : loadedMeta.tabs[0]?.title || '';
      setActiveTab(preferredTab);
      saveSheetLink(loadedMeta.spreadsheetId, preferredTab);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not open your Google Sheet right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (user && accessToken && !meta) {
      void initSpreadsheet(accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, accessToken]);

  const handleConnectClick = async () => {
    setBusy(true);
    setError(null);
    setAuthHint(null);
    try {
      const token = await onSignIn();
      if (token) await initSpreadsheet(token);
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setAuthHint({
        suggestRedirect: formatted.suggestRedirect,
        suggestBrowserCopy: formatted.suggestBrowserCopy,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRedirectConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setBusy(false);
    }
  };

  const handleCopyBrowserLink = async () => {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleOpenTab = async (tabName: string) => {
    if (!accessToken || !meta) return;
    setLoadingTabName(tabName);
    setBusy(true);
    setError(null);
    try {
      const result = await loadTreeFromSheetTab(accessToken, meta.spreadsheetId, tabName);
      setActiveTab(tabName);
      saveSheetLink(meta.spreadsheetId, tabName);
      onLoadTree(result.tree, tabName, result.notes);
      onClose();
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not open that sheet right now.');
      }
    } finally {
      setLoadingTabName(null);
      setBusy(false);
    }
  };

  const requestSaveToTab = async (tabName: string) => {
    if (!accessToken || !meta) return;
    setBusy(true);
    setError(null);
    try {
      const remoteUpdatedAt = await peekTabLastUpdated(accessToken, meta.spreadsheetId, tabName);
      setConfirmSaveTab({ tabName, remoteUpdatedAt });
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setConfirmSaveTab({ tabName, remoteUpdatedAt: null });
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmSave = async () => {
    if (!confirmSaveTab || !accessToken || !meta) return;
    const tabName = confirmSaveTab.tabName;
    setConfirmSaveTab(null);
    setBusy(true);
    setError(null);
    try {
      await saveTreeToSheetTab(accessToken, meta.spreadsheetId, tabName, currentTree);
      const stamp = new Date().toISOString();
      setActiveTab(tabName);
      saveSheetLink(meta.spreadsheetId, tabName);
      onSavedToSheet?.(tabName, stamp);
      onNotify(`Saved to “${tabName}”`);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddTab = async () => {
    if (!accessToken || !meta) return;
    const clean = sanitizeTabName(newTabName);
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      const created = await addNewSheetTab(accessToken, meta.spreadsheetId, clean);
      setMeta((prev) => (prev ? { ...prev, tabs: [...prev.tabs, created] } : prev));
      setActiveTab(created.title);
      saveSheetLink(meta.spreadsheetId, created.title);
      setNewTabName('');
      setShowNewTabInput(false);
      onNotify(`Added “${created.title}”`);
    } catch (err) {
      if (err instanceof GoogleAuthExpiredError) {
        onTokenExpired();
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Could not add that tree.');
      }
    } finally {
      setBusy(false);
    }
  };

  const sheetUrl = meta
    ? `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`
    : null;
  const peopleCount = Object.keys(currentTree.people).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Your Google Sheet"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-[#E5E5E0] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-2.5 flex justify-center shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[#DCD9D0]" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#14532D]" />
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!user || !accessToken ? (
            <div className="text-center space-y-4 py-3">
              <p className="text-sm text-[#44403C] leading-relaxed">
                {user
                  ? `Signed in as ${user.email || 'Google user'} · Tap below to reconnect Google Sheets.`
                  : 'Sign in with Google to open or back up your family tree.'}
              </p>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2 text-left">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {(authHint?.suggestRedirect || authHint?.suggestBrowserCopy) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {authHint.suggestRedirect && (
                        <button
                          type="button"
                          onClick={() => void handleRedirectConnect()}
                          className="h-8 px-3 rounded-lg bg-[#14532D] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Try full-page sign-in
                        </button>
                      )}
                      {authHint.suggestBrowserCopy && (
                        <button
                          type="button"
                          onClick={() => void handleCopyBrowserLink()}
                          className="h-8 px-3 rounded-lg bg-white border border-[#D4D4CE] text-[11px] font-medium text-[#1C1917] cursor-pointer"
                        >
                          {copiedLink ? 'Copied!' : 'Copy link for browser'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleConnectClick}
                className={`w-full inline-flex items-center justify-center gap-3 min-h-[46px] px-6 rounded-2xl bg-white border hover:bg-[#F7F7F4] text-sm font-semibold text-[#1C1917] shadow-xs cursor-pointer disabled:opacity-60 ${
                  highlightSignIn ? 'border-[#14532D] ring-2 ring-[#14532D]/35' : 'border-[#D4D4CE]'
                }`}
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#14532D]" />
                ) : (
                  <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                )}
                <span>{user ? 'Reconnect Google Sheets' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : loadingTabName ? (
            <div className="py-10 flex flex-col items-center gap-3 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#14532D] flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <p className="font-display text-lg font-semibold text-[#1C1917]">
                Loading {loadingTabName}…
              </p>
              <div className="h-1.5 w-44 rounded-full bg-[#EFECE6] overflow-hidden">
                <div className="h-full w-2/3 rounded-full bg-[#14532D] animate-pulse" />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {busy && !meta && (
                <div className="py-8 flex flex-col items-center gap-2 text-xs text-[#66635E]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
                  <span>Finding your saved sheet…</span>
                </div>
              )}

              {meta && (
                <>
                  {/* Clean dropdown selector + ONE primary Open button */}
                  <div className="space-y-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#57544F]">Choose a saved tree</span>
                      <div className="flex gap-2">
                        <select
                          value={activeTab}
                          onChange={(e) => {
                            const next = e.target.value;
                            setActiveTab(next);
                            saveSheetLink(meta.spreadsheetId, next);
                          }}
                          className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#14532D]"
                        >
                          {meta.tabs.map((tab) => (
                            <option key={tab.sheetId} value={tab.title}>
                              {tab.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy || !activeTab}
                          onClick={() => void handleOpenTab(activeTab)}
                          className="min-h-[44px] px-6 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          Open
                        </button>
                      </div>
                    </label>

                    <button
                      type="button"
                      disabled={busy || !activeTab}
                      onClick={() => void requestSaveToTab(activeTab)}
                      className="w-full min-h-[42px] px-4 rounded-xl border border-[#D4D4CE] bg-[#FAF9F7] hover:bg-[#F1EFE9] text-xs font-semibold text-[#1C1917] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <UploadCloud className="w-4 h-4 text-[#14532D]" />
                      Save backup to “{activeTab || 'sheet'}”
                    </button>
                  </div>

                  {confirmSaveTab && (
                    <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                      <p className="text-xs font-semibold text-[#92400E]">
                        Save your {peopleCount} people to “{confirmSaveTab.tabName}”?
                      </p>
                      {confirmSaveTab.remoteUpdatedAt && (
                        <p className="text-[11px] text-[#78350F]">
                          Last saved {new Date(confirmSaveTab.remoteUpdatedAt).toLocaleString()}.
                        </p>
                      )}
                      <div className="flex gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => void confirmSave()}
                          className="flex-1 min-h-[38px] rounded-xl bg-[#14532D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSaveTab(null)}
                          className="flex-1 min-h-[38px] rounded-xl bg-white border border-[#D4D4CE] text-xs text-[#44403C] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {showNewTabInput && (
                    <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-2xl bg-[#F7F7F4] border border-[#E5E5E0]">
                      <input
                        type="text"
                        enterKeyHint="done"
                        value={newTabName}
                        onChange={(e) => setNewTabName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newTabName.trim()) void handleAddTab();
                        }}
                        placeholder="New tree name"
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#D4D4CE] bg-white text-sm"
                      />
                      <button
                        type="button"
                        disabled={busy || !newTabName.trim()}
                        onClick={handleAddTab}
                        className="min-h-[40px] px-4 rounded-xl bg-[#14532D] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
                      >
                        Create
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFECE6] text-xs text-[#57544F]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowNewTabInput((v) => !v)}
                        className="inline-flex items-center gap-1 hover:text-[#14532D] font-medium cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        New tree
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void initSpreadsheet(accessToken)}
                        className="inline-flex items-center gap-1 hover:text-[#14532D] font-medium cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                    </div>
                    {sheetUrl && meta.tabs.length > 0 && (
                      <a
                        href={sheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#14532D] font-medium"
                      >
                        View Sheet
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
