import { FamilyTreeData, Person, Union } from '../types/family';

// Compact vertical card geometry inspired by the pastel branch reference
// Card sizes switch between normal (with photo) and "Names only" compact cards
export let CARD_WIDTH = 148;
export let CARD_HEIGHT = 152;
export let SPOUSE_GAP = 22;
export let PREV_SPOUSE_EXTRA_GAP = 22;
export let SIBLING_GAP = 32;
export let COUPLE_PAD = 8;
export let GEN_ROW_HEIGHT = 226;
export let COMPACT_CARDS = false;
export let HORIZONTAL_PHOTO_CARDS = false;

/**
 * Switch card geometry between:
 * - Names only (112x56 compact chips)
 * - Big family + With photos (152x64 horizontal chips — half the vertical height!)
 * - Small family + With photos (148x152 classic vertical portrait cards)
 */
export function setCompactCards(on: boolean, horizontalPhoto = false): void {
  COMPACT_CARDS = on;
  HORIZONTAL_PHOTO_CARDS = !on && horizontalPhoto;
  const tight = on || HORIZONTAL_PHOTO_CARDS;
  CARD_WIDTH = on ? 112 : HORIZONTAL_PHOTO_CARDS ? 152 : 148;
  CARD_HEIGHT = on ? 56 : HORIZONTAL_PHOTO_CARDS ? 64 : 152;
  GEN_ROW_HEIGHT = on ? 104 : HORIZONTAL_PHOTO_CARDS ? 112 : 226;
  SPOUSE_GAP = on ? 10 : HORIZONTAL_PHOTO_CARDS ? 12 : 22;
  PREV_SPOUSE_EXTRA_GAP = tight ? 30 : 22; // room for the "Prev / 2nd" labels and +
  SIBLING_GAP = on ? 12 : HORIZONTAL_PHOTO_CARDS ? 14 : 32;
  COUPLE_PAD = tight ? 4 : 8;
}

/** Big families (60+ people) get compact names-only chips and wrapped rows */
export const BIG_FAMILY_SIZE = 60;
export const CANVAS_PAD_X = 248; // comfortable room on left so 1st/2nd/3rd/4th Gen never clips
export const CANVAS_PAD_TOP = 132; // space above root for editable family ribbon
export const CANVAS_PAD_BOTTOM = 110;

// Soft branch color themes (root = gold; each child branch gets its own distinct pastel)
export interface BranchTheme {
  id: string;
  cardBg: string;
  cardBorder: string;
  capsuleBg: string;
  badgeBg: string;
  badgeText: string;
}

export const ROOT_THEME: BranchTheme = {
  id: 'gold',
  cardBg: '#FDFBF4',
  cardBorder: '#E6DFC9',
  capsuleBg: 'rgba(246, 240, 222, 0.55)',
  badgeBg: '#44403C',
  badgeText: '#FFFFFF',
};

export const IN_LAW_THEME: BranchTheme = {
  id: 'sand',
  cardBg: '#FAF9F7',
  cardBorder: '#E4E1DC',
  capsuleBg: 'rgba(238, 236, 231, 0.52)',
  badgeBg: '#57534E',
  badgeText: '#FFFFFF',
};

export const BRANCH_THEMES: BranchTheme[] = [
  {
    id: 'blue',
    cardBg: '#F6F9FC',
    cardBorder: '#D8E3EE',
    capsuleBg: 'rgba(229, 238, 247, 0.42)',
    badgeBg: '#334155',
    badgeText: '#FFFFFF',
  },
  {
    id: 'green',
    cardBg: '#F5FAF6',
    cardBorder: '#D4E4D8',
    capsuleBg: 'rgba(226, 239, 229, 0.42)',
    badgeBg: '#1E4631',
    badgeText: '#FFFFFF',
  },
  {
    id: 'peach',
    cardBg: '#FCF7F4',
    cardBorder: '#EBDCD3',
    capsuleBg: 'rgba(245, 233, 226, 0.42)',
    badgeBg: '#6B4230',
    badgeText: '#FFFFFF',
  },
  {
    id: 'lavender',
    cardBg: '#F9F6FC',
    cardBorder: '#E3DAEB',
    capsuleBg: 'rgba(238, 231, 245, 0.42)',
    badgeBg: '#4A3A58',
    badgeText: '#FFFFFF',
  },
  {
    id: 'sky',
    cardBg: '#F4F9FB',
    cardBorder: '#D4E4EB',
    capsuleBg: 'rgba(224, 239, 245, 0.42)',
    badgeBg: '#2C4A52',
    badgeText: '#FFFFFF',
  },
];

// Calm, accessible contact-book letter circle colors
const AVATAR_PALETTES: Array<{ bg: string; text: string }> = [
  { bg: '#14532D', text: '#FBF9F5' },
  { bg: '#1E3A5F', text: '#FBF9F5' },
  { bg: '#7C2D12', text: '#FBF9F5' },
  { bg: '#4C1D45', text: '#FBF9F5' },
  { bg: '#3F4F3C', text: '#FBF9F5' },
  { bg: '#6B4226', text: '#FBF9F5' },
  { bg: '#2C4A52', text: '#FBF9F5' },
  { bg: '#57534E', text: '#FBF9F5' },
];

export function getAvatarPalette(id: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/** True when a person's name is blank or an unknown placeholder (never show "Late Mrs. Not Known") */
export function isUnknownName(name: string): boolean {
  const clean = (name || '').trim();
  if (!clean) return true;
  return /^(not\s*known|unknown|unnamed|n\/?a|\?+|—|-+)$/i.test(clean);
}

export function formatFullName(person: Person): string {
  if (isUnknownName(person.name)) return 'Not Known';
  const latePrefix = person.isLate ? 'Late ' : '';
  const titlePrefix = person.title ? `${person.title} ` : '';
  return `${latePrefix}${titlePrefix}${person.name}`.trim();
}

/** Short disambiguation line for search results: s/o Father (or Mother), else h/o or w/o Spouse */
export function getSearchRelationHint(data: FamilyTreeData, personId: string): string {
  const person = data.people[personId];
  if (!person) return '';
  const cleanShort = (p: Person) => p.name.trim();

  // 1. Prefer father, then mother if father is missing or "Not Known"
  if (person.parentUnionId && data.unions[person.parentUnionId]) {
    const parents = data.unions[person.parentUnionId].partnerIds
      .map((id) => data.people[id])
      .filter((p): p is Person => Boolean(p) && !isUnknownName(p.name));
    const father = parents.find((p) => p.gender === 'male');
    const mother = parents.find((p) => p.gender === 'female');
    const chosen = father || mother;
    if (chosen) {
      return `${person.gender === 'female' ? 'd/o' : 's/o'} ${cleanShort(chosen)}`;
    }
  }

  // 2. Married-in / external person without known parents: prefer current spouse over previous spouse
  const unions = [...getUnionsForPerson(data, personId)].sort((a, b) => {
    const aPrev = a.status === 'previous' ? 1 : 0;
    const bPrev = b.status === 'previous' ? 1 : 0;
    return aPrev - bPrev || b.order - a.order;
  });
  for (const u of unions) {
    const spId = getSpouseId(u, personId);
    const sp = spId ? data.people[spId] : null;
    if (sp && !isUnknownName(sp.name)) {
      return `${person.gender === 'female' ? 'w/o' : 'h/o'} ${cleanShort(sp)}`;
    }
  }
  return '';
}

/** Fixed "Family Tree" suffix with editable family surname prefix */
export function extractTreePrefix(treeTitle: string): string {
  const trimmed = (treeTitle || '').trim();
  if (!trimmed || /^family tree$/i.test(trimmed)) return '';
  return trimmed.replace(/\s*family tree\s*$/i, '').trim();
}

export function composeTreeTitle(prefix: string): string {
  const clean = prefix.replace(/\s*family tree\s*$/i, '').trim();
  return clean ? `${clean} Family Tree` : 'Family Tree';
}

/** Strip honorific titles & Late prefix so smart search & duplicate check match cleanly */
export function normalizeSearchName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(late|mr|mrs|ms|miss|master|dr|prof|shri|smt)\.?\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findDuplicatePeople(
  data: FamilyTreeData,
  candidateName: string,
  excludeId?: string
): Person[] {
  const target = normalizeSearchName(candidateName);
  if (target.length < 2) return [];
  return Object.values(data.people).filter(
    (p) => p.id !== excludeId && normalizeSearchName(p.name) === target
  );
}

/** Quiet spouse summary string for printable cards so elders always know couples */
export function getSpouseSummary(data: FamilyTreeData, personId: string): string {
  const unions = getUnionsForPerson(data, personId);
  const names = unions
    .map((u) => {
      const spId = getSpouseId(u, personId);
      const sp = spId ? data.people[spId] : null;
      return sp ? (isUnknownName(sp.name) ? 'Not Known' : sp.name) : '';
    })
    .filter(Boolean);
  if (names.length === 0) return '';
  return names.length === 1 ? `Spouse: ${names[0]}` : `Spouses: ${names.join(', ')}`;
}

/** Gentle lifespan / age line, e.g. "1942 – 2018 (76 yrs)" or "Born 1978" */
export function getLifespanText(person: Person): string {
  const birthMatch = (person.birthDate || '').match(/\b(1[789]\d{2}|20\d{2})\b/);
  const deathMatch = (person.deathYear || '').match(/\b(1[789]\d{2}|20\d{2})\b/);
  const bYear = birthMatch ? Number(birthMatch[1]) : null;
  const dYear = deathMatch ? Number(deathMatch[1]) : null;

  if (person.isLate) {
    if (bYear && dYear && dYear >= bYear) {
      return `${bYear} – ${dYear} (${dYear - bYear} yrs)`;
    }
    if (dYear) return `Passed away in ${dYear}`;
    if (bYear) return `Born ${bYear} · Late`;
    return 'Late';
  }
  if (bYear) {
    const curYear = new Date().getFullYear();
    if (curYear >= bYear && curYear - bYear <= 120) {
      return `Born ${person.birthDate} (${curYear - bYear} yrs)`;
    }
    return `Born ${person.birthDate}`;
  }
  return '';
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function getUnionsForPerson(data: FamilyTreeData, personId: string): Union[] {
  return Object.values(data.unions)
    .filter((u) => u.partnerIds.includes(personId))
    .sort((a, b) => a.order - b.order);
}

export function getSpouseId(union: Union, personId: string): string | null {
  const other = union.partnerIds.find((id) => id !== personId);
  return other || null;
}

export function getParentIds(data: FamilyTreeData, personId: string): string[] {
  const person = data.people[personId];
  if (!person || !person.parentUnionId) return [];
  const union = data.unions[person.parentUnionId];
  if (!union) return [];
  return union.partnerIds.filter((id) => Boolean(data.people[id]));
}

export function getChildrenIdsForPerson(data: FamilyTreeData, personId: string): string[] {
  const unions = getUnionsForPerson(data, personId);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const u of unions) {
    for (const cid of u.childrenIds) {
      if (data.people[cid] && !seen.has(cid)) {
        seen.add(cid);
        result.push(cid);
      }
    }
  }
  return result;
}

export function getSiblingsIds(data: FamilyTreeData, personId: string): string[] {
  const person = data.people[personId];
  if (!person || !person.parentUnionId) return [];
  const union = data.unions[person.parentUnionId];
  if (!union) return [];
  return union.childrenIds.filter((id) => id !== personId && Boolean(data.people[id]));
}

export function computeGenerations(data: FamilyTreeData): Record<string, number> {
  const gens: Record<string, number> = {};
  const peopleList = Object.values(data.people);

  for (const p of peopleList) {
    if (!p.parentUnionId || !data.unions[p.parentUnionId]) {
      gens[p.id] = 1;
    }
  }

  for (let pass = 0; pass < peopleList.length + 4; pass++) {
    let changed = false;
    for (const u of Object.values(data.unions)) {
      const knownPartnerGens = u.partnerIds
        .map((id) => gens[id])
        .filter((g): g is number => typeof g === 'number');
      if (knownPartnerGens.length > 0) {
        const maxGen = Math.max(...knownPartnerGens);
        for (const pid of u.partnerIds) {
          if (data.people[pid] && gens[pid] !== maxGen) {
            gens[pid] = maxGen;
            changed = true;
          }
        }
        for (const cid of u.childrenIds) {
          if (data.people[cid] && (!gens[cid] || gens[cid] < maxGen + 1)) {
            gens[cid] = maxGen + 1;
            changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }

  for (const p of peopleList) {
    if (!gens[p.id]) gens[p.id] = 1;
  }
  return gens;
}

/**
 * Assign a soft pastel branch theme to every bloodline member so
 * each branch cascades in one recognizable color from Gen 2 onward,
 * while root founders are gold and married-in spouses are warm sand.
 */
export function computeBranchThemes(
  data: FamilyTreeData,
  generations: Record<string, number>
): Record<string, BranchTheme> {
  const themes: Record<string, BranchTheme> = {};

  // Gen 1 founders get Gold
  for (const p of Object.values(data.people)) {
    if ((generations[p.id] || 1) === 1) {
      themes[p.id] = ROOT_THEME;
    }
  }

  // Gen 2 bloodline children seed each branch color
  const gen2Blood = Object.values(data.people)
    .filter((p) => (generations[p.id] || 1) === 2 && Boolean(p.parentUnionId))
    .sort((a, b) => a.birthOrder - b.birthOrder || a.name.localeCompare(b.name));

  gen2Blood.forEach((p, idx) => {
    themes[p.id] = BRANCH_THEMES[idx % BRANCH_THEMES.length];
  });

  // Propagate branch theme down to all descendants
  const propagate = (parentId: string, theme: BranchTheme, seen = new Set<string>()) => {
    if (seen.has(parentId)) return;
    seen.add(parentId);
    for (const u of getUnionsForPerson(data, parentId)) {
      for (const cid of u.childrenIds) {
        if (!data.people[cid]) continue;
        themes[cid] = theme;
        propagate(cid, theme, seen);
      }
    }
  };

  for (const p of gen2Blood) {
    propagate(p.id, themes[p.id]);
  }

  // Everyone else (married-in spouses & standalone added people) gets warm Sand
  for (const p of Object.values(data.people)) {
    if (!themes[p.id]) {
      themes[p.id] = IN_LAW_THEME;
    }
  }

  return themes;
}

export function getRelativeRowTitle(gen: number, selectedGen: number | null): { title: string } {
  if (selectedGen === null) {
    return { title: `${ordinal(gen)} Gen` };
  }
  const diff = gen - selectedGen;
  if (diff === 0) return { title: 'Selected Person' };
  if (diff === -1) return { title: 'Parents' };
  if (diff === -2) return { title: 'Grandparents' };
  if (diff === -3) return { title: 'Great-Grandparents' };
  if (diff < -3) return { title: `${'Great-'.repeat(Math.abs(diff) - 2)}Grandparents` };
  if (diff === 1) return { title: 'Children' };
  if (diff === 2) return { title: 'Grandchildren' };
  if (diff === 3) return { title: 'Great-Grandchildren' };
  return { title: `${'Great-'.repeat(diff - 2)}Grandchildren` };
}

export function getAncestorLabel(depth: number, gender: 'male' | 'female'): string {
  if (depth === 1) return gender === 'male' ? 'Father' : 'Mother';
  if (depth === 2) return gender === 'male' ? 'Grandfather' : 'Grandmother';
  if (depth === 3) return gender === 'male' ? 'Great-Grandfather' : 'Great-Grandmother';
  return `${'Great-'.repeat(depth - 2)}${gender === 'male' ? 'Grandfather' : 'Grandmother'}`;
}

export function getDescendantLabel(depth: number, gender: 'male' | 'female'): string {
  if (depth === 1) return gender === 'male' ? 'Son' : 'Daughter';
  if (depth === 2) return gender === 'male' ? 'Grandson' : 'Granddaughter';
  return `${'Great-'.repeat(depth - 2)}${gender === 'male' ? 'Grandson' : 'Granddaughter'}`;
}

export function getDefaultRelationTag(data: FamilyTreeData, personId: string, gen: number): string {
  const person = data.people[personId];
  if (!person) return '';
  if (gen === 1) return person.gender === 'male' ? 'Grandfather' : 'Grandmother';
  if (person.parentUnionId && data.unions[person.parentUnionId]) {
    if (gen === 2) return person.gender === 'male' ? 'Son' : 'Daughter';
    if (gen === 3) return person.gender === 'male' ? 'Grandson' : 'Granddaughter';
    return person.gender === 'male' ? 'Great-Gd. Son' : 'Great-Gd. Daughter';
  }
  return person.gender === 'male' ? 'Husband' : 'Wife';
}

export function getBirthOrderText(data: FamilyTreeData, personId: string): string {
  const person = data.people[personId];
  if (!person || !person.parentUnionId) return '';
  const union = data.unions[person.parentUnionId];
  if (!union) return '';
  const kids = union.childrenIds.filter((id) => Boolean(data.people[id]));
  const idx = kids.indexOf(personId);
  if (idx === -1) return '';

  const sameGender = kids.filter((id) => data.people[id].gender === person.gender);
  const gIdx = sameGender.indexOf(personId);
  const genderWord = person.gender === 'male' ? 'son' : 'daughter';

  const parents = union.partnerIds
    .map((id) => data.people[id])
    .filter((p): p is Person => Boolean(p))
    .map((p) => formatFullName(p));

  const parentPhrase = parents.length > 0 ? ` of ${parents.join(' & ')}` : '';
  if (kids.length === 1) {
    return `Only child (${genderWord})${parentPhrase}`;
  }
  return `${ordinal(idx + 1)} child (${ordinal(gIdx + 1)} ${genderWord})${parentPhrase}`;
}

/** Concise punchy birth-order label for profile meta header, e.g. "Only daughter", "1st son" */
export function getShortBirthOrderText(data: FamilyTreeData, personId: string): string {
  const person = data.people[personId];
  if (!person || !person.parentUnionId) return '';
  const union = data.unions[person.parentUnionId];
  if (!union) return '';
  const kids = union.childrenIds.filter((id) => Boolean(data.people[id]));
  if (kids.indexOf(personId) === -1) return '';
  const sameGender = kids.filter((id) => data.people[id].gender === person.gender);
  const gIdx = sameGender.indexOf(personId);
  const genderWord = person.gender === 'male' ? 'son' : 'daughter';
  if (kids.length === 1) return `Only ${genderWord}`;
  return `${ordinal(gIdx + 1)} ${genderWord}`;
}

export interface SelectionContext {
  selectedId: string | null;
  selectedGen: number | null;
  highlightedPersonIds: Set<string>;
  highlightedUnionIds: Set<string>;
  ancestorIds: Set<string>;
  roleByPersonId: Record<string, string>;
  rowLabelByGen: Record<number, { title: string }>;
  headerTitle: string;
  headerSubtitle: string;
  birthOrderText: string;
  lineageSummaryText: string;
  totalGenerations: number;
}

export function computeSelectionContext(
  data: FamilyTreeData,
  selectedId: string | null,
  generations: Record<string, number>
): SelectionContext {
  const genValues = Object.values(generations);
  const maxGen = genValues.length > 0 ? Math.max(...genValues) : 1;

  if (!selectedId || !data.people[selectedId]) {
    const rowLabelByGen: Record<number, { title: string }> = {};
    for (let g = 1; g <= maxGen; g++) {
      rowLabelByGen[g] = getRelativeRowTitle(g, null);
    }
    return {
      selectedId: null,
      selectedGen: null,
      highlightedPersonIds: new Set(),
      highlightedUnionIds: new Set(),
      ancestorIds: new Set(),
      roleByPersonId: {},
      rowLabelByGen,
      headerTitle: data.treeTitle || 'Family Tree',
      headerSubtitle: `${maxGen} generations · Click any person to follow their line`,
      birthOrderText: '',
      lineageSummaryText: '',
      totalGenerations: maxGen,
    };
  }

  const selected = data.people[selectedId];
  const selectedGen = generations[selectedId] || 1;
  const highlightedPersonIds = new Set<string>([selectedId]);
  const highlightedUnionIds = new Set<string>();
  const ancestorIds = new Set<string>();
  const roleByPersonId: Record<string, string> = { [selectedId]: 'Selected' };

  const queue: Array<{ id: string; depth: number }> = [{ id: selectedId, depth: 0 }];
  const visitedAnc = new Set<string>([selectedId]);
  const ancestorByDepth: Record<number, Person[]> = {};

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    const p = data.people[id];
    if (!p || !p.parentUnionId) continue;
    const pu = data.unions[p.parentUnionId];
    if (!pu) continue;
    highlightedUnionIds.add(pu.id);
    for (const parentId of pu.partnerIds) {
      const parent = data.people[parentId];
      if (!parent) continue;
      highlightedPersonIds.add(parentId);
      ancestorIds.add(parentId);
      if (!visitedAnc.has(parentId)) {
        visitedAnc.add(parentId);
        const nextDepth = depth + 1;
        roleByPersonId[parentId] = getAncestorLabel(nextDepth, parent.gender);
        if (!ancestorByDepth[nextDepth]) ancestorByDepth[nextDepth] = [];
        ancestorByDepth[nextDepth].push(parent);
        queue.push({ id: parentId, depth: nextDepth });
      }
    }
  }

  const myUnions = getUnionsForPerson(data, selectedId);
  for (const u of myUnions) {
    const spId = getSpouseId(u, selectedId);
    if (spId && data.people[spId]) {
      highlightedPersonIds.add(spId);
      highlightedUnionIds.add(u.id);
      if (myUnions.length > 1) {
        roleByPersonId[spId] = u.order === 1 ? '1st Spouse' : '2nd Spouse';
      } else {
        roleByPersonId[spId] = data.people[spId].gender === 'male' ? 'Husband' : 'Wife';
      }
    }
  }

  for (const sibId of getSiblingsIds(data, selectedId)) {
    if (!roleByPersonId[sibId]) {
      roleByPersonId[sibId] = data.people[sibId].gender === 'male' ? 'Brother' : 'Sister';
    }
  }

  // Highlight ALL direct descendants below (children, grandchildren, great-grandchildren...)
  const descQueue: Array<{ id: string; depth: number }> = [{ id: selectedId, depth: 0 }];
  const visitedDesc = new Set<string>([selectedId]);
  let directKidsCount = 0;

  while (descQueue.length > 0) {
    const { id, depth } = descQueue.shift()!;
    const personUnions = getUnionsForPerson(data, id);
    for (const u of personUnions) {
      if (depth === 0) {
        highlightedUnionIds.add(u.id);
      }
      const kids = u.childrenIds.filter((cid) => Boolean(data.people[cid]));
      if (depth === 0) directKidsCount += kids.length;
      if (kids.length > 0) {
        highlightedUnionIds.add(u.id);
        // Include co-parent partner of descendant lines softly so bridges stay intact
        if (depth > 0) {
          for (const pid of u.partnerIds) {
            if (data.people[pid]) highlightedPersonIds.add(pid);
          }
        }
      }
      for (const cid of kids) {
        if (!visitedDesc.has(cid)) {
          visitedDesc.add(cid);
          highlightedPersonIds.add(cid);
          const nextDepth = depth + 1;
          if (!roleByPersonId[cid]) {
            roleByPersonId[cid] = getDescendantLabel(nextDepth, data.people[cid].gender);
          }
          descQueue.push({ id: cid, depth: nextDepth });
        }
      }
    }
  }

  const myKids = getChildrenIdsForPerson(data, selectedId);
  const effectiveKidsCount = Math.max(myKids.length, directKidsCount);

  const rowLabelByGen: Record<number, { title: string }> = {};
  for (let g = 1; g <= maxGen; g++) {
    rowLabelByGen[g] = getRelativeRowTitle(g, selectedGen);
  }

  const depthsUp = Object.keys(ancestorByDepth).map(Number).sort((a, b) => a - b);
  const upNames = depthsUp.map((d) =>
    d === 1 ? 'Parents' : d === 2 ? 'Grandparents' : d === 3 ? 'Great-Grandparents' : `${'Great-'.repeat(d - 2)}Grandparents`
  );
  const subtitleParts: string[] = [];
  if (upNames.length > 0) subtitleParts.push(upNames.join(' → '));
  if (effectiveKidsCount > 0) subtitleParts.push(`${effectiveKidsCount} ${effectiveKidsCount === 1 ? 'child' : 'children'} below`);

  const birthOrderText = getBirthOrderText(data, selectedId);

  const lines: string[] = [
    formatFullName(selected) + (selected.nickname ? ` ("${selected.nickname}")` : ''),
  ];
  if (birthOrderText) lines.push(birthOrderText);
  if (myUnions.length > 0) {
    const spText = myUnions
      .map((u) => {
        const spId = getSpouseId(u, selectedId);
        if (!spId || !data.people[spId]) return '';
        const prefix = myUnions.length > 1 ? `${ordinal(u.order)} spouse: ` : 'Spouse: ';
        return `${prefix}${formatFullName(data.people[spId])}`;
      })
      .filter(Boolean)
      .join(' | ');
    if (spText) lines.push(spText);
  }
  for (const d of depthsUp) {
    const tier = d === 1 ? 'Parents' : d === 2 ? 'Grandparents' : d === 3 ? 'Great-Grandparents' : `${'Great-'.repeat(d - 2)}Grandparents`;
    lines.push(`${tier}: ${ancestorByDepth[d].map((p) => formatFullName(p)).join(', ')}`);
  }
  if (myKids.length > 0) {
    lines.push(`Children: ${myKids.map((id) => formatFullName(data.people[id])).join(', ')}`);
  }

  return {
    selectedId,
    selectedGen,
    highlightedPersonIds,
    highlightedUnionIds,
    ancestorIds,
    roleByPersonId,
    rowLabelByGen,
    headerTitle: formatFullName(selected),
    headerSubtitle:
      subtitleParts.length > 0
        ? subtitleParts.join(' · ')
        : 'Top generation · Add children below to grow this family',
    birthOrderText,
    lineageSummaryText: lines.join('\n'),
    totalGenerations: maxGen,
  };
}

export function guessLastName(data: FamilyTreeData, unionId: string | null): string {
  if (!unionId || !data.unions[unionId]) return '';
  const union = data.unions[unionId];
  const partners = union.partnerIds.map((id) => data.people[id]).filter((p): p is Person => Boolean(p));
  const preferred = partners.find((p) => p.gender === 'male') || partners[0];
  if (!preferred) return '';
  const words = preferred.name.trim().split(/\s+/).filter(Boolean);
  return words.length >= 2 ? words[words.length - 1] : '';
}

export interface NodePosition {
  personId: string;
  x: number;
  y: number;
  gen: number;
}

export interface CoupleCapsule {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  memberIds: string[];
  isRoot: boolean;
  bgColor: string;
}

export interface MarriageBridge {
  unionId: string;
  order: 1 | 2;
  showOrderLabel: boolean;
  isPrevious?: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  anchorBottomY: number;
  primaryParentId: string;
  hasChildren: boolean;
  isCollapsed: boolean;
  hiddenDescendantCount: number;
}

export interface ChildConnector {
  unionId: string;
  childId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Wrapped rows: line goes down a side line and enters the chip from the left */
  points?: Array<[number, number]>;
}

export interface TreeLayout {
  positions: Record<string, NodePosition>;
  capsules: CoupleCapsule[];
  bridges: MarriageBridge[];
  connectors: ChildConnector[];
  width: number;
  height: number;
  rowYs: Array<{ gen: number; y: number }>;
  visiblePersonIds: Set<string>;
  previousSpouseIds: Set<string>;
  rootCenterX: number;
  rootTopY: number;
}

function countDescendants(data: FamilyTreeData, unionId: string, visited = new Set<string>()): number {
  const union = data.unions[unionId];
  if (!union) return 0;
  let total = 0;
  for (const cid of union.childrenIds) {
    if (!data.people[cid] || visited.has(cid)) continue;
    visited.add(cid);
    total += 1;
    for (const childUnion of getUnionsForPerson(data, cid)) {
      total += countDescendants(data, childUnion.id, visited);
    }
  }
  return total;
}

export function computeTreeLayout(
  data: FamilyTreeData,
  generations: Record<string, number>,
  collapsedUnionIds: Set<string>,
  directLineOnly: boolean,
  selection: SelectionContext,
  branchThemes: Record<string, BranchTheme>
): TreeLayout {
  const positions: Record<string, NodePosition> = {};
  const capsules: CoupleCapsule[] = [];
  const bridges: MarriageBridge[] = [];
  const connectors: ChildConnector[] = [];
  const previousSpouseIds = new Set<string>();

  let allowedIds: Set<string> | null = null;
  if (directLineOnly && selection.selectedId) {
    allowedIds = new Set(selection.highlightedPersonIds);
  }

  const peopleInGen1 = Object.values(data.people).filter((p) => {
    if (allowedIds && !allowedIds.has(p.id)) return false;
    return !p.parentUnionId || !data.unions[p.parentUnionId];
  });

  const rootAnchors: string[] = [];
  const seenRootCandidates = new Set<string>();

  for (const p of peopleInGen1) {
    if (seenRootCandidates.has(p.id)) continue;
    const unions = getUnionsForPerson(data, p.id);
    if (unions.length === 0) {
      rootAnchors.push(p.id);
      seenRootCandidates.add(p.id);
      continue;
    }
    const anyPartnerAlreadyIn = unions.some((u) =>
      u.partnerIds.some((pid) => seenRootCandidates.has(pid))
    );
    if (anyPartnerAlreadyIn) continue;

    let anchorId = p.id;
    if (unions.length === 1) {
      const otherId = getSpouseId(unions[0], p.id);
      if (otherId && data.people[otherId] && !data.people[otherId].parentUnionId) {
        if (getUnionsForPerson(data, otherId).length > 1) anchorId = otherId;
      }
    }
    rootAnchors.push(anchorId);
    seenRootCandidates.add(anchorId);
    for (const u of getUnionsForPerson(data, anchorId)) {
      for (const pid of u.partnerIds) seenRootCandidates.add(pid);
    }
  }

  if (rootAnchors.length === 0 && allowedIds && selection.selectedId) {
    let minG = Infinity;
    for (const id of allowedIds) {
      if ((generations[id] || 1) < minG) minG = generations[id] || 1;
    }
    const top = Array.from(allowedIds).find((id) => (generations[id] || 1) === minG);
    if (top) rootAnchors.push(top);
  }

  const placedPeople = new Set<string>();
  const widthCache: Record<string, number> = {};

  function getRowMembers(anchorId: string): { members: string[]; unions: Union[] } {
    const rawUnions = getUnionsForPerson(data, anchorId).filter((u) => {
      if (!allowedIds) return true;
      return u.partnerIds.some((pid) => allowedIds!.has(pid));
    });
    // Up to 2 marriages on the row, PLUS any "father/mother only" child group
    // (child's other parent unknown) so those children always hang under this person
    const coupleUnions = rawUnions.filter((u) => u.partnerIds.length > 1).slice(0, 2);
    const soloUnions = rawUnions.filter((u) => u.partnerIds.length === 1);
    const activeUnions = [...coupleUnions, ...soloUnions];
    const members: string[] = [];

    if (coupleUnions.length === 2) {
      const sp1 = getSpouseId(coupleUnions[0], anchorId);
      const sp2 = getSpouseId(coupleUnions[1], anchorId);
      if (sp1 && data.people[sp1] && (!allowedIds || allowedIds.has(sp1))) members.push(sp1);
      members.push(anchorId);
      if (sp2 && data.people[sp2] && (!allowedIds || allowedIds.has(sp2))) members.push(sp2);
    } else if (coupleUnions.length === 1) {
      members.push(anchorId);
      const sp = getSpouseId(coupleUnions[0], anchorId);
      if (sp && data.people[sp] && (!allowedIds || allowedIds.has(sp))) members.push(sp);
    } else {
      members.push(anchorId);
    }
    return { members, unions: activeUnions };
  }

  function getVisibleChildrenForUnion(u: Union): string[] {
    if (collapsedUnionIds.has(u.id)) return [];
    return u.childrenIds.filter((cid) => {
      if (!data.people[cid]) return false;
      if (allowedIds && !allowedIds.has(cid)) return false;
      return true;
    });
  }

  function getCurrentUnionForRow(unions: Union[]): Union | null {
    if (unions.length === 0) return null;
    if (unions.length === 1) return unions[0];
    return unions.find((u) => u.status === 'active') || unions[unions.length - 1];
  }

  function getGapAfterMember(
    anchorId: string,
    members: string[],
    idx: number,
    unions: Union[]
  ): number {
    if (idx >= members.length - 1) return 0;
    const currentUnion = getCurrentUnionForRow(unions);
    const currentSpouseId = currentUnion ? getSpouseId(currentUnion, anchorId) : null;
    const leftId = members[idx];
    const rightId = members[idx + 1];
    const isPrevBoundary =
      unions.length > 1 &&
      ((leftId !== anchorId && leftId !== currentSpouseId) ||
        (rightId !== anchorId && rightId !== currentSpouseId));
    return SPOUSE_GAP + (isPrevBoundary ? PREV_SPOUSE_EXTRA_GAP : 0);
  }

  // ---- Wrapped rows: children with nothing open below them stack in rows instead of one long line ----
  const WRAP_SPINE_PAD = 16;
  const wrapRowMax = () => 2 * CARD_WIDTH + SPOUSE_GAP + COUPLE_PAD * 2 + SIBLING_GAP;
  function hasVisibleChildren(id: string): boolean {
    return getRowMembers(id).unions.some((u) => getVisibleChildrenForUnion(u).length > 0);
  }
  function showsMoreButton(id: string): boolean {
    return getRowMembers(id).unions.some(
      (u) => collapsedUnionIds.has(u.id) && u.childrenIds.some((cid) => Boolean(data.people[cid]))
    );
  }
  interface ChildGroupPlan {
    inline: string[];
    rows: string[][];
    rowHeights: number[];
    blockW: number;
    width: number;
  }
  // Height of a person's whole visible family block (used to stack small families in rows)
  const heightCache: Record<string, number> = {};
  function measureHeight(id: string, guard = new Set<string>()): number {
    if (heightCache[id] !== undefined) return heightCache[id];
    if (guard.has(id)) return CARD_HEIGHT;
    guard.add(id);
    const groups = getRowMembers(id)
      .unions.map((u) => getVisibleChildrenForUnion(u))
      .filter((k) => k.length > 0);
    let h = CARD_HEIGHT + (showsMoreButton(id) ? 66 : 0);
    if (groups.length > 0) {
      let below = 0;
      for (const kids of groups) {
        const pl = planChildGroup(kids);
        const inlineH = Math.max(0, ...pl.inline.map((k) => measureHeight(k, guard)));
        const blockH = pl.rowHeights.reduce((a, b) => a + b, 0);
        below = Math.max(below, inlineH, blockH);
      }
      h = Math.max(h, GEN_ROW_HEIGHT + below);
    }
    heightCache[id] = h;
    return h;
  }

  function planChildGroup(kids: string[], visitGuard?: Set<string>): ChildGroupPlan {
    const w = (id: string) => measureSubtree(id, visitGuard);
    // Anyone whose whole visible family is narrow can stack into rows
    const leaves = kids.filter((k) => w(k) <= wrapRowMax());
    let leafTotal = 0;
    leaves.forEach((k, i) => {
      leafTotal += w(k) + (i > 0 ? SIBLING_GAP : 0);
    });
    const lineWidth = () => {
      let t = 0;
      kids.forEach((k, i) => {
        t += w(k) + (i > 0 ? SIBLING_GAP : 0);
      });
      return t;
    };
    // Small families (and small trees) keep the normal single line
    const bigTree = Object.keys(data.people).length >= BIG_FAMILY_SIZE;
    if (!bigTree || leaves.length < 2 || leafTotal <= wrapRowMax()) {
      return { inline: kids, rows: [], rowHeights: [], blockW: 0, width: lineWidth() };
    }
    const inline = kids.filter((k) => w(k) > wrapRowMax());
    const rows: string[][] = [];
    let cur: string[] = [];
    let curW = 0;
    let blockW = 0;
    for (const leaf of leaves) {
      const lw = w(leaf);
      const add = cur.length ? SIBLING_GAP + lw : lw;
      if (cur.length && curW + add > wrapRowMax()) {
        rows.push(cur);
        blockW = Math.max(blockW, curW);
        cur = [leaf];
        curW = lw;
      } else {
        cur.push(leaf);
        curW += add;
      }
    }
    if (cur.length) {
      rows.push(cur);
      blockW = Math.max(blockW, curW);
    }
    const smallGap = COMPACT_CARDS || HORIZONTAL_PHOTO_CARDS ? 14 : 22;
    const rowHeights = rows.map((r) => Math.max(...r.map((k) => measureHeight(k))) + smallGap + (r.some(showsMoreButton) ? 10 : 0));
    let width = 0;
    inline.forEach((k, i) => {
      width += w(k) + (i > 0 ? SIBLING_GAP : 0);
    });
    width += (inline.length ? SIBLING_GAP : 0) + WRAP_SPINE_PAD + blockW;
    return { inline, rows, rowHeights, blockW, width };
  }

  function measureSubtree(anchorId: string, visitGuard = new Set<string>()): number {
    if (widthCache[anchorId]) return widthCache[anchorId];
    if (visitGuard.has(anchorId)) return CARD_WIDTH + COUPLE_PAD * 2;
    visitGuard.add(anchorId);

    const { members, unions } = getRowMembers(anchorId);
    let innerW = members.length * CARD_WIDTH;
    for (let i = 0; i < members.length - 1; i++) {
      innerW += getGapAfterMember(anchorId, members, i, unions);
    }
    const selfWidth = innerW + (members.length > 1 ? COUPLE_PAD * 2 : 0);

    let childrenWidth = 0;
    const childGroups: string[][] = [];
    for (const u of unions) {
      const kids = getVisibleChildrenForUnion(u);
      if (kids.length > 0) childGroups.push(kids);
    }

    if (childGroups.length > 0) {
      let sum = 0;
      childGroups.forEach((kids, gi) => {
        sum += planChildGroup(kids, visitGuard).width;
        if (gi < childGroups.length - 1) sum += SIBLING_GAP;
      });
      if (childGroups.length > 1) sum += 26;
      childrenWidth = sum;
    }

    const total = Math.max(selfWidth, childrenWidth);
    widthCache[anchorId] = total;
    return total;
  }

  // ---- Tuck-in spacing (big families): after a family's children are placed, each brother/sister block
  // slides left until it nearly touches the one before it on any row, then the parents re-centre ----
  const placeStack: string[][] = [];
  const subtreeMembers: Record<string, string[]> = {};
  const childUnitsOf: Record<string, string[][]> = {};
  interface ConnMeta {
    unionId: string;
    childId: string;
    kind: 'inline' | 'wrap';
    busY?: number;
    rowMid?: number;
    spineOff?: number;
  }
  const connMeta: ConnMeta[] = [];
  const bigTreeLayout = Object.keys(data.people).length >= BIG_FAMILY_SIZE;

  function shiftPeople(ids: string[], dx: number): void {
    if (!dx) return;
    const set = new Set(ids);
    for (const id of ids) if (positions[id]) positions[id].x += dx;
    for (const c of capsules) if (c.memberIds.some((m) => set.has(m))) c.x += dx;
    for (const b of bridges) {
      if (set.has(b.primaryParentId)) {
        b.x1 += dx;
        b.x2 += dx;
        b.midX += dx;
      }
    }
  }
  function rectsOf(ids: string[]) {
    return ids
      .filter((id) => positions[id])
      .map((id) => ({ x: positions[id].x, y: positions[id].y, w: CARD_WIDTH, h: CARD_HEIGHT }));
  }
  function tuckInChildren(anchorId: string): void {
    const units = childUnitsOf[anchorId];
    if (!units || units.length < 2) return;
    const unitIds = units.map((u) => u.flatMap((cid) => subtreeMembers[cid] || [cid]));
    // Keep room for lines: wrapped rows get their side line, and every chip keeps the gap below it
    // (where lines to its children run) clear of neighbouring families
    const unitRects = (i: number) => {
      const r = rectsOf(unitIds[i]);
      if (units[i].length > 1 && r.length) {
        const minX = Math.min(...r.map((q) => q.x));
        const minY = Math.min(...r.map((q) => q.y));
        const maxY = Math.max(...r.map((q) => q.y + q.h));
        r.push({ x: minX - WRAP_SPINE_PAD, y: minY - (GEN_ROW_HEIGHT - CARD_HEIGHT), w: WRAP_SPINE_PAD, h: maxY - minY + (GEN_ROW_HEIGHT - CARD_HEIGHT) });
      }
      // Line band between each parent row and its children (horizontal connecting lines run here)
      for (const id of unitIds[i]) {
        const kidUnits = childUnitsOf[id];
        if (!kidUnits || !positions[id]) continue;
        const kids = kidUnits.flat().filter((k) => positions[k]);
        if (!kids.length) continue;
        const rowXs = getRowMembers(id).members.filter((m) => positions[m]).map((m) => positions[m].x);
        const kidXs = kids.map((k) => positions[k].x);
        const xs = [...rowXs, ...kidXs];
        const bandTop = positions[id].y + CARD_HEIGHT;
        const bandBottom = Math.min(...kids.map((k) => positions[k].y));
        if (bandBottom > bandTop) {
          r.push({ x: Math.min(...xs), y: bandTop, w: Math.max(...xs) + CARD_WIDTH - Math.min(...xs), h: bandBottom - bandTop });
        }
      }
      return r;
    };
    const vClear = GEN_ROW_HEIGHT - CARD_HEIGHT;
    const placed = unitRects(0);
    for (let i = 1; i < unitIds.length; i++) {
      const mine = unitRects(i);
      let allowed = Infinity;
      for (const a of placed) {
        for (const b of mine) {
          if (a.y < b.y + b.h + vClear && b.y < a.y + a.h + vClear) {
            allowed = Math.min(allowed, b.x - (a.x + a.w) - SIBLING_GAP);
          }
        }
      }
      if (allowed !== Infinity && Math.abs(allowed) > 0.5) shiftPeople(unitIds[i], -allowed);
      placed.push(...unitRects(i));
    }
    // Re-centre the parents' row over their children's top row
    const row = getRowMembers(anchorId).members.filter((m) => positions[m]);
    if (row.length === 0) return;
    const topY = Math.min(...unitIds.flatMap((ids) => rectsOf(ids).map((r) => r.y)));
    const top = unitIds.flatMap((ids) => rectsOf(ids)).filter((r) => r.y === topY);
    if (top.length === 0) return;
    const childCenter = (Math.min(...top.map((r) => r.x)) + Math.max(...top.map((r) => r.x + r.w))) / 2;
    const rowXs = row.map((m) => positions[m].x);
    const rowCenter = (Math.min(...rowXs) + Math.max(...rowXs) + CARD_WIDTH) / 2;
    shiftPeople(row, childCenter - rowCenter);
  }

  function placeSubtree(anchorId: string, leftX: number, topY: number, gen: number): void {
    if (placedPeople.has(anchorId)) return;
    const list: string[] = [];
    placeStack.push(list);
    placeSubtreeInner(anchorId, leftX, topY, gen);
    placeStack.pop();
    subtreeMembers[anchorId] = list;
    if (bigTreeLayout) tuckInChildren(anchorId);
  }

  function placeSubtreeInner(anchorId: string, leftX: number, topY: number, gen: number): void {
    if (placedPeople.has(anchorId)) return;
    const totalW = measureSubtree(anchorId);
    const { members, unions } = getRowMembers(anchorId);
    const currentUnion = getCurrentUnionForRow(unions);
    const currentSpouseId = currentUnion ? getSpouseId(currentUnion, anchorId) : null;

    let innerW = members.length * CARD_WIDTH;
    for (let i = 0; i < members.length - 1; i++) {
      innerW += getGapAfterMember(anchorId, members, i, unions);
    }
    const rowStartX = leftX + (totalW - innerW) / 2;

    let cursorRowX = rowStartX;
    members.forEach((mid, idx) => {
      if (!placedPeople.has(mid)) {
        placedPeople.add(mid);
        for (const list of placeStack) list.push(mid);
        positions[mid] = {
          personId: mid,
          x: cursorRowX,
          y: topY,
          gen,
        };
      }
      if (unions.length > 1 && mid !== anchorId && mid !== currentSpouseId) {
        previousSpouseIds.add(mid);
      }
      cursorRowX += CARD_WIDTH + getGapAfterMember(anchorId, members, idx, unions);
    });

    // Capsule wraps ONLY the current/active couple — previous spouse sits cleanly outside
    const capsuleMembers =
      unions.length > 1
        ? [anchorId, ...(currentSpouseId && members.includes(currentSpouseId) ? [currentSpouseId] : [])]
        : members;

    if (capsuleMembers.length > 1) {
      const xs = capsuleMembers.map((id) => positions[id]?.x).filter((v): v is number => typeof v === 'number');
      if (xs.length > 1) {
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs) + CARD_WIDTH;
        const isRoot = gen === 1;
        const capColor = isRoot
          ? ROOT_THEME.capsuleBg
          : branchThemes[anchorId]?.capsuleBg || IN_LAW_THEME.capsuleBg;
        capsules.push({
          id: `cap_${anchorId}`,
          x: minX - COUPLE_PAD,
          y: topY - COUPLE_PAD,
          width: maxX - minX + COUPLE_PAD * 2,
          height: CARD_HEIGHT + COUPLE_PAD * 2,
          memberIds: capsuleMembers,
          isRoot,
          bgColor: capColor,
        });
      }
    }

    const bridgeMap: Record<string, MarriageBridge> = {};
    for (const u of unions) {
      const pPos = positions[anchorId];
      const spId = getSpouseId(u, anchorId);
      const spPos = spId ? positions[spId] : undefined;
      const allKids = u.childrenIds.filter((cid) => Boolean(data.people[cid]));
      const isCollapsed = collapsedUnionIds.has(u.id);
      const hiddenCount = isCollapsed ? countDescendants(data, u.id) : 0;
      const isPrevious = unions.length > 1 && currentUnion !== null && u.id !== currentUnion.id;

      if (pPos && spPos) {
        const leftCard = pPos.x < spPos.x ? pPos : spPos;
        const rightCard = pPos.x < spPos.x ? spPos : pPos;
        const midX = (leftCard.x + CARD_WIDTH + rightCard.x) / 2;
        const bridge: MarriageBridge = {
          unionId: u.id,
          order: u.order,
          showOrderLabel: unions.length > 1,
          isPrevious,
          x1: leftCard.x + CARD_WIDTH,
          y1: leftCard.y + CARD_HEIGHT * 0.42,
          x2: rightCard.x,
          y2: rightCard.y + CARD_HEIGHT * 0.42,
          midX,
          midY: leftCard.y + CARD_HEIGHT * 0.42,
          anchorBottomY: leftCard.y + CARD_HEIGHT + COUPLE_PAD,
          primaryParentId: anchorId,
          hasChildren: allKids.length > 0,
          isCollapsed,
          hiddenDescendantCount: hiddenCount,
        };
        bridges.push(bridge);
        bridgeMap[u.id] = bridge;
      } else if (pPos) {
        // "Father/mother only" children: plain line, never labelled as an earlier marriage
        const isSoloGroup = u.partnerIds.length === 1;
        const bridge: MarriageBridge = {
          unionId: u.id,
          order: u.order,
          showOrderLabel: isSoloGroup ? false : unions.length > 1,
          isPrevious: isSoloGroup ? false : isPrevious,
          x1: pPos.x + CARD_WIDTH / 2,
          y1: pPos.y + CARD_HEIGHT,
          x2: pPos.x + CARD_WIDTH / 2,
          y2: pPos.y + CARD_HEIGHT,
          midX: pPos.x + CARD_WIDTH / 2,
          midY: pPos.y + CARD_HEIGHT,
          anchorBottomY: pPos.y + CARD_HEIGHT,
          primaryParentId: anchorId,
          hasChildren: allKids.length > 0,
          isCollapsed,
          hiddenDescendantCount: hiddenCount,
        };
        if (allKids.length > 0) bridges.push(bridge);
        bridgeMap[u.id] = bridge;
      }
    }

    const childGroups = unions
      .map((u) => ({ union: u, kids: getVisibleChildrenForUnion(u) }))
      .filter((g) => g.kids.length > 0);

    if (childGroups.length === 0) return;

    const plans = childGroups.map((g) => planChildGroup(g.kids));
    let childrenBlockW = 0;
    plans.forEach((pl, gi) => {
      childrenBlockW += pl.width;
      if (gi < plans.length - 1) childrenBlockW += SIBLING_GAP + 26;
    });

    let cursorX = leftX + (totalW - childrenBlockW) / 2;
    const childTopY = topY + GEN_ROW_HEIGHT;
    const units: string[][] = [];
    childUnitsOf[anchorId] = units;

    childGroups.forEach((g, gi) => {
      const bridge = bridgeMap[g.union.id];
      const pl = plans[gi];
      pl.inline.forEach((cid, ki) => {
        const subW = measureSubtree(cid);
        placeSubtree(cid, cursorX, childTopY, gen + 1);
        units.push([cid]);
        if (positions[cid] && bridge) connMeta.push({ unionId: g.union.id, childId: cid, kind: 'inline' });
        cursorX += subW + (ki < pl.inline.length - 1 ? SIBLING_GAP : 0);
      });

      if (pl.rows.length > 0) {
        if (pl.inline.length) cursorX += SIBLING_GAP;
        const blockLeft = cursorX;
        const spineX = blockLeft + 5;
        const blockUnit: string[] = [];
        units.push(blockUnit);
        let rowY = childTopY;
        pl.rows.forEach((row, ri) => {
          let x = blockLeft + WRAP_SPINE_PAD;
          row.forEach((cid, ci) => {
            const subW = measureSubtree(cid);
            placeSubtree(cid, x, rowY, gen + 1);
            blockUnit.push(cid);
            const memberXs = getRowMembers(cid)
              .members.map((m) => positions[m]?.x)
              .filter((v): v is number => typeof v === 'number');
            const entryX = memberXs.length ? Math.min(...memberXs) : x;
            if (bridge) {
              const busY = (bridge.anchorBottomY + childTopY) / 2;
              const rowMid = rowY + CARD_HEIGHT / 2;
              connMeta.push({
                unionId: g.union.id,
                childId: cid,
                kind: 'wrap',
                busY,
                rowMid,
                spineOff: entryX - spineX,
              });
            }
            x += subW + (ci < row.length - 1 ? SIBLING_GAP : 0);
          });
          rowY += pl.rowHeights[ri];
        });
        cursorX = blockLeft + WRAP_SPINE_PAD + pl.blockW;
      }

      if (gi < childGroups.length - 1) cursorX += SIBLING_GAP + 26;
    });
  }

  let rootCursorX = CANVAS_PAD_X;
  for (const anchorId of rootAnchors) {
    if (placedPeople.has(anchorId)) continue;
    // Married into the family: they sit beside their spouse inside the tree,
    // never as a separate tree (matters when a branch is folded)
    const marriedIn = getUnionsForPerson(data, anchorId).some((u) =>
      u.partnerIds.some((pid) => pid !== anchorId && data.people[pid]?.parentUnionId)
    );
    if (marriedIn) continue;
    const g = generations[anchorId] || 1;
    const startY = CANVAS_PAD_TOP + (g - 1) * GEN_ROW_HEIGHT;
    const subW = measureSubtree(anchorId);
    placeSubtree(anchorId, rootCursorX, startY, g);
    rootCursorX += subW + 72;
  }

  if (bigTreeLayout) {
    const allIds = Object.keys(positions);
    if (allIds.length) {
      const minX = Math.min(...allIds.map((id) => positions[id].x));
      shiftPeople(allIds, CANVAS_PAD_X - minX);
    }
  }

  // Connector lines are drawn from the final card positions
  const bridgeByUnion: Record<string, MarriageBridge> = {};
  for (const b of bridges) bridgeByUnion[b.unionId] = b;
  for (const m of connMeta) {
    const bridge = bridgeByUnion[m.unionId];
    const childPos = positions[m.childId];
    if (!bridge || !childPos) continue;
    if (m.kind === 'inline') {
      connectors.push({
        unionId: m.unionId,
        childId: m.childId,
        fromX: bridge.midX,
        fromY: bridge.anchorBottomY,
        toX: childPos.x + CARD_WIDTH / 2,
        toY: childPos.y - 2,
      });
    } else {
      const memberXs = getRowMembers(m.childId)
        .members.map((id) => positions[id]?.x)
        .filter((v): v is number => typeof v === 'number');
      const entryX = memberXs.length ? Math.min(...memberXs) : childPos.x;
      const spineX = entryX - (m.spineOff || 0);
      connectors.push({
        unionId: m.unionId,
        childId: m.childId,
        fromX: bridge.midX,
        fromY: bridge.anchorBottomY,
        toX: entryX - 2,
        toY: m.rowMid!,
        points: [
          [bridge.midX, bridge.anchorBottomY],
          [bridge.midX, m.busY!],
          [spineX, m.busY!],
          [spineX, m.rowMid!],
          [entryX - 2, m.rowMid!],
        ],
      });
    }
  }

  const posList = Object.values(positions);
  let maxRight = CANVAS_PAD_X + CARD_WIDTH + 120;
  let maxBottom = CANVAS_PAD_TOP + CARD_HEIGHT + 100;
  const genSet = new Set<number>();

  for (const pos of posList) {
    if (pos.x + CARD_WIDTH > maxRight) maxRight = pos.x + CARD_WIDTH;
    if (pos.y + CARD_HEIGHT > maxBottom) maxBottom = pos.y + CARD_HEIGHT;
    genSet.add(pos.gen);
  }

  const rowYs = Array.from(genSet)
    .sort((a, b) => a - b)
    .map((gen) => {
      const ys = posList.filter((p) => p.gen === gen).map((p) => p.y);
      return {
        gen,
        y: ys.length ? Math.min(...ys) : CANVAS_PAD_TOP + (gen - 1) * GEN_ROW_HEIGHT,
      };
    });

  // Compute root center for the optional clean family title ribbon
  const gen1Positions = posList.filter((p) => p.gen === 1);
  const rootCenterX =
    gen1Positions.length > 0
      ? (Math.min(...gen1Positions.map((p) => p.x)) +
          Math.max(...gen1Positions.map((p) => p.x + CARD_WIDTH))) /
        2
      : CANVAS_PAD_X + CARD_WIDTH / 2;
  const rootTopY =
    gen1Positions.length > 0 ? Math.min(...gen1Positions.map((p) => p.y)) : CANVAS_PAD_TOP;

  return {
    positions,
    capsules,
    bridges,
    connectors,
    width: maxRight + 120,
    height: maxBottom + CANVAS_PAD_BOTTOM,
    rowYs,
    visiblePersonIds: new Set(Object.keys(positions)),
    previousSpouseIds,
    rootCenterX,
    rootTopY,
  };
}

/**
 * Rounded-corner step connector SVG path (`r = 12px`) ending vertically above the child card
 * matching the user's reference diagram.
 */
export function buildRoundedArrowPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): string {
  const dx = toX - fromX;
  if (Math.abs(dx) < 3) {
    return `M ${fromX} ${fromY} L ${toX} ${toY}`;
  }
  const midY = fromY + (toY - fromY) * 0.48;
  const r = Math.min(14, Math.abs(dx) / 2, Math.abs(midY - fromY) / 2, Math.abs(toY - midY) / 2);
  const dir = dx > 0 ? 1 : -1;

  return [
    `M ${fromX} ${fromY}`,
    `L ${fromX} ${midY - r}`,
    `Q ${fromX} ${midY} ${fromX + dir * r} ${midY}`,
    `L ${toX - dir * r} ${midY}`,
    `Q ${toX} ${midY} ${toX} ${midY + r}`,
    `L ${toX} ${toY}`,
  ].join(' ');
}

