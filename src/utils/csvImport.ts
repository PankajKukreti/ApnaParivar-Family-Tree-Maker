import {
  FamilyTreeData,
  Gender,
  MaritalStatus,
  Person,
  TitlePrefix,
} from '../types/family';
import { generateId, sanitizeText } from './storage';
import { isUnknownName, normalizeSearchName } from './lineage';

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
  /** Optional row number from the "No." column — used only to tell apart people with the same name */
  personNo: string;
  /** Optional first husband/wife for people who married twice */
  firstSpouseName: string;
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
  'No.',
  'First Spouse (if married twice)',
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
  // Columns: Name, Gender, Title, Nickname, Status, Late, Birth Year, Passing Year, City,
  //          Father Name, Mother Name, Spouse Name, Notes, No., First Spouse (if married twice)
  const examples = [
    ['Rajesh Gupta', 'Male', 'Mr.', 'Raju', 'Married twice', 'No', '1958', '', 'Jaipur', '', '', 'Sunita Gupta',
      'Example: married twice — first wife goes in "First Spouse"', '1', 'Meena Gupta'],
    ['Meena Gupta', 'Female', 'Mrs.', '', 'Married', 'Yes', '1960', '1985', 'Jaipur', '', '', 'Rajesh Gupta',
      'Example: first wife — Late = Yes because she passed away', '2', ''],
    ['Sunita Gupta', 'Female', 'Mrs.', 'Suni', 'Married', 'No', '1963', '', 'Jaipur', '', '', 'Rajesh Gupta',
      'Example: wife who married into the family', '3', ''],
    ['Aarav Gupta', 'Male', 'Mr.', 'Aaru', 'Married', 'No', '1988', '', 'Jaipur', 'Rajesh Gupta', 'Sunita Gupta', '',
      "Example: child — linked by the parents' names", '4', ''],
    ['Rohan Gupta', 'Male', 'Mr.', '', 'Unmarried', 'No', '1990', '', 'Delhi', 'Rajesh Gupta', '', '',
      "Example: mother not known — leave Mother Name empty", '5', ''],
    ['Aarav Gupta', 'Male', 'Master', '', 'Unmarried', 'No', '2015', '', 'Jaipur', '4', '', '',
      "Example: same name twice — write the father's No. (4) instead of his name", '6', ''],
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
  const noCounts: Record<string, number> = {};
  activeRows.forEach((r) => {
    const n = (r.personNo || '').trim();
    if (n) noCounts[n] = (noCounts[n] || 0) + 1;
  });

  return rows.map((r) => {
    if (r.skip) return { ...r, issues: [] };
    const issues: string[] = [];
    const cleanName = r.name.trim();
    const key = normalizeSearchName(cleanName);

    const myNo = (r.personNo || '').trim();

    if (!cleanName) {
      issues.push('Missing name — enter a name or skip this row.');
    } else if ((nameCounts[key] || 0) > 1 && !myNo) {
      issues.push(`Same name "${cleanName}" is used more than once — add a No. to tell them apart.`);
    }
    if (myNo && (noCounts[myNo] || 0) > 1) {
      issues.push(`No. ${myNo} is used more than once — each person needs their own No.`);
    }

    // Each link can be a name, or a No. when two people share the same name
    const checkLink = (label: string, value: string) => {
      const v = (value || '').trim();
      if (!v) return;
      if (noCounts[v]) return; // matches a No.
      if (/^\d+$/.test(v)) {
        issues.push(`${label} No. ${v} is not in the list — please check the number.`);
        return;
      }
      const k = normalizeSearchName(v);
      if (!nameCounts[k]) {
        issues.push(`${label} "${v}" is not listed as a row (will be added automatically).`);
      } else if (nameCounts[k] > 1) {
        issues.push(`Two people are named "${v}" — write their No. as ${label.toLowerCase()} instead of the name.`);
      }
    };
    checkLink('Father', r.fatherName);
    checkLink('Mother', r.motherName);
    checkLink('Spouse', r.spouseName);
    checkLink('First spouse', r.firstSpouseName || '');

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
      personNo: sanitizeText(col(rawRow, 'no', 'number', 'personno', 'serialno', 'sno'), 12),
      firstSpouseName: sanitizeText(
        col(rawRow, 'firstspouseifmarriedtwice', 'firstspouse', 'previousspousename', 'previousspouse', 'earlierspouse'),
        80
      ),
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
    const unknown = isUnknownName(rawName);
    const key = normalizeSearchName(rawName);
    if (!unknown && key && idByKey[key]) return idByKey[key];
    const id = generateId('p');
    if (!unknown && key) idByKey[key] = id;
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

  // Rows with a No. get their own person even if the name repeats; links may use the No.
  const idByNo: Record<string, string> = {};
  const rowIdOf = new Map<ParsedSpreadsheetRow, string>();
  const resolveRef = (raw: string, fallbackGender: Gender, fallbackTitle: TitlePrefix): string => {
    const v = raw.trim();
    if (idByNo[v]) return idByNo[v];
    return ensurePerson(v, fallbackGender, fallbackTitle);
  };

  // Pass 1: Create all explicit rows first so details & gender are exact
  active.forEach((r, idx) => {
    const unknown = isUnknownName(r.name);
    const key = normalizeSearchName(r.name);
    const no = (r.personNo || '').trim();
    if (!unknown && (!no || idByNo[no])) {
      // Old behaviour for rows without a No.: same real name = same person
      if (key && idByKey[key]) {
        rowIdOf.set(r, idByKey[key]);
        return;
      }
    }
    const id = generateId('p');
    if (no && !idByNo[no]) idByNo[no] = id;
    if (!unknown && key && !idByKey[key]) idByKey[key] = id; // first real person with this name answers name links
    rowIdOf.set(r, id);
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
  const firstSpouseUnionIds = new Set<string>();
  active.forEach((r) => {
    const selfId = rowIdOf.get(r);
    if (!selfId) return;

    const spGender: Gender = people[selfId].gender === 'male' ? 'female' : 'male';
    const spTitle: TitlePrefix = spGender === 'male' ? 'Mr.' : 'Mrs.';

    // First husband/wife (married twice) — shown as the earlier spouse
    if ((r.firstSpouseName || '').trim()) {
      const fsId = resolveRef(r.firstSpouseName, spGender, spTitle);
      if (fsId !== selfId) {
        firstSpouseUnionIds.add(findOrCreateUnion(selfId, fsId).id);
        people[selfId].maritalStatus = 'married_twice';
        if (people[fsId].maritalStatus === 'unmarried') people[fsId].maritalStatus = 'married';
      }
    }

    if (r.spouseName.trim()) {
      const spId = resolveRef(r.spouseName, spGender, spTitle);
      if (spId !== selfId) {
        findOrCreateUnion(selfId, spId);
        if (people[selfId].maritalStatus === 'unmarried') {
          people[selfId].maritalStatus = 'married';
        }        if (people[spId].maritalStatus === 'unmarried') {
          people[spId].maritalStatus = 'married';
        }
      }
    }

    const fatherId = r.fatherName.trim() ? resolveRef(r.fatherName, 'male', 'Mr.') : null;
    const motherId = r.motherName.trim() ? resolveRef(r.motherName, 'female', 'Mrs.') : null;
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

  // Married twice: first marriage = order 1 & "previous", later marriage = order 2 & current
  firstSpouseUnionIds.forEach((fuid) => {
    const fu = unions[fuid];
    if (!fu) return;
    fu.order = 1;
    fu.status = 'previous';
    Object.values(unions).forEach((u) => {
      if (u.id !== fu.id && u.partnerIds.length === 2 && u.partnerIds.some((pid) => fu.partnerIds.includes(pid))) {
        const shared = u.partnerIds.find((pid) => fu.partnerIds.includes(pid));
        // only the person who married twice (shared partner) gets a second, current marriage
        if (shared && people[shared]?.maritalStatus === 'married_twice') u.order = 2;
      }
    });
  });

  // Title from the eldest person's surname when the tree has no name yet (e.g. "Dhyani Family Tree");
  // first row's note starting with "Family origin:" becomes the line under the title
  let finalTitle = treeTitle || 'Family Tree';
  const firstRow = active[0];
  if (/^\s*family tree\s*$/i.test(finalTitle) && firstRow) {
    const parts = firstRow.name.trim().split(/\s+/);
    if (parts.length >= 2) finalTitle = `${parts[parts.length - 1]} Family Tree`;
  }
  const originMatch = firstRow?.notes.match(/family origin:\s*(.+)$/i);
  const treeSubtitle = originMatch ? originMatch[1].trim().slice(0, 120) : undefined;

  return {
    treeTitle: finalTitle,
    ...(treeSubtitle ? { treeSubtitle } : {}),
    version: 1,
    updatedAt: new Date().toISOString(),
    people,
    unions,
  };
}
