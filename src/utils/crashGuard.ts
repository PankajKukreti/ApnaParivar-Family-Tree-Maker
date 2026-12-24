/**
 * Lightweight, privacy-safe crash & device helper.
 * Stores ONLY anonymous technical details (never family names, emails, or tree data).
 */

export interface PendingCrashReport {
  message: string;
  at: string;
  device: string;
  network: string;
  screen: string;
}

const CRASH_REPORT_KEY = 'apnaparivar_pending_crash';

interface NavigatorWithNet extends Navigator {
  connection?: { effectiveType?: string; saveData?: boolean; downlink?: number };
  deviceMemory?: number;
}

export function getConnectionInfo(): { label: string; isSlow: boolean; isOffline: boolean; splashMs: number } {
  if (typeof navigator === 'undefined') {
    return { label: 'unknown', isSlow: false, isOffline: false, splashMs: 1200 };
  }
  const nav = navigator as NavigatorWithNet;
  if (nav.onLine === false) {
    return { label: 'offline', isSlow: true, isOffline: true, splashMs: 1900 };
  }
  const eff = nav.connection?.effectiveType || '';
  const saveData = Boolean(nav.connection?.saveData);
  const lowRam = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2;

  if (eff === 'slow-2g' || eff === '2g' || saveData) {
    return { label: eff || 'save-data', isSlow: true, isOffline: false, splashMs: 2500 };
  }
  if (eff === '3g' || lowRam) {
    return { label: eff || 'low-mem', isSlow: false, isOffline: false, splashMs: 1750 };
  }
  return { label: eff || 'fast', isSlow: false, isOffline: false, splashMs: 1150 };
}

function getDeviceSummary(): string {
  if (typeof window === 'undefined') return 'unknown';
  const w = window.innerWidth;
  const kind = w < 768 ? 'Phone' : w < 1024 ? 'Tablet' : 'Desktop';
  return `${kind} (${w}x${window.innerHeight})`;
}

/** Records a short anonymous crash note so the next launch can offer a 1-tap bug report email. */
export function recordCrashReport(rawError: unknown): void {
  try {
    const rawMsg =
      rawError instanceof Error
        ? rawError.message
        : typeof rawError === 'string'
          ? rawError
          : 'Unexpected app error';
    const clean = rawMsg.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').slice(0, 140).trim();
    if (!clean || /ResizeObserver loop|Script error\.?$/i.test(clean)) return;

    const net = getConnectionInfo();
    const report: PendingCrashReport = {
      message: clean,
      at: new Date().toLocaleString(),
      device: getDeviceSummary(),
      network: net.label,
      screen: typeof window !== 'undefined' ? window.location.pathname : '/',
    };
    window.localStorage.setItem(CRASH_REPORT_KEY, JSON.stringify(report));
  } catch {
    // Never let diagnostics throw
  }
}

export function loadPendingCrashReport(): PendingCrashReport | null {
  try {
    const raw = window.localStorage.getItem(CRASH_REPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingCrashReport>;
    if (!parsed || typeof parsed.message !== 'string') return null;
    return {
      message: parsed.message,
      at: parsed.at || '',
      device: parsed.device || 'unknown',
      network: parsed.network || 'unknown',
      screen: parsed.screen || '/',
    };
  } catch {
    return null;
  }
}

export function clearPendingCrashReport(): void {
  try {
    window.localStorage.removeItem(CRASH_REPORT_KEY);
  } catch {
    // ignore
  }
}

export function formatCrashReportBody(report: PendingCrashReport, appVersion: string): string {
  return [
    `Version: ${appVersion}`,
    `Device: ${report.device}`,
    `Connection: ${report.network}`,
    `When: ${report.at}`,
    `Problem: ${report.message}`,
    '',
    '(No family tree data or personal names were included.)',
  ].join('\n');
}

/** Installs global non-blocking listeners to capture unexpected runtime issues quietly. */
export function installGlobalCrashListeners(): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const onError = (e: ErrorEvent) => {
    const msg = e.message || e.error?.message || '';
    if (!msg || /ResizeObserver loop|Script error\.?$/i.test(msg)) return;
    recordCrashReport(e.error || msg);
  };

  const onUnhandled = (e: PromiseRejectionEvent) => {
    const reason = e.reason;
    const name = reason && typeof reason === 'object' ? String((reason as { name?: unknown }).name || '') : '';
    const msg =
      reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : '';
    if (name === 'AbortError' || /Failed to fetch|NetworkError|Load failed/i.test(msg)) return;
    if (msg) recordCrashReport(reason);
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onUnhandled);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onUnhandled);
  };
}
