import { useEffect, useState } from 'react';
import { RefreshCw, X, Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAUpdateBanner() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState(false);

  useEffect(() => {
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onInstall);

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('./sw.js')
        .then((reg) => {
          if (reg.waiting) setWaitingWorker(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(newWorker);
              }
            });
          });
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  };

  const triggerInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    setInstallEvent(null);
  };

  if (!waitingWorker && !installEvent) return null;
  if (waitingWorker && dismissedUpdate && !installEvent) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 max-w-xs no-print smooth-500">
      {waitingWorker && !dismissedUpdate && (
        <div className="bg-[#1C1917] text-[#FBF9F5] rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3">
          <span className="text-xs leading-snug">Update ready — apply when you finish typing.</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={applyUpdate}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#14532D] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Update
            </button>
            <button
              type="button"
              onClick={() => setDismissedUpdate(true)}
              aria-label="Dismiss update message"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[#A8A29E] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {installEvent && (
        <button
          type="button"
          onClick={triggerInstall}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E4DDD1] shadow-md text-xs font-medium text-[#1C1917] hover:bg-[#F4F0E8] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#14532D]" />
          Install ApnaParivar
        </button>
      )}
    </div>
  );
}
