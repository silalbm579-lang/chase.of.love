import { Analytics, getAnalytics, isSupported } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';

// User-provided Firebase Web App configuration (chase-of-love)
const firebaseConfig = {
  apiKey: 'AIzaSyDDiIsgcpRBVWwfb3PyMhsyWj8KGWlSI3Y',
  authDomain: 'chase-of-love.firebaseapp.com',
  projectId: 'chase-of-love',
  storageBucket: 'chase-of-love.firebasestorage.app',
  messagingSenderId: '549361005715',
  appId: '1:549361005715:web:51595f7fee931003e34966',
  measurementId: 'G-B2Q2HCC2P3',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  void isSupported().then((supported) => {
    if (supported) {
      try {
        analytics = getAnalytics(app);
      } catch {
        // Ignore Analytics initialization errors in restricted iframe environments
      }
    }
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface HighScoreEntry {
  id: string;
  name: string;
  score: number;
  distance: number;
  hearts: number;
  levelId?: number;
  gameMode?: 'story' | 'endless';
  createdAtMs: number;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  highScore: number;
  bestDistance: number;
  totalHearts: number;
  totalRuns: number;
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  highScore: number;
  bestDistance: number;
  hearts: number;
  isPublic: boolean;
}

export interface GameRunRecord {
  id: string;
  uid: string;
  score: number;
  distance: number;
  hearts: number;
  maxMultiplier: number;
  createdAtMs: number;
}

export function sanitizeHighScoreName(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim().slice(0, 40);
  return trimmed.length > 0 ? trimmed : 'Anonymous';
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw || 'Runner').trim().slice(0, 60);
  return trimmed.length > 0 ? trimmed : 'Runner';
}

function sanitizePhotoUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 512) return undefined;
  return trimmed;
}

function clampInt(value: number, min: number, max: number): number {
  const rounded = Math.round(Number.isFinite(value) ? value : min);
  return Math.max(min, Math.min(max, rounded));
}

const ANTI_CHEAT_MAX_SCORE = 50000;
const ANTI_CHEAT_MAX_DISTANCE = 15000;
const ANTI_CHEAT_MIN_DURATION_SEC = 1.0;
const ANTI_CHEAT_MAX_SCORE_PER_SECOND = 1500;
const ANTI_CHEAT_MAX_DISTANCE_PER_SECOND = 42;

// Obfuscation constants so no plain `score` key or raw value is transmitted/stored
const OBF_MULTIPLIER = 73;
const OBF_OFFSET = 19483;

export class AntiCheatRejectionError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'AntiCheatRejectionError';
  }
}

function encodeObfuscatedMetric(plainVal: number): number {
  return Math.round(plainVal) * OBF_MULTIPLIER + OBF_OFFSET;
}

function decodeObfuscatedMetric(encodedVal: unknown): number | null {
  if (typeof encodedVal !== 'number' || !Number.isFinite(encodedVal)) {
    return null;
  }
  const shifted = encodedVal - OBF_OFFSET;
  if (shifted < 0 || shifted % OBF_MULTIPLIER !== 0) {
    return null;
  }
  const decoded = shifted / OBF_MULTIPLIER;
  return Number.isInteger(decoded) && decoded >= 0 ? decoded : null;
}

function computeIntegrityChecksum(
  playerName: string,
  pts: number,
  dist: number,
  durSec: number
): string {
  const raw = `${playerName}|${pts}|${dist}|${Math.round(durSec * 10)}|col_ac_v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x5f3759df;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ (ch + i)) >>> 0;
  }
  return `${h1.toString(36)}_${h2.toString(36)}`;
}

function validateRunAntiCheat(
  pts: number,
  dist: number,
  durSec: number
): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(pts) || !Number.isFinite(dist) || !Number.isFinite(durSec)) {
    return { ok: false, reason: 'Score rejected: invalid numeric run metrics.' };
  }
  if (pts < 0 || pts > ANTI_CHEAT_MAX_SCORE) {
    return {
      ok: false,
      reason: `Score rejected: exceeds maximum allowed limit of ${ANTI_CHEAT_MAX_SCORE.toLocaleString()}.`,
    };
  }
  if (dist < 0 || dist > ANTI_CHEAT_MAX_DISTANCE) {
    return {
      ok: false,
      reason: `Score rejected: distance (${dist} m) exceeds maximum possible limit.`,
    };
  }
  if (durSec < ANTI_CHEAT_MIN_DURATION_SEC) {
    return {
      ok: false,
      reason: 'Score rejected: run duration is too short to be valid.',
    };
  }
  const maxPossibleDistForTime = durSec * ANTI_CHEAT_MAX_DISTANCE_PER_SECOND + 25;
  if (dist > maxPossibleDistForTime) {
    return {
      ok: false,
      reason: 'Score rejected: distance traveled exceeds physical speed limit.',
    };
  }
  const ptsPerSecond = pts / durSec;
  if (ptsPerSecond > ANTI_CHEAT_MAX_SCORE_PER_SECOND) {
    return {
      ok: false,
      reason: 'Score rejected: points per second exceeds physical gameplay limit.',
    };
  }
  return { ok: true };
}

export async function saveHighScore(entry: {
  name?: string | null;
  score: number;
  distance?: number;
  runDuration?: number;
  hearts?: number;
  levelId?: number;
  gameMode?: 'story' | 'endless';
}): Promise<string> {
  const path = 'highScores';
  const safeName = sanitizeHighScoreName(entry.name);

  const rawPoints = Math.round(Number(entry.score));
  const rawDistance = Math.round(Number(entry.distance ?? 0));
  const rawDuration = Number(entry.runDuration ?? 0);
  const safeHearts = clampInt(entry.hearts ?? 0, 0, 1000000);

  // Anti-cheat validation before touching Firestore
  const validation = validateRunAntiCheat(rawPoints, rawDistance, rawDuration);
  if (!validation.ok) {
    console.warn('[Anti-Cheat]', validation.reason, {
      pts: rawPoints,
      dist: rawDistance,
      durSec: rawDuration,
    });
    throw new AntiCheatRejectionError(validation.reason);
  }

  const safeDuration = Number(rawDuration.toFixed(2));
  const obfuscatedMetric = encodeObfuscatedMetric(rawPoints);
  const checksum = computeIntegrityChecksum(safeName, rawPoints, rawDistance, safeDuration);

  // Note: Do not send a plain `score` key to Firestore
  const payload: Record<string, unknown> = {
    name: safeName,
    metricCode: obfuscatedMetric,
    chk: checksum,
    distVal: rawDistance,
    hrtsVal: safeHearts,
    durSec: safeDuration,
    gameMode: entry.gameMode === 'endless' ? 'endless' : 'story',
    createdAt: serverTimestamp(),
  };

  if (typeof entry.levelId === 'number' && Number.isFinite(entry.levelId)) {
    payload.levelId = clampInt(entry.levelId, 1, 30);
  }

  try {
    const docRef = await addDoc(collection(db, path), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeHighScores(
  onData: (entries: HighScoreEntry[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'highScores';
  const q = query(collection(db, path), orderBy('metricCode', 'desc'), limit(10));

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: HighScoreEntry[] = [];
      for (const d of snapshot.docs) {
        const data = d.data();
        const safeName = sanitizeHighScoreName(
          typeof data.name === 'string' ? data.name : 'Anonymous'
        );
        const decodedPoints = decodeObfuscatedMetric(data.metricCode);
        if (decodedPoints === null) continue;

        const distVal = Number(data.distVal) || 0;
        const durSec = Number(data.durSec) || 0;
        if (typeof data.chk === 'string') {
          const expectedChk = computeIntegrityChecksum(safeName, decodedPoints, distVal, durSec);
          if (data.chk !== expectedChk) continue;
        }
        if (!validateRunAntiCheat(decodedPoints, distVal, durSec).ok) continue;

        const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
        entries.push({
          id: d.id,
          name: safeName,
          score: decodedPoints,
          distance: distVal,
          hearts: Number(data.hrtsVal) || 0,
          levelId: typeof data.levelId === 'number' ? data.levelId : undefined,
          gameMode: data.gameMode === 'endless' ? 'endless' : 'story',
          createdAtMs: ts,
        });
      }
      onData(entries);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error details already logged and forwarded to onError for UI handling
      }
    }
  );
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

export async function ensurePlayerProfile(user: User): Promise<PlayerProfile> {
  const path = `players/${user.uid}`;
  const ref = doc(db, 'players', user.uid);
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const photoURL = sanitizePhotoUrl(user.photoURL);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName || displayName),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : photoURL,
        highScore: Number(data.highScore) || 0,
        bestDistance: Number(data.bestDistance) || 0,
        totalHearts: Number(data.totalHearts) || 0,
        totalRuns: Number(data.totalRuns) || 0,
      };
    }

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      highScore: 0,
      bestDistance: 0,
      totalHearts: 0,
      totalRuns: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      photoURL,
      highScore: 0,
      bestDistance: 0,
      totalHearts: 0,
      totalRuns: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordCompletedRun(
  user: User,
  run: { score: number; distance: number; hearts: number; maxMultiplier: number }
): Promise<PlayerProfile> {
  const safeScore = clampInt(run.score, 0, 10000000);
  const safeDistance = clampInt(run.distance, 0, 1000000);
  const safeHearts = clampInt(run.hearts, 0, 1000000);
  const safeMultiplier = clampInt(run.maxMultiplier, 1, 5);
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const photoURL = sanitizePhotoUrl(user.photoURL);

  const runId = `run_${user.uid.slice(0, 12)}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const runPath = `runs/${runId}`;
  try {
    await setDoc(doc(db, 'runs', runId), {
      uid: user.uid,
      score: safeScore,
      distance: safeDistance,
      hearts: safeHearts,
      maxMultiplier: safeMultiplier,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, runPath);
  }

  const playerPath = `players/${user.uid}`;
  const playerRef = doc(db, 'players', user.uid);
  let nextProfile: PlayerProfile;
  try {
    const snap = await getDoc(playerRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        highScore: safeScore,
        bestDistance: safeDistance,
        totalHearts: safeHearts,
        totalRuns: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(playerRef, payload);
      nextProfile = {
        uid: user.uid,
        displayName,
        photoURL,
        highScore: safeScore,
        bestDistance: safeDistance,
        totalHearts: safeHearts,
        totalRuns: 1,
      };
    } else {
      const prev = snap.data();
      const prevHigh = Number(prev.highScore) || 0;
      const prevDist = Number(prev.bestDistance) || 0;
      const prevHearts = Number(prev.totalHearts) || 0;
      const prevRuns = Number(prev.totalRuns) || 0;

      const nextHigh = clampInt(Math.max(prevHigh, safeScore), 0, 10000000);
      const nextDist = clampInt(Math.max(prevDist, safeDistance), 0, 1000000);
      const nextHearts = clampInt(prevHearts + safeHearts, 0, 10000000);
      const nextRuns = clampInt(prevRuns + 1, 0, 1000000);

      const updatePayload: Record<string, unknown> = {
        displayName,
        highScore: nextHigh,
        bestDistance: nextDist,
        totalHearts: nextHearts,
        totalRuns: nextRuns,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) updatePayload.photoURL = photoURL;

      await updateDoc(playerRef, updatePayload);
      nextProfile = {
        uid: user.uid,
        displayName,
        photoURL,
        highScore: nextHigh,
        bestDistance: nextDist,
        totalHearts: nextHearts,
        totalRuns: nextRuns,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  const lbPath = `leaderboard/${user.uid}`;
  const lbRef = doc(db, 'leaderboard', user.uid);
  try {
    const lbSnap = await getDoc(lbRef);
    if (!lbSnap.exists()) {
      await setDoc(lbRef, {
        uid: user.uid,
        displayName,
        highScore: safeScore,
        bestDistance: safeDistance,
        hearts: safeHearts,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevLbScore = Number(lbSnap.data().highScore) || 0;
      if (safeScore >= prevLbScore) {
        await updateDoc(lbRef, {
          displayName,
          highScore: safeScore,
          bestDistance: safeDistance,
          hearts: safeHearts,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }

  return nextProfile;
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('highScore', '>=', 0),
    orderBy('highScore', 'desc'),
    limit(10)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: LeaderboardEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || 'Runner'),
          highScore: Number(data.highScore) || 0,
          bestDistance: Number(data.bestDistance) || 0,
          hearts: Number(data.hearts) || 0,
          isPublic: Boolean(data.isPublic),
        };
      });
      onData(entries);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged and forwarded via onError
      }
    }
  );
}

export function subscribeRecentRuns(
  uid: string,
  onData: (runs: GameRunRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'runs';
  const q = query(collection(db, path), where('uid', '==', uid), limit(15));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: GameRunRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
        return {
          id: d.id,
          uid: String(data.uid || uid),
          score: Number(data.score) || 0,
          distance: Number(data.distance) || 0,
          hearts: Number(data.hearts) || 0,
          maxMultiplier: Number(data.maxMultiplier) || 1,
          createdAtMs: ts,
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list.slice(0, 5));
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged and forwarded via onError
      }
    }
  );
}
