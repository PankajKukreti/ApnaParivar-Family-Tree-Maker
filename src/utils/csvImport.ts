import {
  FamilyTreeData,
  Gender,
  MaritalStatus,
  Person,
  TitlePrefix,
} from '../types/family';
import { generateId, sanitizeText } from './storage';
import { normalizeSearchName } from './lineage';

export interface ParsedSpreadsheetRow {
  rowNumber: number;
  name: string;
  title: TitlePrefix;
  gender: Gender;
  nickname: string;
  maritalStatus: MaritalStatus;
  isLate: boolean;
  birthDate: string;
  deathYear: string;
  hometown: string;
  fatherName: string;
  motherName: string;
  spouseName: string;
  notes: string;
  skip: boolean;
  issues: string[];
}

const TEMPLATE_HEADERS = [
  'Name',
  'Gender',
  'Title',
  'Nickname',
  'Status',
  'Late',
  'Birth Year',
  'Passing Year',
  'City',
  'Father Name',
  'Mother Name',
  'Spouse Name',
  'Notes',
];

function escapeCsvCell(value: string): string {
  const s = value || '';
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Downloads an Excel / Google Sheets ready CSV template with 2 helpful example rows */
export function downloadSpreadsheetTemplate(): void {
  const examples = [
    [
      'Rajesh Gupta',
      'Male',
      'Mr.',
      'Raju',
      'Married',
      'No',
      '1958',
      '',
      'Jaipur',
      '',
      '',
      'Sunita Gupta',
      'Example row — edit or replace with your family',
    ],
    [
      'Aarav Gupta',
      'Male',
      'Master',
      'Aaru',
      'Unmarried',
      'No',
      '2012',
      '',
      'Jaipur',
      'Rajesh Gupta',
      'Sunita Gupta',
      '',
      'Example child row — linked automatically by Father/Mother name',
    ],
  ];

  const lines = [
    TEMPLATE_HEADERS.map(escapeCsvCell).join(','),
    ...examples.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM so Microsoft Excel opens special characters cleanly
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Family-Tree-Template.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Robust lightweight RFC-4180 CSV parser (handles quoted commas & CRLF) */
function parseCsvMatrix(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

const ALLOWED_TITLES: TitlePrefix[] = [
  '',
  'Mr.',
  'Mrs.',
  'Ms.',
  'Miss',
  'Master',
  'Dr.',
  'Prof.',
  'Shri',
  'Smt.',
];

function parseTitle(val: string): TitlePrefix {
  const clean = val.trim().toLowerCase().replace(/\.$/, '');
  const match = ALLOWED_TITLES.find((t) => t.toLowerCase().replace(/\.$/, '') === clean);
  return match || '';
}

function parseGender(val: string): { gender: Gender; recognized: boolean } {
  const g = val.trim().toLowerCase();
  if (!g) return { gender: 'male', recognized: false };
  if (['m', 'male', 'man', 'boy', 'husband', 'father'].includes(g)) {
    return { gender: 'male', recognized: true };
  }
  if (['f', 'female', 'woman', 'girl', 'wife', 'mother'].includes(g)) {
    return { gender: 'female', recognized: true };
  }
  return { gender: 'male', recognized: false };
}

function parseStatus(val: string): MaritalStatus {
  const s = val.trim().toLowerCase();
  if (s.includes('twice') || s.includes('2')) return 'married_twice';
  if (s.includes('widow')) return 'widowed';
  if (s.includes('divorc')) return 'divorced';
  if (s.includes('unmarr') || s.includes('single')) return 'unmarried';
  if (s.includes('marr')) return 'married';
  return 'unmarried';
}

function parseLate(val: string): boolean {
  const l = val.trim().toLowerCase();
  return ['yes', 'y', 'true', '1', 'late', 'deceased'].includes(l);
}

export function revalidateSpreadsheetRows(rows: ParsedSpreadsheetRow[]): ParsedSpreadsheetRow[] {
  const activeRows = rows.filter((r) => !r.skip);
  const nameCounts: Record<string, number> = {};
  activeRows.forEach((r) => {
    const key = normalizeSearchName(r.name);
    if (key) nameCounts[key] = (nameCounts[key] || 0) + 1;
  });

  return rows.map((r) => {
    if (r.skip) return { ...r, issues: [] };
    const issues: string[] = [];
    const cleanName = r.name.trim();
    const key = normalizeSearchName(cleanName);

    if (!cleanName) {
      issues.push('Missing name — enter a name or skip this row.');
    } else if ((nameCounts[key] || 0) > 1) {
      issues.push(`Duplicate name "${cleanName}" appears more than once.`);
    }

    if (r.fatherName.trim()) {
      const fk = normalizeSearchName(r.fatherName);
      if (!nameCounts[fk]) {
        issues.push(`Father "${r.fatherName}" is not listed as a row (will be added automatically).`);
      }
    }
    if (r.motherName.trim()) {
      const mk = normalizeSearchName(r.motherName);
      if (!nameCounts[mk]) {
        issues.push(`Mother "${r.motherName}" is not listed as a row (will be added automatically).`);
      }
    }
    if (r.spouseName.trim()) {
      const sk = normalizeSearchName(r.spouseName);
      if (!nameCounts[sk]) {
        issues.push(`Spouse "${r.spouseName}" is not listed as a row (will be added automatically).`);
      }
    }

    return { ...r, issues };
  });
}

export function parseSpreadsheetCsv(rawCsv: string): {
  rows: ParsedSpreadsheetRow[];
  error?: string;
} {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    return {
      rows: [],
      error: 'This file looks empty. Please download the template and fill in at least one row.',
    };
  }

  const headerMap: Record<string, number> = {};
  matrix[0].forEach((h, idx) => {
    headerMap[h.toLowerCase().replace(/[^a-z0-9]/g, '')] = idx;
  });

  const col = (row: string[], ...keys: string[]) => {
    for (const k of keys) {
      const idx = headerMap[k];
      if (idx !== undefined && row[idx] !== undefined) return row[idx].trim();
    }
    return '';
  };

  if (headerMap['name'] === undefined && headerMap['fullname'] === undefined) {
    return {
      rows: [],
      error: 'Could not find a "Name" column. Please use the spreadsheet template from this app.',
    };
  }

  const initial: ParsedSpreadsheetRow[] = matrix.slice(1).map((rawRow, i) => {
    const name = sanitizeText(col(rawRow, 'name', 'fullname'), 80);
    const genderRaw = col(rawRow, 'gender', 'sex');
    const gParsed = parseGender(genderRaw);
    const notes = sanitizeText(col(rawRow, 'notes', 'note', 'about'), 320);

    const parsed: ParsedSpreadsheetRow = {
      rowNumber: i + 2,
      name,
      title: parseTitle(col(rawRow, 'title', 'prefix')),
      gender: gParsed.gender,
      nickname: sanitizeText(col(rawRow, 'nickname', 'nick', 'petname'), 40),
      maritalStatus: parseStatus(col(rawRow, 'status', 'maritalstatus')),
      isLate: parseLate(col(rawRow, 'late', 'deceased', 'passedaway')),
      birthDate: sanitizeText(col(rawRow, 'birthyear', 'birthdate', 'born', 'dob'), 20),
      deathYear: sanitizeText(col(rawRow, 'passingyear', 'deathyear', 'died'), 12),
      hometown: sanitizeText(col(rawRow, 'city', 'hometown', 'village'), 60),
      fatherName: sanitizeText(col(rawRow, 'fathername', 'father'), 80),
      motherName: sanitizeText(col(rawRow, 'mothername', 'mother'), 80),
      spouseName: sanitizeText(col(rawRow, 'spousename', 'spouse', 'partner', 'husband', 'wife'), 80),
      notes,
      skip: false,
      issues: [],
    };
    if (genderRaw && !gParsed.recognized) {
      parsed.issues.push(`Gender "${genderRaw}" wasn't recognized — defaulting to Male.`);
    }
    return parsed;
  });

  const revalidated = revalidateSpreadsheetRows(initial).map((r, i) => {
    if (initial[i].issues.length > 0) {
      return { ...r, issues: [...initial[i].issues, ...r.issues] };
    }
    return r;
  });

  return { rows: revalidated };
}

/** Converts clean validated rows into a full connected FamilyTreeData object */
export function buildTreeFromSpreadsheetRows(
  rows: ParsedSpreadsheetRow[],
  treeTitle: string
): FamilyTreeData {
  const active = rows.filter((r) => !r.skip && r.name.trim().length > 0);
  const people: Record<string, Person> = {};
  const unions: FamilyTreeData['unions'] = {};
  const idByKey: Record<string, string> = {};

  const ensurePerson = (
    rawName: string,
    fallbackGender: Gender,
    fallbackTitle: TitlePrefix
  ): string => {
    const key = normalizeSearchName(rawName);
    if (idByKey[key]) return idByKey[key];
    const id = generateId('p');
    idByKey[key] = id;
    people[id] = {
      id,
      title: fallbackTitle,
      name: sanitizeText(rawName, 80),
      nameHi: '',
      nickname: '',
      gender: fallbackGender,
      isLate: false,
      maritalStatus: 'unmarried',
      album: [],
      parentUnionId: null,
      birthOrder: Object.keys(people).length,
    };
    return id;
  };

  // Pass 1: Create all explicit rows first so details & gender are exact
  active.forEach((r, idx) => {
    const key = normalizeSearchName(r.name);
    if (idByKey[key]) return;
    const id = generateId('p');
    idByKey[key] = id;
    people[id] = {
      id,
      title: r.title,
      name: sanitizeText(r.name, 80),
      nameHi: '',
      nickname: r.nickname,
      gender: r.gender,
      isLate: r.isLate,
      birthDate: r.birthDate,
      deathYear: r.deathYear,
      maritalStatus: r.spouseName ? (r.maritalStatus === 'unmarried' ? 'married' : r.maritalStatus) : r.maritalStatus,
      hometown: r.hometown,
      notes: r.notes,
      album: [],
      parentUnionId: null,
      birthOrder: idx,
    };
  });

  const findOrCreateUnion = (partnerA: string, partnerB?: string) => {
    const partners = partnerB && partnerB !== partnerA ? [partnerA, partnerB] : [partnerA];
    const existing = Object.values(unions).find((u) => {
      if (partners.length === 2) {
        return u.partnerIds.includes(partners[0]) && u.partnerIds.includes(partners[1]);
      }
      return u.partnerIds.length === 1 && u.partnerIds[0] === partners[0];
    });
    if (existing) return existing;

    const uid = generateId('u');
    const aUnions = Object.values(unions).filter((u) => u.partnerIds.includes(partners[0]));
    const order: 1 | 2 = aUnions.length >= 1 ? 2 : 1;
    const created = {
      id: uid,
      partnerIds: partners,
      order,
      status: 'active' as const,
      childrenIds: [] as string[],
    };
    unions[uid] = created;
    return created;
  };

  // Pass 2: Link spouses & parents cleanly
  active.forEach((r) => {
    const selfId = idByKey[normalizeSearchName(r.name)];
    if (!selfId) return;

    if (r.spouseName.trim()) {
      const spGender: Gender = people[selfId].gender === 'male' ? 'female' : 'male';
      const spTitle: TitlePrefix = spGender === 'male' ? 'Mr.' : 'Mrs.';
      const spId = ensurePerson(r.spouseName, spGender, spTitle);
      if (spId !== selfId) {
        findOrCreateUnion(selfId, spId);
        if (people[selfId].maritalStatus === 'unmarried') {
          people[selfId].maritalStatus = 'married';
        }
        if (people[spId].maritalStatus === 'unmarried') {
          people[spId].maritalStatus = 'married';
        }
      }
    }

    const fatherId = r.fatherName.trim() ? ensurePerson(r.fatherName, 'male', 'Mr.') : null;
    const motherId = r.motherName.trim() ? ensurePerson(r.motherName, 'female', 'Mrs.') : null;
    if (fatherId || motherId) {
      const union = fatherId && motherId
        ? findOrCreateUnion(fatherId, motherId)
        : findOrCreateUnion((fatherId || motherId)!);
      if (!union.childrenIds.includes(selfId)) {
        union.childrenIds.push(selfId);
        people[selfId].birthOrder = union.childrenIds.length - 1;
      }
      people[selfId].parentUnionId = union.id;
    }
  });

  return {
    treeTitle: treeTitle || 'Family Tree',
    version: 1,
    updatedAt: new Date().toISOString(),
    people,
    unions,
  };
}
