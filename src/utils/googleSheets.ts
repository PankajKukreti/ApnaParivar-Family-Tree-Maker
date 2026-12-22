import {
  FamilyTreeData,
  Gender,
  MaritalStatus,
  Person,
  TitlePrefix,
  Union,
} from '../types/family';
import { getParentIds, getUnionsForPerson } from './lineage';
import { generateId, sanitizeText } from './storage';

const SHEET_HEADER_ROW = [
  'Title',
  'Name',
  'Nickname',
  'Gender',
  'Late',
  'Birth Date',
  'Death Year',
  'Marital Status',
  'City',
  'Father',
  'Mother',
  'Spouse',
  'Notes',
  'Person ID',
  'Parent Union ID',
  'Birth Order',
  'Tree Title',
  'Updated At',
];

const SPREADSHEET_TITLE = 'ApnaParivar Family Trees';
const STORAGE_SHEET_ID_KEY = 'family_tree_v1_google_sheet_id';
const STORAGE_SHEET_TAB_KEY = 'family_tree_v1_google_sheet_tab';

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
}

export interface SheetMetadata {
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabs: SheetTabInfo[];
}

export class GoogleAuthExpiredError extends Error {
  constructor() {
    super('Your Google connection timed out. Tap Reconnect Google to continue.');
    this.name = 'GoogleAuthExpiredError';
  }
}

export function loadSavedSheetLink(): { spreadsheetId: string | null; tabName: string | null } {
  try {
    return {
      spreadsheetId: localStorage.getItem(STORAGE_SHEET_ID_KEY),
      tabName: localStorage.getItem(STORAGE_SHEET_TAB_KEY),
    };
  } catch {
    return { spreadsheetId: null, tabName: null };
  }
}

export function saveSheetLink(spreadsheetId: string | null, tabName: string | null): void {
  try {
    if (spreadsheetId) localStorage.setItem(STORAGE_SHEET_ID_KEY, spreadsheetId);
    else localStorage.removeItem(STORAGE_SHEET_ID_KEY);
    if (tabName) localStorage.setItem(STORAGE_SHEET_TAB_KEY, tabName);
    else localStorage.removeItem(STORAGE_SHEET_TAB_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearSavedSheetLink(): void {
  saveSheetLink(null, null);
}

async function googleFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }
  return res;
}

/** Find an existing ApnaParivar spreadsheet in the user's Drive (only files created by this app!) */
export async function findAppSpreadsheet(token: string): Promise<string | null> {
  const query = encodeURIComponent(
    `mimeType='application/vnd.google-apps.spreadsheet' and name='${SPREADSHEET_TITLE}' and trashed=false`
  );
  const res = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=5`,
    token
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { files?: Array<{ id: string }> };
  return json.files?.[0]?.id || null;
}

/** Create a brand-new ApnaParivar spreadsheet with the first tab */
export async function createAppSpreadsheet(
  token: string,
  firstTabName: string
): Promise<SheetMetadata> {
  const cleanTab = sanitizeTabName(firstTabName || 'Main Family');
  const res = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SPREADSHEET_TITLE },
      sheets: [
        {
          properties: {
            title: cleanTab,
            gridProperties: { frozenRowCount: 1, columnCount: SHEET_HEADER_ROW.length + 2 },
          },
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error('Could not create your Google Sheet. Please check permission and try again.');
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number } } }>;
  };
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data.properties.title,
    tabs: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 100,
    })),
  };
}

export async function fetchSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SheetMetadata | null> {
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,sheets.properties`,
    token
  );
  if (res.status === 404) return null;
  if (!res.ok) return null;
  const data = (await res.json()) as {
    spreadsheetId: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number } } }>;
  };
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data.properties.title,
    tabs: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 100,
    })),
  };
}

export async function addNewSheetTab(
  token: string,
  spreadsheetId: string,
  tabName: string
): Promise<SheetTabInfo> {
  const clean = sanitizeTabName(tabName);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: clean,
                gridProperties: { frozenRowCount: 1, columnCount: SHEET_HEADER_ROW.length + 2 },
              },
            },
          },
        ],
      }),
    }
  );
  if (!res.ok) {
    throw new Error('Could not add that tab. Make sure the tab name is unique.');
  }
  const data = (await res.json()) as {
    replies: Array<{ addSheet: { properties: { sheetId: number; title: string } } }>;
  };
  const props = data.replies[0].addSheet.properties;
  return { sheetId: props.sheetId, title: props.title, rowCount: 100 };
}

export function sanitizeTabName(raw: string): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, '').trim().slice(0, 40);
  return cleaned || 'Family Tree';
}

function escapeSheetTabForRange(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

/** Serialize FamilyTreeData to human-readable spreadsheet rows + lossless structural IDs */
export function serializeTreeToRows(tree: FamilyTreeData): string[][] {
  const rows: string[][] = [SHEET_HEADER_ROW];
  const peopleList = Object.values(tree.people).sort(
    (a, b) => a.birthOrder - b.birthOrder || a.name.localeCompare(b.name)
  );
  const nowIso = new Date().toISOString();

  // Also encode unions cleanly as a compact footer row marked __UNIONS__ so multi-marriages stay 100% lossless!
  for (const p of peopleList) {
    const parentIds = getParentIds(tree, p.id);
    const fatherId = parentIds.find((id) => tree.people[id]?.gender === 'male') || parentIds[0];
    const motherId = parentIds.find((id) => tree.people[id]?.gender === 'female') || (parentIds[1] !== fatherId ? parentIds[1] : undefined);
    const father = fatherId ? tree.people[fatherId]?.name || '' : '';
    const mother = motherId ? tree.people[motherId]?.name || '' : '';
    const unions = getUnionsForPerson(tree, p.id);
    const spouseNames = unions
      .flatMap((u) => u.partnerIds.filter((pid) => pid !== p.id))
      .map((pid) => tree.people[pid]?.name || '')
      .filter(Boolean)
      .join(' | ');

    rows.push([
      p.title,
      p.name,
      p.nickname || '',
      p.gender,
      p.isLate ? 'Yes' : 'No',
      p.birthDate || '',
      p.deathYear || '',
      p.maritalStatus,
      p.hometown || '',
      father,
      mother,
      spouseNames,
      p.notes || '',
      p.id,
      p.parentUnionId || '',
      String(p.birthOrder ?? 0),
      tree.treeTitle,
      nowIso,
    ]);
  }

  // Append union structure row (safe, plain text) so multi-marriages and ordering round-trip identically
  rows.push([
    '__UNIONS__',
    JSON.stringify(tree.unions),
    tree.treeSubtitle || '', // line under the title (e.g. family origin)
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    tree.treeTitle,
    nowIso,
  ]);

  return rows;
}

export interface LoadTabResult {
  tree: FamilyTreeData;
  updatedAt: string | null;
  personCount: number;
  notes: string[];
}

/** Read a tab's values and reconstruct FamilyTreeData safely (supports both app-saved and manually edited rows!) */
export async function loadTreeFromSheetTab(
  token: string,
  spreadsheetId: string,
  tabName: string
): Promise<LoadTabResult> {
  const range = encodeURIComponent(`${escapeSheetTabForRange(tabName)}!A1:R500`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  if (!res.ok) {
    throw new Error('Could not read that tab. It may have been renamed or removed.');
  }
  const json = (await res.json()) as { values?: string[][] };
  const allRows = json.values || [];
  if (allRows.length <= 1) {
    throw new Error('This tab appears empty right now.');
  }

  const notes: string[] = [];
  let unionsMap: Record<string, Union> = {};
  let detectedTitle = sanitizeText(tabName, 60) || 'Family Tree';
  let detectedSubtitle = '';
  let latestUpdatedAt: string | null = null;
  const people: Record<string, Person> = {};
  const manualLinks: Array<{
    personId: string;
    fatherName: string;
    motherName: string;
    spouseName: string;
  }> = [];

  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    if (!r || r.length === 0) continue;

    if (r[0] === '__UNIONS__') {
      try {
        const parsed = JSON.parse(r[1] || '{}');
        if (parsed && typeof parsed === 'object') {
          unionsMap = parsed as Record<string, Union>;
        }
      } catch {
        notes.push('Some link details were refreshed from names.');
      }
      if (r[16]) detectedTitle = sanitizeText(r[16], 60) || detectedTitle;
      if (r[17]) latestUpdatedAt = r[17];
      if (r[2]) detectedSubtitle = sanitizeText(r[2], 120);
      continue;
    }

    const name = sanitizeText(r[1] || '', 80);
    if (!name) {
      notes.push(`Skipped row ${i + 1} because the Name cell was empty.`);
      continue;
    }

    const rawGender = (r[3] || '').toLowerCase();
    const gender: Gender = rawGender.startsWith('f') ? 'female' : 'male';
    const rawTitle = (r[0] || '').trim() as TitlePrefix;
    const validTitles: TitlePrefix[] = ['Mr.', 'Mrs.', 'Miss', 'Ms.', 'Master', 'Dr.', ''];
    const title: TitlePrefix = validTitles.includes(rawTitle)
      ? rawTitle
      : gender === 'female'
        ? 'Mrs.'
        : 'Mr.';
    const isLate = /^(yes|true|1|late)$/i.test((r[4] || '').trim());
    const rawStatus = (r[7] || '').trim().toLowerCase() as MaritalStatus;
    const validStatuses: MaritalStatus[] = ['unmarried', 'married', 'married_twice', 'widowed', 'divorced'];
    const maritalStatus: MaritalStatus = validStatuses.includes(rawStatus)
      ? rawStatus
      : r[11]
        ? 'married'
        : 'unmarried';

    const id = (r[13] || '').trim() || generateId('p');
    const birthOrder = Number.parseInt(r[15] || '0', 10);
    if (r[16]) detectedTitle = sanitizeText(r[16], 60) || detectedTitle;
    if (r[17] && (!latestUpdatedAt || r[17] > latestUpdatedAt)) {
      latestUpdatedAt = r[17];
    }

    people[id] = {
      id,
      title,
      name,
      nameHi: '',
      nickname: sanitizeText(r[2] || '', 40),
      gender,
      isLate,
      birthDate: sanitizeText(r[5] || '', 24),
      deathYear: sanitizeText(r[6] || '', 12),
      maritalStatus,
      hometown: sanitizeText(r[8] || '', 60),
      notes: sanitizeText(r[12] || '', 400),
      album: [],
      parentUnionId: (r[14] || '').trim() || null,
      birthOrder: Number.isFinite(birthOrder) ? birthOrder : i,
    };

    if (!r[13]) {
      manualLinks.push({
        personId: id,
        fatherName: (r[9] || '').trim(),
        motherName: (r[10] || '').trim(),
        spouseName: (r[11] || '').split('|')[0].trim(),
      });
    }
  }

  // Filter unions to only reference existing people
  const cleanUnions: Record<string, Union> = {};
  for (const [uid, u] of Object.entries(unionsMap)) {
    const validPartners = (u.partnerIds || []).filter((id) => people[id]);
    const validKids = (u.childrenIds || []).filter((id) => people[id]);
    if (validPartners.length > 0 || validKids.length > 0) {
      cleanUnions[uid] = {
        ...u,
        partnerIds: validPartners,
        childrenIds: validKids,
      };
    }
  }

  // Also link manually typed rows (where elders added rows directly in Google Sheets!)
  const findByName = (nm: string) => {
    const target = nm.toLowerCase();
    if (!target) return null;
    return Object.values(people).find((p) => p.name.toLowerCase() === target) || null;
  };

  for (const link of manualLinks) {
    const p = people[link.personId];
    if (!p) continue;
    const dad = findByName(link.fatherName);
    const mom = findByName(link.motherName);
    if (dad || mom) {
      const targetUnion = Object.values(cleanUnions).find(
        (u) => (!dad || u.partnerIds.includes(dad.id)) && (!mom || u.partnerIds.includes(mom.id))
      );
      if (targetUnion) {
        if (!targetUnion.childrenIds.includes(p.id)) targetUnion.childrenIds.push(p.id);
        p.parentUnionId = targetUnion.id;
      } else {
        const uid = generateId('u');
        cleanUnions[uid] = {
          id: uid,
          partnerIds: [dad?.id, mom?.id].filter(Boolean) as string[],
          order: 1,
          status: 'active',
          childrenIds: [p.id],
        };
        p.parentUnionId = uid;
      }
    }
    const sp = findByName(link.spouseName);
    if (sp) {
      const exists = Object.values(cleanUnions).some(
        (u) => u.partnerIds.includes(p.id) && u.partnerIds.includes(sp.id)
      );
      if (!exists) {
        const uid = generateId('u');
        cleanUnions[uid] = {
          id: uid,
          partnerIds: [p.id, sp.id],
          order: 1,
          status: 'active',
          childrenIds: [],
        };
      }
    }
  }

  const personCount = Object.keys(people).length;
  if (personCount === 0) {
    throw new Error('No family members with names were found in this tab.');
  }

  return {
    tree: {
      treeTitle: detectedTitle,
      ...(detectedSubtitle ? { treeSubtitle: detectedSubtitle } : {}),
      version: 1,
      updatedAt: latestUpdatedAt || new Date().toISOString(),
      people,
      unions: cleanUnions,
    },
    updatedAt: latestUpdatedAt,
    personCount,
    notes,
  };
}

/** Check tab's last Updated At timestamp before saving to avoid clobbering someone else's update */
export async function peekTabLastUpdated(
  token: string,
  spreadsheetId: string,
  tabName: string
): Promise<string | null> {
  const range = encodeURIComponent(`${escapeSheetTabForRange(tabName)}!R2:R200`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { values?: string[][] };
  let latest: string | null = null;
  for (const row of json.values || []) {
    const val = row[0];
    if (val && (!latest || val > latest)) latest = val;
  }
  return latest;
}

/** Clear and write the FamilyTreeData cleanly to the selected tab */
export async function saveTreeToSheetTab(
  token: string,
  spreadsheetId: string,
  tabName: string,
  tree: FamilyTreeData
): Promise<{ updatedAt: string }> {
  const escapedTab = escapeSheetTabForRange(tabName);
  const clearRange = encodeURIComponent(`${escapedTab}!A1:Z500`);
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${clearRange}:clear`,
    token,
    { method: 'POST', body: JSON.stringify({}) }
  );

  const values = serializeTreeToRows(tree);
  const writeRange = encodeURIComponent(`${escapedTab}!A1:R${values.length}`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${writeRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );
  if (!res.ok) {
    throw new Error('Could not save to your Google Sheet. Please check permission and try again.');
  }
  return { updatedAt: values[1]?.[17] || new Date().toISOString() };
}
