import { initializeApp } from 'firebase/app';
import { getMessaging, type Messaging } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: 'AIzaSyAuhc-jeprRwffHVju-phyP4A4S5zIGXXc',
  authDomain: 'ventally-app-s1jebo.firebaseapp.com',
  projectId: 'ventally-app-s1jebo',
  storageBucket: 'ventally-app-s1jebo.firebasestorage.app',
  messagingSenderId: '477948157179',
  appId: '1:477948157179:web:d7545f9b89b593145c245e',
};

const app = initializeApp(firebaseConfig);

// Firebase Messaging requires a secure context (HTTPS or localhost).
// Initialize lazily so the app doesn't crash when accessed over plain HTTP (e.g. LAN IPs in dev).
let _messaging: Messaging | null = null;

export const getMessagingInstance = (): Messaging | null => {
  if (_messaging) return _messaging;
  const isSecure =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecure) {
    console.warn('[Firebase] Messaging disabled — not a secure context (requires HTTPS or localhost).');
    return null;
  }
  try {
    _messaging = getMessaging(app);
    return _messaging;
  } catch (e) {
    console.warn('[Firebase] getMessaging() failed:', e);
    return null;
  }
};

// Legacy named export for files that still import `messaging` directly.
// Will be null on non-secure contexts — use getMessagingInstance() for new code.
export const messaging = (() => {
  try {
    const isSecure =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');
    if (!isSecure) return null;
    return getMessaging(app);
  } catch {
    return null;
  }
})() as Messaging;

export default app;
