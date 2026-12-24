import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';

type FestivalKind = 'christmas' | 'newyear' | 'diwali' | 'holi' | 'eid' | 'independence';

interface ActiveFestival {
  id: string;
  kind: FestivalKind;
  greeting: string;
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
      accent: '#1E4E6E',
      bg: 'rgba(240, 248, 255, 0.94)',
      border: '#C8DCEA',
    };
  }
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) {
    const nyYear = m === 12 ? y + 1 : y;
    return {
      id: `newyear-${nyYear}`,
      kind: 'newyear',
      greeting: `Happy New Year ${nyYear}`,
      accent: '#92400E',
      bg: 'rgba(255, 252, 240, 0.94)',
      border: '#E9D393',
    };
  }
  if (m === 8 && d >= 14 && d <= 16) {
    return {
      id: `independence-${y}`,
      kind: 'independence',
      greeting: 'Happy Independence Day',
      accent: '#14532D',
      bg: 'rgba(246, 251, 247, 0.94)',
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
      accent: '#9A3412',
      bg: 'rgba(255, 248, 235, 0.94)',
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
      accent: '#86198F',
      bg: 'rgba(253, 244, 255, 0.94)',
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
      accent: '#14532D',
      bg: 'rgba(242, 249, 245, 0.94)',
      border: '#BFE0CC',
    };
  }

  return null;
}

const DISMISS_KEY = 'family_tree_v1_festival_dismissed';

interface ParticleSpec {
  left: string;
  size: number;
  delay: string;
  duration: string;
  opacity: number;
  color: string;
  drift: string;
}

function buildParticles(kind: FestivalKind): ParticleSpec[] {
  const palette: Record<FestivalKind, string[]> = {
    christmas: ['#8EB2C9', '#A8C7DB', '#DCEAF4', '#FFFFFF'],
    newyear: ['#D97706', '#EAB308', '#14532D', '#F59E0B'],
    diwali: ['#EA580C', '#F59E0B', '#FCD34D', '#D97706'],
    holi: ['#EC4899', '#8B5CF6', '#F59E0B', '#10B981'],
    eid: ['#D97706', '#F59E0B', '#14532D', '#C2A14D'],
    independence: ['#EA580C', '#16A34A', '#94A3B8', '#14532D'],
  };
  const colors = palette[kind];
  const count = 16;
  return Array.from({ length: count }, (_, i) => {
    const leftPct = ((i * 37 + 11) % 94) + 3;
    const size = kind === 'christmas' ? 5 + (i % 4) * 2 : 4 + (i % 3) * 2;
    const delay = `${((i * 0.7) % 6).toFixed(1)}s`;
    const duration = `${(kind === 'christmas' ? 8 : 6.5) + (i % 5) * 1.4}s`;
    const opacity = kind === 'christmas' ? 0.55 + (i % 3) * 0.14 : 0.48 + (i % 3) * 0.12;
    const drift = `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 6)}px`;
    return {
      left: `${leftPct}%`,
      size,
      delay,
      duration,
      opacity,
      color: colors[i % colors.length],
      drift,
    };
  });
}

/**
 * Calm, lightweight, pointer-events-none seasonal overlay.
 * Automatically activates ONLY during a festival's 3-day window and can be dismissed with one tap.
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
      {/* Subtle non-blocking particle veil */}
      <div className="fixed inset-0 z-[5] overflow-hidden pointer-events-none">
        {particles.map((p, idx) => (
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
              border: festival.kind === 'christmas' ? '1px solid rgba(255,255,255,0.85)' : undefined,
              boxShadow:
                festival.kind === 'diwali' || festival.kind === 'newyear'
                  ? `0 0 8px ${p.color}`
                  : undefined,
              ['--drift-x' as string]: p.drift,
            }}
          />
        ))}
      </div>

      {/* Tiny quiet dismissible greeting chip */}
      <div className="fixed top-[68px] md:top-[72px] left-1/2 -translate-x-1/2 z-[18] pointer-events-auto">
        <div
          className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full shadow-2xs text-[11px] font-semibold backdrop-blur-sm"
          style={{
            backgroundColor: festival.bg,
            border: `1px solid ${festival.border}`,
            color: festival.accent,
          }}
        >
          <span>
            {festival.kind === 'christmas'
              ? '❄ '
              : festival.kind === 'newyear'
                ? '✦ '
                : festival.kind === 'diwali'
                  ? '✦ '
                  : ''}
            {festival.greeting}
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
