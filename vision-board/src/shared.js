import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// Safely loading specific Firebase configuration
const defaultConfig = {
    apiKey: "AIzaSyDL9UoEEP3S-iX4hqTOwxwsWy2zVunxBjY",
    authDomain: "ank-and-amy.firebaseapp.com",
    projectId: "ank-and-amy",
    storageBucket: "ank-and-amy.firebasestorage.app",
    messagingSenderId: "4040638043",
    appId: "1:4040638043:web:6a21055be91528a538497e"
};
let fbConfig;
try {
    fbConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : defaultConfig;
} catch {
    fbConfig = defaultConfig;
}

const app = initializeApp(fbConfig);
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
// Keep a copy of the data on this device, so lists show instantly on the next visit and then update live.
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const appId = typeof __app_id !== 'undefined' ? __app_id : 'ank-and-amy-app';

export const START_DATE = '2026-08-03T22:00:00';
export const ACTIVITY_STORAGE_KEY = 'mb_last_active';
export const INACTIVITY_LIMIT_MS = 2 * 60 * 1000; // re-lock after this long idle

// The Christmas surprise unlocks at local midnight on Christmas Eve. Santa stops flying after Epiphany;
// the /christmas page itself stays reachable. Add ?preview to any URL to see it early.
export const CHRISTMAS_DAY = new Date('2026-12-24T00:00:00');
const SANTA_UNTIL = new Date('2027-01-07T00:00:00');
export const XMAS_OPENED_KEY = 'xmas_opened'; // after the first unwrap, the home-page present tucks into a corner
export const isPreview = () => new URLSearchParams(window.location.search).has('preview');
export const isChristmasOpen = () => isPreview() || Date.now() >= CHRISTMAS_DAY.getTime();
export const isSantaFlying = () => isPreview() || (isChristmasOpen() && Date.now() < SANTA_UNTIL.getTime());

// Home-page decorate-together tree: up from 1 to 25 December (gone on the 26th). Separate from the /christmas surprise.
export const isTreeSeason = (now = new Date()) => now.getMonth() === 11 && now.getDate() <= 25;
console.assert(isTreeSeason(new Date(2026, 11, 1)) && isTreeSeason(new Date(2026, 11, 25, 23)) && !isTreeSeason(new Date(2026, 11, 26)) && !isTreeSeason(new Date(2026, 10, 30)), 'tree season');

// Phones: iPhones play web audio on the "ambient" channel, which the ring/silent switch mutes, so it seemed
// to work only on laptops. "playback" (Safari 17+) plays it like a video. Call inside a tap; older browsers ignore it.
export const newAudioContext = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.(); // phones can start it suspended even inside a tap
    return ctx;
};

export const isSessionActive = () => {
    try {
        return Date.now() - Number(localStorage.getItem(ACTIVITY_STORAGE_KEY) || 0) < INACTIVITY_LIMIT_MS;
    } catch { return false; }
};
