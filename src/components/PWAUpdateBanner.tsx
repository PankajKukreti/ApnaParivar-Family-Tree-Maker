import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { ApnaParivarLogo } from './ApnaParivarLogo';

declare const __APP_BUILD_ID__: string | undefined;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAUpdateBannerProps {
  /** Notifies parent when the browser can install the app */
  onInstallAvailabilityChange?: (triggerInstall: (() => void) | null) => void;
}

const LOCAL_BUILD_ID = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : '';
const LAST_SEEN_BUILD_KEY = 'apnaparivar_last_build_id';
const UPDATE_ATTEMPTS_KEY = 'apnaparivar_update_attempts';
const MAX_RELOAD_ATTEMPTS = 2;
const RELOAD_WINDOW_MS = 60_000;

/** Clears ONLY code/UI caches (Cache Storage + old service workers). NEVER touches saved family trees or preferences! */
async function clearAllCodeCaches(unregisterWorkers = false): Promise<void> {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if (unregisterWorkers && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore storage/SW errors
  }
}

function readReloadAttempts(): number[] {
  try {
    const raw = window.sessionStorage.getItem(UPDATE_ATTEMPTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    const now = Date.now();
    return Array.isArray(parsed) ? parsed.filter((ts) => now - ts < RELOAD_WINDOW_MS) : [];
  } catch {
    return [];
  }
}

function recordReloadAttempt(): boolean {
  const recent = readReloadAttempts();
  if (recent.length >= MAX_RELOAD_ATTEMPTS) {
    return false;
  }
  try {
    window.sessionStorage.setItem(UPDATE_ATTEMPTS_KEY, JSON.stringify([...recent, Date.now()]));
  } catch {
    // ignore
  }
  return true;
}

export function isUpdateLoopDetected(): boolean {
  return readReloadAttempts().length >= MAX_RELOAD_ATTEMPTS;
}

/** Safe manual cache refresh: updates only code cache, NEVER touches saved family trees or preferences */
export async function checkForAppUpdate(): Promise<'updated' | 'latest' | 'offline'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg?.update();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'latest';
    }
    const data = (await res.json()) as { buildId?: string };
    const hasNew = Boolean(LOCAL_BUILD_ID && data.buildId && data.buildId !== LOCAL_BUILD_ID);
    if (hasNew) {
      if (!recordReloadAttempt()) {
        window.dispatchEvent(new CustomEvent('apnaparivar-update-loop'));
        return 'latest';
      }
      window.dispatchEvent(new CustomEvent('apnaparivar-updating'));
      await clearAllCodeCaches(true);
      window.setTimeout(() => window.location.reload(), 1750);
      return 'updated';
    }
    return 'latest';
  } catch {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'latest';
  }
}

export function PWAUpdateBanner({ onInstallAvailabilityChange }: PWAUpdateBannerProps) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateFailedLoop, setUpdateFailedLoop] = useState(() => isUpdateLoopDetected());

  const checkVersionStamp = useCallback(async () => {
    if (!import.meta.env.PROD || !LOCAL_BUILD_ID) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { buildId?: string; version?: string };
      if (data.buildId && data.buildId !== LOCAL_BUILD_ID) {
        if (isUpdateLoopDetected()) {
          setUpdateFailedLoop(true);
          return;
        }
        setRemoteVersion(data.version || 'latest');
        setDismissedUpdate(false);
      }
    } catch {
      // Offline — stay quiet
    }
  }, []);

  useEffect(() => {
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onUpdateLoop = () => {
      setUpdating(false);
      setUpdateFailedLoop(true);
      setDismissedUpdate(false);
    };
    const onUpdating = () => {
      setUpdating(true);
    };
    window.addEventListener('beforeinstallprompt', onInstall);
    window.addEventListener('apnaparivar-update-loop', onUpdateLoop);
    window.addEventListener('apnaparivar-updating', onUpdating);

    // On first launch after any new build, wipe stale UI caches automatically (never touches family data).
    if (import.meta.env.PROD && LOCAL_BUILD_ID) {
      try {
        const prevBuild = window.localStorage.getItem(LAST_SEEN_BUILD_KEY);
        if (prevBuild !== LOCAL_BUILD_ID) {
          window.localStorage.setItem(LAST_SEEN_BUILD_KEY, LOCAL_BUILD_ID);
          if (prevBuild) {
            void clearAllCodeCaches(false);
          }
        }
      } catch {
        // ignore
      }
    }

    let regRef: ServiceWorkerRegistration | null = null;
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('./sw.js')
        .then((reg) => {
          regRef = reg;
          if (reg.waiting) setWaitingWorker(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                if (isUpdateLoopDetected()) {
                  setUpdateFailedLoop(true);
                } else {
                  setWaitingWorker(newWorker);
                  setDismissedUpdate(false);
                }
              }
            });
          });
        })
        .catch(() => undefined);
    }

    void checkVersionStamp();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkVersionStamp();
        void regRef?.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    // Clear attempt guard after the app settles smoothly for 25 seconds without looping
    const settleTimer = window.setTimeout(() => {
      if (!updateFailedLoop) {
        try {
          window.sessionStorage.removeItem(UPDATE_ATTEMPTS_KEY);
        } catch {
          // ignore
        }
      }
    }, 25_000);

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall);
      window.removeEventListener('apnaparivar-update-loop', onUpdateLoop);
      window.removeEventListener('apnaparivar-updating', onUpdating);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearTimeout(settleTimer);
    };
  }, [checkVersionStamp, updateFailedLoop]);

  useEffect(() => {
    if (!onInstallAvailabilityChange) return;
    if (!installEvent) {
      onInstallAvailabilityChange(null);
      return;
    }
    onInstallAvailabilityChange(() => {
      void (async () => {
        await installEvent.prompt();
        setInstallEvent(null);
      })();
    });
  }, [installEvent, onInstallAvailabilityChange]);

  const applyUpdate = async () => {
    if (!recordReloadAttempt()) {
      setUpdating(false);
      setUpdateFailedLoop(true);
      setDismissedUpdate(false);
      return;
    }
    setUpdating(true);
    try {
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      }
      await clearAllCodeCaches(true);
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      window.location.reload();
    }, 1750);
  };

  if (updating) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-[100] bg-[#F7F7F5] flex items-center justify-center p-6 no-print"
      >
        <div className="w-full max-w-xs bg-white border border-[#E5E5E0] rounded-3xl p-8 shadow-2xl text-center space-y-5">
          <div className="flex justify-center">
            <ApnaParivarLogo />
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-lg font-semibold text-[#1C1917]">
              Updating ApnaParivar…
            </p>
            <p className="text-xs text-[#66635E] leading-relaxed">
              Installing the latest version. Your family tree stays completely safe.
            </p>
          </div>
          <div className="h-2 w-full rounded-full bg-[#EFECE6] overflow-hidden">
            <div className="h-full rounded-full bg-[#14532D] update-bar-fill" />
          </div>
        </div>
      </div>
    );
  }

  if (updateFailedLoop && !dismissedUpdate) {
    return (
      <div
        role="alert"
        className="fixed bottom-20 left-4 right-4 md:left-auto md:bottom-20 md:right-4 z-50 flex flex-col items-center md:items-end gap-2 md:max-w-sm no-print pointer-events-none"
      >
        <div className="pointer-events-auto bg-[#7F1D1D] text-[#FEF2F2] rounded-2xl px-4 py-3.5 shadow-xl flex items-start justify-between gap-3 w-full">
          <p className="text-xs leading-relaxed">
            We&rsquo;re having a problem updating right now. Please hold on until the next update — your family tree is safe.
          </p>
          <button
            type="button"
            onClick={() => setDismissedUpdate(true)}
            aria-label="Close message"
            className="min-w-[28px] min-h-[28px] flex items-center justify-center text-[#FECACA] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const updateReady = Boolean(waitingWorker || remoteVersion);
  if (!updateReady || dismissedUpdate) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 md:left-auto md:bottom-20 md:right-4 z-50 flex flex-col items-center md:items-end gap-2 md:max-w-xs no-print pointer-events-none">
      <div className="pointer-events-auto bg-[#1C1917] text-[#FBF9F5] rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 w-full max-w-sm">
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-snug">
            New version ready{remoteVersion && remoteVersion !== 'latest' ? ` (${remoteVersion.split(' · ')[0]})` : ''}
          </p>
          <p className="text-[11px] text-[#CFCBC4] leading-snug">
            Tap when you&rsquo;re done editing.
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void applyUpdate()}
            className="min-h-[36px] px-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Update now
          </button>
          <button
            type="button"
            onClick={() => setDismissedUpdate(true)}
            aria-label="Later"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[#A8A29E] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
