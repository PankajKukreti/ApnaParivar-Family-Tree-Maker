import { initializeApp, getApps } from 'firebase/app';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';

interface FirebaseWebConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

// Prefer environment variables (GitHub Actions Secrets / self-hosting).
// Safely load local firebase-applet-config.json only when present (so GitHub repos
// can delete it completely to stay clear of secret-scanning alerts without breaking builds).
const localConfigModules = import.meta.glob<FirebaseWebConfig | { default: FirebaseWebConfig }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const rawLocalModule = Object.values(localConfigModules)[0];
const localConfig: FirebaseWebConfig = rawLocalModule
  ? 'default' in rawLocalModule
    ? rawLocalModule.default
    : rawLocalModule
  : {};

const firebaseConfig: FirebaseWebConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || localConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || localConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || localConfig.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || localConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || localConfig.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || localConfig.appId || '',
};

const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let auth: Auth | null = null;
if (isFirebaseConfigured) {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
}

/** Firebase app (for the private share links), or null when Firebase keys are not set up */
export function getFirebaseAppOrNull() {
  return isFirebaseConfigured && getApps().length > 0 ? getApps()[0] : null;
}

/** Signed-in owner id, or null */
export function getSignedInUid(): string | null {
  return auth?.currentUser?.uid ?? null;
}

/** Signed-in user email (lowercase), or null */
export function getSignedInEmail(): string | null {
  return auth?.currentUser?.email?.toLowerCase() ?? null;
}

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

const provider = new GoogleAuthProvider();
GOOGLE_WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory token cache — never stored in localStorage or sessionStorage!
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export interface GoogleSession {
  user: User;
  accessToken: string | null;
}

export function initGoogleAuth(
  onUserChange: (session: GoogleSession | null) => void
): () => void {
  if (!auth) {
    onUserChange(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onUserChange({ user, accessToken: cachedAccessToken });
    } else {
      cachedAccessToken = null;
      if (!isSigningIn) {
        onUserChange(null);
      }
    }
  });
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string }> {
  if (!auth) {
    throw new Error(
      'Google Sheets sign-in is not configured on this copy yet. Your tree still saves safely on this device.'
    );
  }
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not connect to Google Sheets. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signInViewerWithGoogle(): Promise<User> {
  if (!auth) {
    throw new Error('Google sign-in is not configured on this copy yet.');
  }
  const viewerProvider = new GoogleAuthProvider();
  viewerProvider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, viewerProvider);
  return result.user;
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleAccessToken(): void {
  cachedAccessToken = null;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  if (!auth) {
    throw new Error(
      'Google Sheets sign-in is not configured on this copy yet. Your tree still saves safely on this device.'
    );
  }
  await signInWithRedirect(auth, provider);
}

/** Plain-English error message always displaying the exact live hostname so users spot old links/unauthorized domains */
export function formatGoogleAuthError(err: unknown): {
  message: string;
  suggestRedirect: boolean;
  suggestBrowserCopy: boolean;
} {
  const code = (err as { code?: string })?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const rawMsg = err instanceof Error ? err.message : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      message: 'Sign-in window closed before finishing. Tap Sign in to try again.',
      suggestRedirect: false,
      suggestBrowserCopy: false,
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      message: `Your browser blocked the sign-in window on ${host || 'this site'}. Try full-page sign-in below.`,
      suggestRedirect: true,
      suggestBrowserCopy: true,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message: `Sign-in is not enabled for ${host || 'this domain'} yet. Check Authorized domains or open the main link.`,
      suggestRedirect: false,
      suggestBrowserCopy: true,
    };
  }
  if (code === 'auth/operation-not-supported-in-this-environment' || /disallowed_useragent|webview/i.test(rawMsg)) {
    return {
      message: 'Google sign-in works best in Chrome or Safari. Copy the link and open it in your browser.',
      suggestRedirect: false,
      suggestBrowserCopy: true,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: 'No internet connection right now. Check your network and try again.',
      suggestRedirect: false,
      suggestBrowserCopy: false,
    };
  }
  return {
    message:
      rawMsg ||
      `Could not complete sign-in on ${host || 'this page'}. Try full-page sign-in or open in your browser.`,
    suggestRedirect: true,
    suggestBrowserCopy: true,
  };
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  if (auth) {
    await auth.signOut();
  }
}
