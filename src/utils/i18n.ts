export type AppLang = 'en' | 'hi';

const LANG_KEY = 'family_tree_v1_lang';

export function loadAppLang(): AppLang {
  try {
    return window.localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function saveAppLang(lang: AppLang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

const DICT = {
  en: {
    searchPlaceholder: 'Search a name…',
    download: 'Download',
    downloadPdf: 'Download / Print',
    editMode: 'Edit Mode',
    done: 'Done',
    doneEditing: 'Done Editing',
    me: 'Me',
    menu: 'Menu',
    everyone: 'Everyone',
    myLine: 'My line',
    yourRoots: 'Your roots',
    yourFamily: 'Spouse & children',
    clear: 'Clear',
    undo: 'Undo',
    redo: 'Redo',
    googleSheets: 'Google Sheets',
    shareLink: 'Share view-only link',
    importCsv: 'Import spreadsheet',
    restoreBackup: 'Restore backup file',
    relationshipFinder: 'Relationship Finder',
    birthdaysDates: 'Birthdays & Dates',
    familyNotes: 'Family Notes',
    cardStyle: 'Card style',
    withPhotos: 'With photos',
    namesOnly: 'Names only',
    language: 'Language',
    quickStart: 'Quick Start Guide',
    faq: 'How It Works & FAQ',
    sendFeedback: 'Send feedback',
    installApp: 'Install on this device',
    startBlank: 'Start Blank Tree',
    resetExample: 'Start Over with Example',
    shareApp: 'Share ApnaParivar',
    signIn: 'Sign in with Google',
    signOut: 'Sign out',
    sectionFamily: 'Family & Sharing',
    sectionData: 'Backup & Data',
    sectionTools: 'Tools & Display',
    sectionHelp: 'Help & Guide',
    sectionManage: 'Manage Tree',
    addFirst: 'Add First',
    preparedFor: 'Chart prepared for',
    viewProfile: 'View profile',
    showMyTree: 'Show my family tree',
    showFamilyTree: 'Show family tree',
    thisIsMe: 'This is me',
    pinnedAsMe: 'Pinned as Me',
    signInToShare: 'Sign in to share',
    checkForUpdate: 'Check for update',
    messages: 'Messages',
    showOnTree: 'Show on tree',
    importBackup: 'Import & Backup',
    startOver: 'Start Over',
    updateReady: 'Checking…',
  },
  hi: {
    searchPlaceholder: 'नाम खोजें…',
    download: 'डाउनलोड',
    downloadPdf: 'PDF डाउनलोड',
    editMode: 'संपादन',
    done: 'हो गया',
    doneEditing: 'संपादन पूरा',
    me: 'मैं',
    menu: 'मेनू',
    everyone: 'सभी सदस्य',
    myLine: 'मेरा परिवार',
    yourRoots: 'आपके पूर्वज',
    yourFamily: 'जीवनसाथी और बच्चे',
    clear: 'हटाएँ',
    undo: 'पूर्ववत',
    redo: 'दोबारा',
    googleSheets: 'Google शीट',
    shareLink: 'देखने का लिंक शेयर करें',
    importCsv: 'स्प्रेडशीट अपलोड करें',
    restoreBackup: 'बैकअप वापस लाएँ',
    relationshipFinder: 'रिश्ता खोजें',
    birthdaysDates: 'जन्मदिन और तिथियाँ',
    familyNotes: 'परिवार के सुझाव',
    cardStyle: 'कार्ड शैली',
    withPhotos: 'फ़ोटो के साथ',
    namesOnly: 'केवल नाम',
    language: 'भाषा',
    quickStart: 'शुरू करने की गाइड',
    faq: 'कैसे काम करता है और सवाल',
    sendFeedback: 'सुझाव भेजें',
    installApp: 'ऐप इंस्टॉल करें',
    startBlank: 'खाली ट्री शुरू करें',
    resetExample: 'उदाहरण ट्री वापस लाएँ',
    shareApp: 'ApnaParivar शेयर करें',
    signIn: 'Google से साइन इन',
    signOut: 'साइन आउट',
    sectionFamily: 'परिवार और शेयरिंग',
    sectionData: 'बैकअप और डेटा',
    sectionTools: 'टूल और दिखावट',
    sectionHelp: 'मदद और गाइड',
    sectionManage: 'ट्री प्रबंधन',
    addFirst: 'पहला जोड़ें',
    preparedFor: 'चार्ट किनके लिए बनाया गया',
    viewProfile: 'प्रोफ़ाइल देखें',
    showMyTree: 'मेरा फैमिली ट्री दिखाएँ',
    showFamilyTree: 'फैमिली ट्री दिखाएँ',
    thisIsMe: 'यह मैं हूँ',
    pinnedAsMe: 'मैं (पिन)',
    signInToShare: 'शेयर करने के लिए साइन इन करें',
    checkForUpdate: 'अपडेट जाँचें',
    messages: 'संदेश',
    showOnTree: 'ट्री पर दिखाएँ',
    importBackup: 'आयात और बैकअप',
    startOver: 'फिर से शुरू करें',
    updateReady: 'जाँच रहे हैं…',
  },
} as const;

export type I18nKey = keyof typeof DICT.en;

export function t(lang: AppLang, key: I18nKey): string {
  return DICT[lang][key] ?? DICT.en[key];
}

/** Anti-scrape mailto builder — only constructs address on click */
export function openFeedbackEmail(category?: string, note?: string): void {
  const user = 'pdygsp';
  const domain = 'gmail.com';
  const tag = category ? ` (${category.charAt(0).toUpperCase()}${category.slice(1)})` : '';
  const subject = encodeURIComponent(`ApnaParivar feedback${tag}`);
  const detail = note && note.trim() ? `${note.trim()}\n\n` : '\n\n';
  const body = encodeURIComponent(`Hi Pankaj,\n\nHere is my feedback for ApnaParivar:\n\n${detail}`);
  window.location.href = `mailto:${user}@${domain}?subject=${subject}&body=${body}`;
}
