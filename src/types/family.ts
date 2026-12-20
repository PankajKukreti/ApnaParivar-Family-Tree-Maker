export type Gender = 'male' | 'female';

export type TitlePrefix =
  | ''
  | 'Mr.'
  | 'Mrs.'
  | 'Ms.'
  | 'Miss'
  | 'Master'
  | 'Dr.'
  | 'Prof.'
  | 'Shri'
  | 'Smt.';

export type MaritalStatus =
  | 'unmarried'
  | 'married'
  | 'widowed'
  | 'divorced'
  | 'married_twice';

export type UnionStatus = 'active' | 'widowed' | 'divorced' | 'previous';

export type RoleMode = 'guest' | 'master';

export interface PhotoItem {
  id: string;
  dataUrl: string;
  caption: string;
  year?: string;
}

export interface Person {
  id: string;
  title: TitlePrefix;
  name: string;
  /** Reserved for future v2 Hindi mode — hidden in v1 UI */
  nameHi?: string;
  /** Optional searchable pet/nick name */
  nickname?: string;
  gender: Gender;
  isLate: boolean;
  /** Optional birthday — strictly hidden when blank */
  birthDate?: string;
  /** Optional passing year (relevant when isLate is true) */
  deathYear?: string;
  maritalStatus: MaritalStatus;
  hometown?: string;
  notes?: string;
  /** Optional compressed thumbnail replacing contact-book initial circle */
  photoUrl?: string;
  /** Optional profile cover photo banner */
  coverUrl?: string;
  /** Extra family photos lazy-loaded inside the detail drawer */
  album: PhotoItem[];
  /** Union ID of the parents this person belongs to (null for root founders) */
  parentUnionId: string | null;
  /** Birth order index among siblings (0-based) */
  birthOrder: number;
}

export interface Union {
  id: string;
  partnerIds: string[];
  order: 1 | 2;
  status: UnionStatus;
  childrenIds: string[];
}

export interface FamilyTreeData {
  treeTitle: string;
  /** Optional short line under the title, e.g. family origin */
  treeSubtitle?: string;
  version: number;
  updatedAt: string;
  people: Record<string, Person>;
  unions: Record<string, Union>;
}

export interface Suggestion {
  id: string;
  personId: string;
  personName: string;
  author: string;
  message: string;
  fieldHint?: string;
  suggestedValue?: string;
  createdAt: string;
  status: 'open' | 'approved' | 'dismissed';
}

export interface FeedbackEntry {
  id: string;
  message: string;
  category: 'suggestion' | 'bug' | 'general';
  createdAt: string;
}

export interface EncouragementState {
  visitDates: string[];
  actionsCount: number;
  dismissedMessageId?: string;
}

export const TITLE_OPTIONS: TitlePrefix[] = [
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

export const MARITAL_LABELS: Record<MaritalStatus, string> = {
  unmarried: 'Unmarried',
  married: 'Married',
  widowed: 'Widowed',
  divorced: 'Divorced',
  married_twice: 'Married twice',
};
