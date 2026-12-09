import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, setDoc, deleteDoc, getDoc, type Firestore,
} from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth';
import type { Backend } from './backend';

const LS_KEY = 'pp-firebase-config';

/** Firebase config comes from .env (VITE_FIREBASE_*) or from Settings (saved on this device). */
export function getFirebaseConfig(): FirebaseOptions | null {
  const env = import.meta.env;
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    };
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Accepts either JSON or the JS snippet Firebase console shows (`const firebaseConfig = {...}`). */
export function saveFirebaseConfig(text: string | null) {
  if (!text) return localStorage.removeItem(LS_KEY);
  const body = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const json = body.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'/g, '"').replace(/,\s*}/g, '}');
  const cfg = JSON.parse(json);
  if (!cfg.apiKey || !cfg.projectId) throw new Error('Config needs at least apiKey and projectId');
  localStorage.setItem(LS_KEY, JSON.stringify(cfg));
}

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

export function firebase() {
  const cfg = getFirebaseConfig();
  if (!cfg) return null;
  if (!app) {
    app = initializeApp(cfg);
    // Offline-first: Firestore keeps a persistent cache in IndexedDB and queues writes while offline.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    auth = getAuth(app);
  }
  return { app: app!, db: db!, auth: auth! };
}

/** Cloud backend: users/{uid}/visits, users/{uid}/photos, users/{uid}/photoData, users/{uid}/meta/{settings|wishlist} */
export function createCloudBackend(uid: string): Backend {
  const { db } = firebase()!;
  const base = `users/${uid}`;
  const clean = (o: any) => JSON.parse(JSON.stringify(o)); // strip undefined

  return {
    kind: 'cloud',
    watchCollection(col, cb) {
      return onSnapshot(collection(db, base, col), (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }))));
    },
    watchDoc(name, cb) {
      return onSnapshot(doc(db, base, 'meta', name), (snap) => cb(snap.exists() ? snap.data() : undefined));
    },
    // Writes resolve once queued locally; don't await server round-trips so the app stays snappy offline.
    async put(col, id, data) { void setDoc(doc(db, base, col, id), clean({ ...data, id })); },
    async remove(col, id) { void deleteDoc(doc(db, base, col, id)); },
    async putDoc(name, data) { void setDoc(doc(db, base, 'meta', name), clean(data)); },
    async getPhotoData(id) {
      const snap = await getDoc(doc(db, base, 'photoData', id));
      return snap.exists() ? (snap.data().data as string) : undefined;
    },
    async putPhotoData(id, dataUrl) { void setDoc(doc(db, base, 'photoData', id), { data: dataUrl }); },
    async removePhotoData(id) { void deleteDoc(doc(db, base, 'photoData', id)); },
  };
}
