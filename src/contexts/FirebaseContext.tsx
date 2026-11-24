import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  ensurePlayerProfile,
  GameRunRecord,
  LeaderboardEntry,
  PlayerProfile,
  recordCompletedRun,
  signInWithGoogle,
  signOutPlayer,
  subscribeLeaderboard,
  subscribeRecentRuns,
} from '../firebase';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  profile: PlayerProfile | null;
  leaderboard: LeaderboardEntry[];
  recentRuns: GameRunRecord[];
  authBusy: boolean;
  syncBusy: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  saveRun: (run: { score: number; distance: number; hearts: number; maxMultiplier: number }) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentRuns, setRecentRuns] = useState<GameRunRecord[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (nextUser) {
        try {
          const loaded = await ensurePlayerProfile(nextUser);
          setProfile(loaded);
        } catch (err) {
          console.error('Failed to load player profile:', err);
        }
      } else {
        setProfile(null);
        setLeaderboard([]);
        setRecentRuns([]);
      }
    });
    return () => unsub();
  }, []);

  // Only attach onSnapshot listeners once auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubLb = subscribeLeaderboard(
      (entries) => setLeaderboard(entries),
      (err) => console.error('Leaderboard listener error:', err)
    );
    const unsubRuns = subscribeRecentRuns(
      user.uid,
      (runs) => setRecentRuns(runs),
      (err) => console.error('Recent runs listener error:', err)
    );

    return () => {
      unsubLb();
      unsubRuns();
    };
  }, [authReady, user]);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutPlayer();
    } catch {
      setAuthError('Sign-out failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const saveRun = useCallback(
    async (run: { score: number; distance: number; hearts: number; maxMultiplier: number }) => {
      if (!user) return;
      setSyncBusy(true);
      try {
        const updated = await recordCompletedRun(user, run);
        setProfile(updated);
      } catch (err) {
        console.error('Failed to sync run to Firestore:', err);
      } finally {
        setSyncBusy(false);
      }
    },
    [user]
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        profile,
        leaderboard,
        recentRuns,
        authBusy,
        syncBusy,
        authError,
        signIn,
        signOut,
        saveRun,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
