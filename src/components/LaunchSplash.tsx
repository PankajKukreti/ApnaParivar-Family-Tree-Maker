import React, { useEffect, useMemo, useState } from 'react';
import { getConnectionInfo } from '../utils/crashGuard';

/**
 * Smart branded launch screen that adapts automatically to device & internet speed:
 * - Fast Wi-Fi / 4G: smooth ~1.1s welcome
 * - 3G / lower-memory phone: calm ~1.7s welcome
 * - Slow 2G / Save Data / Offline: stays up smoothly until ready (max ~2.5s) with an honest status line
 */
export function LaunchSplash() {
  const net = useMemo(() => getConnectionInfo(), []);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const start = Date.now();
    let fadeTimer: number | null = null;
    let doneTimer: number | null = null;

    const finish = () => {
      const elapsed = Date.now() - start;
      const waitMs = Math.max(0, net.splashMs - elapsed);
      fadeTimer = window.setTimeout(() => setFading(true), waitMs);
      doneTimer = window.setTimeout(() => setDone(true), waitMs + 420);
    };

    if (document.readyState === 'complete') {
      finish();
    } else {
      window.addEventListener('load', finish, { once: true });
      // Safety cap so slow assets never trap the user on the loading screen
      doneTimer = window.setTimeout(() => {
        setFading(true);
        window.setTimeout(() => setDone(true), 420);
      }, net.splashMs + 900);
    }

    return () => {
      window.removeEventListener('load', finish);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [net.splashMs]);

  if (done) return null;

  const statusLine = net.isOffline
    ? 'Offline — opening your saved tree…'
    : net.isSlow
      ? 'Slow connection — loading calmly…'
      : 'Setting up your family tree…';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading ApnaParivar: Family Tree Maker"
      className={`fixed inset-0 z-[110] bg-[#F7F7F5] flex flex-col items-center justify-center px-6 text-center transition-opacity duration-400 ease-out no-print ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-5 w-full max-w-xs">
        {/* Brand icon + name + clear tagline */}
        <div className="flex flex-col items-center gap-2.5">
          <img
            src="./icon.svg"
            alt=""
            width={64}
            height={64}
            className="w-16 h-16 rounded-2xl shadow-md ring-1 ring-black/5"
          />
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1C1917] leading-tight">
              ApnaParivar
            </h1>
            <p className="text-sm font-medium text-[#14532D] mt-0.5 tracking-wide">
              Family Tree Maker
            </p>
          </div>
        </div>

        {/* Calm family-tree skeleton preview */}
        <div className="flex flex-col items-center gap-3 w-full pt-1" aria-hidden="true">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-2xl skeleton-shimmer" />
            <div className="w-4 h-0.5 rounded-full skeleton-shimmer" />
            <div className="w-16 h-16 rounded-2xl skeleton-shimmer" />
          </div>
          <div className="w-28 h-0.5 rounded-full skeleton-shimmer" />
          <div className="flex items-center gap-2.5">
            <div className="w-14 h-14 rounded-2xl skeleton-shimmer" />
            <div className="w-14 h-14 rounded-2xl skeleton-shimmer" />
            <div className="w-14 h-14 rounded-2xl skeleton-shimmer" />
          </div>
        </div>

        {/* Adaptive loading bar matching detected connection speed */}
        <div className="w-full space-y-2 pt-1">
          <div className="h-1.5 w-full rounded-full bg-[#E5E3DD] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#14532D] splash-bar-fill"
              style={{ animationDuration: `${net.splashMs}ms` }}
            />
          </div>
          <p className="text-xs text-[#66635E]">{statusLine}</p>
        </div>
      </div>
    </div>
  );
}
