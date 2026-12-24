import React from 'react';
import { Mail, RefreshCw } from 'lucide-react';
import {
  clearPendingCrashReport,
  formatCrashReportBody,
  installGlobalCrashListeners,
  loadPendingCrashReport,
  recordCrashReport,
} from '../utils/crashGuard';
import { openFeedbackEmail } from '../utils/i18n';

interface State {
  hasError: boolean;
  retrying: boolean;
}

const RETRY_KEY = 'apnaparivar_crash_retries';
const MAX_RETRIES = 2;

function getRetries(): number {
  try {
    return Number(window.sessionStorage.getItem(RETRY_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

function setRetries(count: number): void {
  try {
    window.sessionStorage.setItem(RETRY_KEY, String(count));
  } catch {
    // ignore
  }
}

/**
 * Lightweight crash guard:
 * - Quietly retries up to 2 times (handles brief glitches or stale cached files after an update).
 * - If it still fails, shows a calm reassuring screen and NEVER deletes your family tree.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, retrying: false };
  private retryTimer: number | null = null;

  static getDerivedStateFromError(): State {
    const retries = getRetries();
    return { hasError: true, retrying: retries < MAX_RETRIES };
  }

  componentDidCatch(error: Error): void {
    // Keep family data completely private; store only an anonymous error summary for optional reporting.
    recordCrashReport(error);
    const retries = getRetries();
    if (retries < MAX_RETRIES) {
      setRetries(retries + 1);
      this.retryTimer = window.setTimeout(() => {
        this.setState({ hasError: false, retrying: false });
      }, 650);
    }
  }

  componentDidMount(): void {
    // Reset retry counter after the app renders smoothly for a few seconds.
    window.setTimeout(() => setRetries(0), 5000);
  }

  componentWillUnmount(): void {
    if (this.retryTimer) window.clearTimeout(this.retryTimer);
  }

  handleSafeRefresh = async () => {
    setRetries(0);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  handleResetView = () => {
    setRetries(0);
    try {
      window.localStorage.removeItem('family_tree_v1_last_selected');
    } catch {
      // ignore
    }
    this.setState({ hasError: false, retrying: false });
  };

  render() {
    if (this.state.retrying) {
      return (
        <main className="min-h-screen dot-canvas text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-xs w-full bg-white border border-[#E5E5E0] rounded-3xl p-7 text-center shadow-lg space-y-3">
            <RefreshCw className="w-6 h-6 text-[#14532D] mx-auto animate-spin" />
            <p className="text-sm font-medium text-[#1C1917]">Just a moment…</p>
            <p className="text-xs text-[#66635E]">Reopening your view safely.</p>
          </div>
        </main>
      );
    }

    if (this.state.hasError) {
      return (
        <main className="min-h-screen dot-canvas text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-white border border-[#E5E5E0] rounded-3xl p-7 text-center shadow-xl space-y-4">
            <p className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#14532D] font-display text-lg font-semibold mx-auto">
              AP
            </p>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-semibold text-[#1C1917]">
                We&rsquo;re having a problem updating
              </h1>
              <p className="text-sm text-[#57544F] leading-relaxed">
                Please hold on until the next update — your family tree is safe on this device.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => void this.handleSafeRefresh()}
                className="w-full min-h-[44px] px-5 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh app
              </button>
              <button
                type="button"
                onClick={() => {
                  const report = loadPendingCrashReport();
                  const body = report ? formatCrashReportBody(report, 'ApnaParivar') : 'App hit a screen error.';
                  clearPendingCrashReport();
                  openFeedbackEmail('bug', body);
                }}
                className="w-full min-h-[42px] px-5 rounded-xl border border-[#E5E5E0] bg-white text-[#44403C] text-xs font-semibold hover:bg-[#F7F7F5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Send bug report
              </button>
              <button
                type="button"
                onClick={this.handleResetView}
                className="w-full min-h-[42px] px-5 rounded-xl border border-[#E5E5E0] bg-white text-[#44403C] text-xs font-medium hover:bg-[#F7F7F5] cursor-pointer"
              >
                Reset view (keeps your tree)
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

/**
 * Installs global runtime error listeners and, if the previous session hit an unexpected crash,
 * shows one calm dismissible card on the next open offering a 1-tap anonymous bug report email.
 */
export function CrashRecoveryBanner({ appVersion }: { appVersion: string }) {
  const [report, setReport] = React.useState(() => loadPendingCrashReport());

  React.useEffect(() => installGlobalCrashListeners(), []);

  if (!report) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 md:left-auto md:bottom-20 md:right-4 z-50 md:max-w-sm no-print"
    >
      <div className="bg-white border border-[#E5C97B] rounded-2xl p-4 shadow-xl space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#1C1917]">
            Sorry — ApnaParivar hit a snag last time
          </p>
          <p className="text-[11.5px] text-[#57544F] leading-relaxed">
            Your family tree is safe. Want to email a quick anonymous note so we can fix it?
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              clearPendingCrashReport();
              setReport(null);
            }}
            className="min-h-[38px] px-3 rounded-xl border border-[#E5E5E0] bg-white hover:bg-[#F7F7F5] text-xs font-medium text-[#57544F] cursor-pointer"
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => {
              const body = formatCrashReportBody(report, appVersion);
              clearPendingCrashReport();
              setReport(null);
              openFeedbackEmail('bug', body);
            }}
            className="min-h-[38px] px-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            Send report
          </button>
        </div>
      </div>
    </div>
  );
}
