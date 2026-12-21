import React from 'react';
import { RefreshCw } from 'lucide-react';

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

  componentDidCatch(): void {
    // Keep family data private; avoid logging records to console.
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
                Something is a little off
              </h1>
              <p className="text-sm text-[#57544F] leading-relaxed">
                Don&rsquo;t worry — we&rsquo;re working on it. Your family tree is still safely saved on this device.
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
