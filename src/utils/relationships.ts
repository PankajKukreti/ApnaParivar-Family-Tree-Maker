import { FamilyTreeData, Person } from '../types/family';
import { getParentIds, getUnionsForPerson } from './lineage';

export interface RelationshipResult {
  title: string;
  explanation: string;
  pathNames: string[];
}

/**
 * Find the plain-English relationship between personA ("from") and personB ("target"),
 * e.g., "Ananya is Harish's Great-Granddaughter".
 */
export function describeRelationship(
  data: FamilyTreeData,
  fromId: string,
  toId: string
): RelationshipResult | null {
  const a = data.people[fromId];
  const b = data.people[toId];
  if (!a || !b) return null;
  if (fromId === toId) {
    return { title: 'Same person', explanation: `${a.name} is selected on both sides.`, pathNames: [a.name] };
  }

  // BFS across parent, child, and spouse edges to find shortest family path
  interface EdgeStep {
    id: string;
    via: 'parent' | 'child' | 'spouse';
  }
  const visited = new Set<string>([fromId]);
  const parentMap = new Map<string, { prev: string; via: EdgeStep['via'] }>();
  const queue: string[] = [fromId];

  const getNeighbors = (pid: string): EdgeStep[] => {
    const out: EdgeStep[] = [];
    for (const parentId of getParentIds(data, pid)) {
      if (data.people[parentId]) out.push({ id: parentId, via: 'parent' });
    }
    for (const u of getUnionsForPerson(data, pid)) {
      for (const sp of u.partnerIds) {
        if (sp !== pid && data.people[sp]) out.push({ id: sp, via: 'spouse' });
      }
      for (const cid of u.childrenIds) {
        if (data.people[cid]) out.push({ id: cid, via: 'child' });
      }
    }
    return out;
  };

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === toId) break;
    for (const nb of getNeighbors(cur)) {
      if (!visited.has(nb.id)) {
        visited.add(nb.id);
        parentMap.set(nb.id, { prev: cur, via: nb.via });
        queue.push(nb.id);
      }
    }
  }

  if (!visited.has(toId)) {
    return {
      title: 'Not yet linked',
      explanation: `${b.name} and ${a.name} are not connected by a family link yet.`,
      pathNames: [],
    };
  }

  const steps: EdgeStep['via'][] = [];
  const ids: string[] = [toId];
  let curr = toId;
  while (curr !== fromId) {
    const info = parentMap.get(curr)!;
    steps.unshift(info.via);
    ids.unshift(info.prev);
    curr = info.prev;
  }

  const pathNames = ids.map((id) => data.people[id]?.name || '');
  const male = b.gender === 'male';
  const upCount = steps.filter((s) => s === 'parent').length;
  const downCount = steps.filter((s) => s === 'child').length;
  const spouseCount = steps.filter((s) => s === 'spouse').length;
  const key = steps.join('-');

  let title = 'Relative';
  if (key === 'spouse') title = male ? 'Husband' : 'Wife';
  else if (key === 'parent') title = male ? 'Father' : 'Mother';
  else if (key === 'child') title = male ? 'Son' : 'Daughter';
  else if (key === 'parent-child') title = male ? 'Brother' : 'Sister';
  else if (key === 'parent-parent') title = male ? 'Grandfather' : 'Grandmother';
  else if (key === 'child-child') title = male ? 'Grandson' : 'Granddaughter';
  else if (key === 'parent-parent-parent') title = male ? 'Great-Grandfather' : 'Great-Grandmother';
  else if (key === 'child-child-child') title = male ? 'Great-Grandson' : 'Great-Granddaughter';
  else if (key === 'parent-parent-child') title = male ? 'Uncle' : 'Aunt';
  else if (key === 'parent-child-child') title = male ? 'Nephew' : 'Niece';
  else if (key === 'parent-parent-child-child') title = 'Cousin';
  else if (key === 'spouse-parent') title = male ? 'Father-in-law' : 'Mother-in-law';
  else if (key === 'child-spouse') title = male ? 'Son-in-law' : 'Daughter-in-law';
  else if (key === 'parent-child-spouse' || key === 'spouse-parent-child')
    title = male ? 'Brother-in-law' : 'Sister-in-law';
  else if (key === 'parent-parent-child-spouse') title = male ? 'Uncle (by marriage)' : 'Aunt (by marriage)';
  else if (spouseCount === 0 && upCount > 0 && downCount === 0) {
    title = `${'Great-'.repeat(Math.max(0, upCount - 2))}${male ? 'Grandfather' : 'Grandmother'}`;
  } else if (spouseCount === 0 && downCount > 0 && upCount === 0) {
    title = `${'Great-'.repeat(Math.max(0, downCount - 2))}${male ? 'Grandson' : 'Granddaughter'}`;
  } else if (upCount === downCount && spouseCount === 0) {
    title = `${upCount === 2 ? '' : 'Extended '}Cousin`;
  } else if (upCount > downCount) {
    title = male ? 'Elder Relative (Uncle/Granduncle)' : 'Elder Relative (Aunt/Grandaunt)';
  } else if (downCount > upCount) {
    title = male ? 'Younger Relative (Nephew/Grandnephew)' : 'Younger Relative (Niece/Grandniece)';
  } else {
    title = 'Extended Family';
  }

  return {
    title,
    explanation: `${b.name} is ${a.name}’s ${title}.`,
    pathNames,
  };
}

/** Concise label relative to a pinned "Me" person (e.g. "You", "Father", "Your grandfather"). */
export function getShortRelationLabel(
  data: FamilyTreeData,
  meId: string | null | undefined,
  targetId: string
): string {
  if (!meId || !data.people[meId] || !data.people[targetId]) return '';
  if (meId === targetId) return 'You';
  const res = describeRelationship(data, meId, targetId);
  if (!res || res.title === 'Not yet linked' || res.title === 'Extended Family') return '';
  if (res.title === 'Father' || res.title === 'Mother') return res.title;
  const clean = res.title.replace(/\s*\([^)]*\)/g, '').trim();
  if (!clean || clean === 'Relative') return '';
  return `Your ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
}

export interface FamilyDateEvent {
  person: Person;
  type: 'birthday' | 'remembrance';
  month: number; // 0-11
  day: number;
  yearText: string;
  label: string;
  isThisMonth: boolean;
  daysAway: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseMonthDay(raw?: string): { month: number; day: number; year: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  // Match YYYY-MM-DD or YYYY/MM/DD
  const iso = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const m = Number(iso[2]) - 1;
    const d = Number(iso[3]);
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) return { month: m, day: d, year: iso[1] };
  }
  // Match DD-MM-YYYY or DD/MM/YYYY
  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]) - 1;
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) return { month: m, day: d, year: dmy[3] };
  }
  // Match "14 Aug 1985" or "Aug 14"
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && !/^\d{4}$/.test(trimmed)) {
    return {
      month: parsed.getMonth(),
      day: parsed.getDate(),
      year: /\d{4}/.test(trimmed) ? String(parsed.getFullYear()) : '',
    };
  }
  return null;
}

export function getUpcomingFamilyDates(data: FamilyTreeData): FamilyDateEvent[] {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const events: FamilyDateEvent[] = [];

  for (const person of Object.values(data.people)) {
    const b = parseMonthDay(person.birthDate);
    if (b) {
      let nextDate = new Date(now.getFullYear(), b.month, b.day);
      if (nextDate.getTime() < todayMidnight) {
        nextDate = new Date(now.getFullYear() + 1, b.month, b.day);
      }
      const daysAway = Math.round((nextDate.getTime() - todayMidnight) / 86400000);
      events.push({
        person,
        type: person.isLate ? 'remembrance' : 'birthday',
        month: b.month,
        day: b.day,
        yearText: b.year,
        label: `${b.day} ${MONTH_NAMES[b.month]}`,
        isThisMonth: b.month === now.getMonth(),
        daysAway,
      });
    }
  }

  return events.sort((a, b) => a.daysAway - b.daysAway);
}
