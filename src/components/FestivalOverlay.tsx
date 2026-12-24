import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';

type FestivalKind = 'christmas' | 'newyear' | 'diwali' | 'holi' | 'eid' | 'independence';

interface ActiveFestival {
  id: string;
  kind: FestivalKind;
  greeting: string;
  symbol: string;
  accent: string;
  bg: string;
  border: string;
}

/**
 * Returns a festival ONLY during its exact 3-day window:
 * day before, festival day, and day after.
 * E.g. Christmas = Dec 24, 25, 26 · New Year = Dec 31, Jan 1, Jan 2.
 */
function getActiveFestival(now: Date): ActiveFestival | null {
  const y = now.getFullYear();
  const m = now.getMonth() + 1; // 1–12
  const d = now.getDate(); // 1–31

  // Fixed-date 3-day windows
  if (m === 12 && d >= 24 && d <= 26) {
    return {
      id: `christmas-${y}`,
      kind: 'christmas',
      greeting: 'Merry Christmas',
      symbol: '❄',
      accent: '#1E4E6E',
      bg: 'rgba(240, 248, 255, 0.96)',
      border: '#B8D4E8',
    };
  }
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) {
    const nyYear = m === 12 ? y + 1 : y;
    return {
      id: `newyear-${nyYear}`,
      kind: 'newyear',
      greeting: `Happy New Year ${nyYear}`,
      symbol: '✦',
      accent: '#92400E',
      bg: 'rgba(255, 252, 240, 0.96)',
      border: '#E9D393',
    };
  }
  if (m === 8 && d >= 14 && d <= 16) {
    return {
      id: `independence-${y}`,
      kind: 'independence',
      greeting: 'Happy Independence Day',
      symbol: '●',
      accent: '#14532D',
      bg: 'rgba(246, 251, 247, 0.96)',
      border: '#CBE0D1',
    };
  }

  // Approximate 3-day windows for major lunar festivals (2025–2028)
  const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const diwaliWindows: Array<[string, string]> = [
    ['2025-10-19', '2025-10-21'],
    ['2026-11-07', '2026-11-09'],
    ['2027-10-28', '2027-10-30'],
    ['2028-10-16', '2028-10-18'],
  ];
  if (diwaliWindows.some(([start, end]) => key >= start && key <= end)) {
    return {
      id: `diwali-${y}`,
      kind: 'diwali',
      greeting: 'Happy Diwali',
      symbol: '✦',
      accent: '#9A3412',
      bg: 'rgba(255, 248, 235, 0.96)',
      border: '#F2C98A',
    };
  }

  const holiWindows: Array<[string, string]> = [
    ['2026-03-03', '2026-03-05'],
    ['2027-03-21', '2027-03-23'],
    ['2028-03-10', '2028-03-12'],
  ];
  if (holiWindows.some(([start, end]) => key >= start && key <= end)) {
    return {
      id: `holi-${y}`,
      kind: 'holi',
      greeting: 'Happy Holi',
      symbol: '●',
      accent: '#86198F',
      bg: 'rgba(253, 244, 255, 0.96)',
      border: '#E9C6EE',
    };
  }

  const eidWindows: Array<[string, string]> = [
    ['2026-03-19', '2026-03-21'],
    ['2027-03-09', '2027-03-11'],
    ['2028-02-26', '2028-02-28'],
  ];
  if (eidWindows.some(([start, end]) => key >= start && key <= end)) {
    return {
      id: `eid-${y}`,
      kind: 'eid',
      greeting: 'Eid Mubarak',
      symbol: '☾',
      accent: '#14532D',
      bg: 'rgba(242, 249, 245, 0.96)',
      border: '#BFE0CC',
    };
  }

  return null;
}

const DISMISS_KEY = 'family_tree_v1_festival_dismissed';

interface ParticleSpec {
  left: string;
  staticTop: string;
  size: number;
  delay: string;
  duration: string;
  opacity: number;
  color: string;
  drift: string;
  glyph: string | null;
}

function buildParticles(kind: FestivalKind): ParticleSpec[] {
  const palette: Record<FestivalKind, string[]> = {
    christmas: ['#5B92B8', '#74A9CC', '#4A82A8', '#8EBBD9'],
    newyear: ['#D97706', '#CA8A04', '#14532D', '#B45309'],
    diwali: ['#EA580C', '#D97706', '#F59E0B', '#C2410C'],
    holi: ['#DB2777', '#7C3AED', '#D97706', '#059669'],
    eid: ['#B45309', '#D97706', '#14532D', '#A16207'],
    independence: ['#EA580C', '#16A34A', '#64748B', '#14532D'],
  };
  const colors = palette[kind];
  const count = 20;
  return Array.from({ length: count }, (_, i) => {
    const leftPct = ((i * 29 + 7) % 92) + 4;
    const staticTopPct = ((i * 19 + 12) % 78) + 10;
    const isSnow = kind === 'christmas';
    const isSpark = kind === 'newyear' || kind === 'diwali';
    const size = isSnow ? 11 + (i % 4) * 3 : isSpark ? 9 + (i % 3) * 3 : 6 + (i % 3) * 2;
    // Negative delay starts particles already spread nicely across the screen on first paint!
    const delay = `-${((i * 1.1) % 9).toFixed(1)}s`;
    const duration = `${(isSnow ? 9 : 7) + (i % 5) * 1.6}s`;
    const opacity = isSnow ? 0.58 + (i % 3) * 0.14 : 0.5 + (i % 3) * 0.12;
    const drift = `${(i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 8)}px`;
    const glyph = isSnow
      ? i % 3 === 0
        ? '❅'
        : '❄'
      : isSpark
        ? '✦'
        : kind === 'eid' && i % 4 === 0
          ? '☾'
          : null;
    return {
      left: `${leftPct}%`,
      staticTop: `${staticTopPct}%`,
      size,
      delay,
      duration,
      opacity,
      color: colors[i % colors.length],
      drift,
      glyph,
    };
  });
}

/**
 * Calm, lightweight, pointer-events-none seasonal overlay.
 * Layers cleanly ABOVE the family tree canvas (z-[28]) and BELOW floating UI bars/modals,
 * so gentle snowflakes/sparkles are clearly visible without blocking a single tap.
 */
export function FestivalOverlay() {
  const festival = useMemo(() => getActiveFestival(new Date()), []);
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });

  const particles = useMemo(
    () => (festival ? buildParticles(festival.kind) : []),
    [festival]
  );

  if (!festival || dismissedId === festival.id) return null;

  const isRising = festival.kind === 'diwali' || festival.kind === 'newyear' || festival.kind === 'eid';

  const handleDismiss = () => {
    setDismissedId(festival.id);
    try {
      localStorage.setItem(DISMISS_KEY, festival.id);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="no-print" aria-hidden="true">
      {/* Non-blocking particle veil above tree cards, below UI bars & modals */}
      <div className="fixed inset-0 z-[28] overflow-hidden pointer-events-none">
        {particles.map((p, idx) =>
          p.glyph ? (
            <span
              key={idx}
              className={isRising ? 'festival-rise-glyph' : 'festival-fall-glyph'}
              style={{
                left: p.left,
                fontSize: `${p.size}px`,
                lineHeight: 1,
                color: p.color,
                opacity: p.opacity,
                animationDelay: p.delay,
                animationDuration: p.duration,
                textShadow: '0 1px 2px rgba(255,255,255,0.85)',
                ['--drift-x' as string]: p.drift,
                ['--static-top' as string]: p.staticTop,
              }}
            >
              {p.glyph}
            </span>
          ) : (
            <span
              key={idx}
              className={isRising ? 'festival-rise' : 'festival-fall'}
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                opacity: p.opacity,
                animationDelay: p.delay,
                animationDuration: p.duration,
                boxShadow:
                  festival.kind === 'diwali' || festival.kind === 'newyear'
                    ? `0 0 8px ${p.color}`
                    : undefined,
                ['--drift-x' as string]: p.drift,
              }}
            />
          )
        )}
      </div>

      {/* Quiet dismissible greeting tucked clear of the Search bar and Family Tree title */}
      <div className="fixed bottom-[76px] right-3 md:bottom-[68px] md:left-4 md:right-auto z-[29] pointer-events-auto">
        <div
          className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full shadow-sm text-[11px] font-semibold backdrop-blur-sm"
          style={{
            backgroundColor: festival.bg,
            border: `1px solid ${festival.border}`,
            color: festival.accent,
          }}
        >
          <span>
            {festival.symbol} {festival.greeting}
          </span>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hide seasonal greeting"
            className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
