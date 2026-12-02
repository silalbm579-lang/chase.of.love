import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AntiCheatRejectionError,
  auth,
  ensurePlayerProfile,
  GameRunRecord,
  HighScoreEntry,
  LeaderboardEntry,
  PlayerProfile,
  recordCompletedRun,
  saveHighScore,
  signInWithGoogle,
  signOutPlayer,
  subscribeHighScores,
  subscribeLeaderboard,
  subscribeRecentRuns,
} from '../firebase';

const PLAYER_NAME_KEY = 'chase_of_love_player_name_v1';

function loadPlayerName(): string {
  try {
    return window.localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  profile: PlayerProfile | null;
  highScores: HighScoreEntry[];
  highScoresLoading: boolean;
  highScoresError: string | null;
  lastSavedScoreId: string | null;
  saveScoreError: string | null;
  playerName: string;
  setPlayerName: (name: string) => void;
  leaderboard: LeaderboardEntry[];
  recentRuns: GameRunRecord[];
  authBusy: boolean;
  syncBusy: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  submitHighScore: (run: {
    score: number;
    distance?: number;
    runDuration?: number;
    hearts?: number;
    levelId?: number;
    gameMode?: 'story' | 'endless';
  }) => Promise<void>;
  saveRun: (run: {
    score: number;
    distance: number;
    hearts: number;
    maxMultiplier: number;
  }) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [highScores, setHighScores] = useState<HighScoreEntry[]>([]);
  const [highScoresLoading, setHighScoresLoading] = useState(true);
  const [highScoresError, setHighScoresError] = useState<string | null>(null);
  const [lastSavedScoreId, setLastSavedScoreId] = useState<string | null>(null);
  const [saveScoreError, setSaveScoreError] = useState<string | null>(null);
  const [playerName, setPlayerNameState] = useState<string>(loadPlayerName);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [recentRuns, setRecentRuns] = useState<GameRunRecord[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const setPlayerName = useCallback((name: string) => {
    const cleaned = name.slice(0, 40);
    setPlayerNameState(cleaned);
    try {
      window.localStorage.setItem(PLAYER_NAME_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
  }, []);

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

  // Live Top 10 Global Leaderboard from the Firestore `highScores` collection
  useEffect(() => {
    setHighScoresLoading(true);
    const unsubHighScores = subscribeHighScores(
      (entries) => {
        setHighScores(entries);
        setHighScoresLoading(false);
        setHighScoresError(null);
      },
      (err) => {
        console.error('Global highScores listener error:', err);
        setHighScoresLoading(false);
        setHighScoresError('Unable to load scores from Firestore. Check database rules.');
      }
    );

    return () => {
      unsubHighScores();
    };
  }, []);

  // Optional signed-in profile listeners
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

  const submitHighScore = useCallback(
    async (run: {
      score: number;
      distance?: number;
      runDuration?: number;
      hearts?: number;
      levelId?: number;
      gameMode?: 'story' | 'endless';
    }) => {
      setSyncBusy(true);
      setSaveScoreError(null);
      const effectiveName = playerName.trim() || user?.displayName?.trim() || 'Anonymous';
      try {
        const docId = await saveHighScore({
          name: effectiveName,
          score: run.score,
          distance: run.distance,
          runDuration: run.runDuration,
          hearts: run.hearts,
          levelId: run.levelId,
          gameMode: run.gameMode,
        });
        setLastSavedScoreId(docId);
      } catch (err) {
        if (err instanceof AntiCheatRejectionError) {
          setSaveScoreError(err.message);
        } else {
          console.error('Failed to save score to highScores:', err);
          setSaveScoreError('Could not save score to Firestore.');
        }
      } finally {
        setSyncBusy(false);
      }
    },
    [playerName, user]
  );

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
        highScores,
        highScoresLoading,
        highScoresError,
        lastSavedScoreId,
        saveScoreError,
        playerName,
        setPlayerName,
        leaderboard,
        recentRuns,
        authBusy,
        syncBusy,
        authError,
        signIn,
        signOut,
        submitHighScore,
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
