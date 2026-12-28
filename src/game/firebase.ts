import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getAuthErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('popup-closed-by-user')) {
    return 'Google sign-in window was closed.';
  }
  if (raw.includes('popup-blocked')) {
    return 'Browser blocked the sign-in popup. Please allow popups for this site.';
  }
  if (raw.includes('unauthorized-domain')) {
    return 'This preview domain is not authorized for Google Sign-In yet.';
  }
  return 'Could not sign in with Google. You can still save and load files directly on your device.';
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAccount() {
  return signOut(auth);
}
