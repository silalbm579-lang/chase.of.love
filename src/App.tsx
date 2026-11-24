import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Heart,
  Infinity as InfinityIcon,
  LogIn,
  LogOut,
  Magnet,
  Map,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { LevelSelectModal } from './components/LevelSelectModal';
import { LoadingScreen } from './components/LoadingScreen';
import { WeddingSlideshow } from './components/WeddingSlideshow';
import { useFirebase } from './contexts/FirebaseContext';
import { ChaseGameEngine } from './game/ChaseGameEngine';
import { LevelConfig, MODE_INFO, STORY_LEVELS } from './game/levels';
import { HudSnapshot } from './game/types';

const STORY_PROGRESS_KEY = 'chase_of_love_story_progress_v1';

interface StoredStoryProgress {
  unlockedLevel: number;
  completedLevels: number[];
  selectedLevelId: number;
  allUnlocked: boolean;
}

function loadStoryProgress(): StoredStoryProgress {
  try {
    const raw = window.localStorage.getItem(STORY_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredStoryProgress>;
      return {
        unlockedLevel: Math.min(30, Math.max(1, Number(parsed.unlockedLevel) || 1)),
        completedLevels: Array.isArray(parsed.completedLevels)
          ? parsed.completedLevels.filter((n) => typeof n === 'number' && n >= 1 && n <= 30)
          : [],
        selectedLevelId: Math.min(30, Math.max(1, Number(parsed.selectedLevelId) || 1)),
        allUnlocked: Boolean(parsed.allUnlocked),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    unlockedLevel: 1,
    completedLevels: [],
    selectedLevelId: 1,
    allUnlocked: false,
  };
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'start',
  gameMode: 'story',
  levelId: 1,
  levelTitle: STORY_LEVELS[0].title,
  targetDistance: STORY_LEVELS[0].targetDistance,
  score: 0,
  distance: 0,
  hearts: 0,
  multiplier: 1,
  heartMeter: 0,
  magnetRemaining: 0,
  jetpackRemaining: 0,
  highScore: 0,
  speedKmh: 33,
  surgeBanner: null,
  introBubble: null,
  cutsceneTime: 0,
  boyScreen: { x: 40, y: 45 },
  girlScreen: { x: 60, y: 45 },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChaseGameEngine | null>(null);
  const prevPhaseRef = useRef<HudSnapshot['phase']>('start');

  const {
    user,
    profile,
    leaderboard,
    recentRuns,
    authBusy,
    syncBusy,
    authError,
    signIn,
    signOut,
    saveRun,
  } = useFirebase();

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [showWeddingSlideshow, setShowWeddingSlideshow] = useState(false);

  const [storyProgress, setStoryProgress] = useState<StoredStoryProgress>(loadStoryProgress);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(storyProgress));
    } catch {
      // ignore storage errors
    }
  }, [storyProgress]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ChaseGameEngine(
      container,
      (snapshot) => setHud(snapshot),
      (lost) => setContextLost(lost)
    );
    engine.setInputEnabled(false);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync completed or ended runs to Firestore and unlock next story level on completion
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = hud.phase;

    if (prev === 'playing' && (hud.phase === 'gameover' || hud.phase === 'levelcomplete')) {
      if (hud.phase === 'levelcomplete' && hud.gameMode === 'story' && hud.levelId) {
        const finishedId = hud.levelId;
        setStoryProgress((curr) => ({
          ...curr,
          unlockedLevel: Math.min(30, Math.max(curr.unlockedLevel, finishedId + 1)),
          completedLevels: curr.completedLevels.includes(finishedId)
            ? curr.completedLevels
            : [...curr.completedLevels, finishedId],
        }));
      }

      if (user) {
        void saveRun({
          score: hud.score,
          distance: hud.distance,
          hearts: hud.hearts,
          maxMultiplier: hud.multiplier,
        });
      }
    }
  }, [
    hud.phase,
    hud.gameMode,
    hud.levelId,
    hud.score,
    hud.distance,
    hud.hearts,
    hud.multiplier,
    user,
    saveRun,
  ]);

  // Disable keyboard/swipe game shortcuts while overlays/modals are open
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.setInputEnabled(
      !isLoading && !showLeaderboard && !showLevelSelect && !showWeddingSlideshow
    );
  }, [isLoading, showLeaderboard, showLevelSelect, showWeddingSlideshow]);

  const handleLoadingComplete = useCallback(() => {
    setIsLoading(false);
  }, []);

  const currentSelectedLevel =
    STORY_LEVELS.find((lvl) => lvl.id === storyProgress.selectedLevelId) ?? STORY_LEVELS[0];

  const activeRunningLevel =
    hud.gameMode === 'story' && hud.levelId
      ? STORY_LEVELS.find((lvl) => lvl.id === hud.levelId) ?? currentSelectedLevel
      : null;

  const handlePlayStoryLevel = (level: LevelConfig) => {
    setShowLeaderboard(false);
    setShowLevelSelect(false);
    setShowWeddingSlideshow(false);
    setStoryProgress((curr) => ({ ...curr, selectedLevelId: level.id }));
    engineRef.current?.startLevel(level);
  };

  const handleStartEndless = () => {
    setShowLeaderboard(false);
    setShowLevelSelect(false);
    setShowWeddingSlideshow(false);
    engineRef.current?.startEndless();
  };

  const handleRetryCurrent = () => {
    setShowLeaderboard(false);
    if (hud.gameMode === 'story' && activeRunningLevel) {
      engineRef.current?.startLevel(activeRunningLevel);
    } else {
      engineRef.current?.startEndless();
    }
  };

  const handleContinueAfterLevel = () => {
    if (!activeRunningLevel) return;

    if (activeRunningLevel.id >= 30) {
      engineRef.current?.stopCutsceneMusic();
      engineRef.current?.startWeddingMusic();
      setShowWeddingSlideshow(true);
      return;
    }

    const nextLevel =
      STORY_LEVELS.find((lvl) => lvl.id === activeRunningLevel.id + 1) ?? STORY_LEVELS[0];
    setStoryProgress((curr) => ({
      ...curr,
      unlockedLevel: Math.min(30, Math.max(curr.unlockedLevel, nextLevel.id)),
      selectedLevelId: nextLevel.id,
    }));
    engineRef.current?.startLevel(nextLevel);
  };

  const handleReturnToMenu = () => {
    setShowWeddingSlideshow(false);
    setShowLevelSelect(false);
    engineRef.current?.returnToMenu();
  };

  const handlePause = () => engineRef.current?.pauseGame();
  const handleResume = () => engineRef.current?.resumeGame();
  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const bestScore = Math.max(hud.highScore, profile?.highScore ?? 0);
  const selectedModeMeta = MODE_INFO[currentSelectedLevel.mode];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#180d1c] text-white">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Custom 3D Urban Graffiti Loading Screen */}
      {isLoading && <LoadingScreen onComplete={handleLoadingComplete} />}

      {/* Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#180d1c]/95 p-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#25152c] p-8">
            <h2 className="font-display text-2xl font-bold text-white">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-sm text-rose-100/80">
              Your browser temporarily suspended WebGL rendering. Reload or wait a moment for
              restoration.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-rose-500 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-400"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD (hidden during levelcomplete cutscene so cutscene has clean frame) */}
      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'gameover') && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
          {/* Score, Distance, Hearts & Multiplier */}
          <div className="pointer-events-auto flex items-center gap-5 rounded-xl border border-white/15 bg-[#160d1c]/88 px-4 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-rose-200/75">Score</div>
              <div className="font-mono-tabular text-xl font-bold leading-tight text-white sm:text-2xl">
                {hud.score.toLocaleString()}
              </div>
            </div>

            <div className="h-8 w-px bg-white/15" />

            <div className="flex items-center gap-4 text-xs sm:text-sm">
              <div>
                <div className="text-[11px] text-rose-200/75">Distance</div>
                <div className="font-mono-tabular font-semibold text-amber-200">
                  {hud.gameMode === 'story' && hud.targetDistance > 0
                    ? `${hud.distance} / ${hud.targetDistance} m`
                    : `${hud.distance} m`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-rose-200/75">Hearts</div>
                <div className="font-mono-tabular flex items-center gap-1 font-semibold text-rose-300">
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
                  <span>{hud.hearts}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-rose-200/75">Combo</div>
                <div className="font-mono-tabular font-bold text-amber-300">x{hud.multiplier}</div>
              </div>
            </div>
          </div>

          {/* Live Story Progress / Heart Meter */}
          <div className="pointer-events-none order-3 w-full max-w-md sm:order-2 sm:w-72 md:w-80">
            <div className="rounded-xl border border-white/15 bg-[#160d1c]/88 px-4 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-rose-100">
                <span className="truncate">
                  {hud.gameMode === 'story' && hud.levelId
                    ? `Lv ${hud.levelId}: ${hud.levelTitle}`
                    : 'Catching Her'}
                </span>
                <span className="font-mono-tabular shrink-0 text-rose-300">
                  {hud.heartMeter}%
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-400 to-amber-300 transition-[width] duration-150"
                  style={{ width: `${hud.heartMeter}%` }}
                />
              </div>

              {(hud.magnetRemaining > 0 || hud.jetpackRemaining > 0) && (
                <div className="mt-2 flex items-center gap-4 text-xs">
                  {hud.magnetRemaining > 0 && (
                    <div className="flex items-center gap-1.5 font-medium text-sky-300">
                      <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono-tabular">{hud.magnetRemaining.toFixed(1)}s</span>
                    </div>
                  )}
                  {hud.jetpackRemaining > 0 && (
                    <div className="flex items-center gap-1.5 font-medium text-amber-300">
                      <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono-tabular">{hud.jetpackRemaining.toFixed(1)}s</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mute & Pause Actions */}
          <div className="pointer-events-auto order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#160d1c]/88 text-rose-100 transition-colors hover:bg-[#2a1836] focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {hud.phase === 'playing' && (
              <button
                type="button"
                onClick={handlePause}
                aria-label="Pause game"
                className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#160d1c]/88 px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#2a1836] focus-visible:outline-2 focus-visible:outline-rose-400"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Transient Heart Surge Notification */}
      {hud.phase === 'playing' && hud.surgeBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <div className="rounded-xl border border-amber-300/40 bg-[#2b1227]/92 px-5 py-2 text-sm font-semibold text-amber-200 shadow-lg">
            {hud.surgeBanner}
          </div>
        </div>
      )}

      {/* Brief Comic Speech Bubble when Boy spots Girl at level start */}
      {hud.phase === 'playing' && hud.introBubble && !hud.surgeBanner && (
        <div
          key={`intro-${hud.levelId ?? 'endless'}`}
          className="animate-comic-bubble pointer-events-none absolute z-20"
          style={{
            left: `${hud.boyScreen.x}%`,
            top: `${Math.max(22, hud.boyScreen.y - 4)}%`,
          }}
        >
          <div className="relative rounded-2xl border-2 border-[#1e293b] bg-white px-3.5 py-1.5 text-center text-[#1b1024] shadow-[3px_3px_0px_rgba(20,9,26,0.9)]">
            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-sky-700">
              Him
            </span>
            <p className="text-xs font-extrabold leading-snug">{hud.introBubble}</p>
            <span
              aria-hidden="true"
              className="absolute -bottom-2 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#1e293b] bg-white"
            />
          </div>
        </div>
      )}

      {/* Subtle Bottom Controls Hint during Play */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#160d1c]/80 px-4 py-1.5 text-xs text-rose-100/80">
            <span>A / D or Swipe: Switch Lanes</span>
            <span aria-hidden="true">·</span>
            <span>W / Space / Up: Jump</span>
            <span aria-hidden="true">·</span>
            <span>S / Down: Slide</span>
          </div>
        </div>
      )}

      {/* Start Screen Overlay */}
      {hud.phase === 'start' && !showLeaderboard && !showLevelSelect && !showWeddingSlideshow && (
        <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#180d1c]/60 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#1b1024]/95 p-6 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between text-xs font-medium text-rose-200/80">
              <span>30-Level Romantic Story Adventure</span>
              {bestScore > 0 && (
                <span className="font-mono-tabular text-amber-200">
                  Best: {bestScore.toLocaleString()}
                </span>
              )}
            </div>

            <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
              Chase of Love
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-rose-100/85">
              Sprint through 30 unique romantic destinations across Easy, Medium, and Hard modes—win
              her heart chapter by chapter from a single rose to forever.
            </p>

            {/* Current Story Chapter Card */}
            <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wider text-amber-200">
                  {selectedModeMeta.label} · {selectedModeMeta.theme}
                </span>
                <span className="font-mono-tabular text-rose-200/85">
                  {storyProgress.completedLevels.length}/30 Completed
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-bold text-white">
                    Level {currentSelectedLevel.id}: {currentSelectedLevel.title}
                  </div>
                  <div className="truncate text-xs text-rose-100/80">
                    {currentSelectedLevel.location} · Goal: {currentSelectedLevel.targetDistance} m
                  </div>
                </div>
                {storyProgress.completedLevels.includes(30) && (
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.startWeddingMusic();
                      setShowWeddingSlideshow(true);
                    }}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/30"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Wedding</span>
                  </button>
                )}
              </div>
            </div>

            {/* Primary Story & Endless Actions */}
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => handlePlayStoryLevel(currentSelectedLevel)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-rose-300"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>Play Level {currentSelectedLevel.id}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLevelSelect(true)}
                className="flex items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-amber-500/15 px-4 py-3.5 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                <Map className="h-4 w-4" aria-hidden="true" />
                <span>30 Levels</span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleStartEndless}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.12]"
              >
                <InfinityIcon className="h-4 w-4 text-rose-300" aria-hidden="true" />
                <span>Endless Chase Mode</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-rose-100 transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-rose-300"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            {/* Controls Summary */}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs text-rose-100/85">
              <div>
                <div className="font-semibold text-white">Desktop Controls</div>
                <div className="mt-1 text-rose-100/75">Left / Right (A / D): Lanes</div>
                <div className="text-rose-100/75">Up / W / Space: Jump</div>
                <div className="text-rose-100/75">Down / S: Slide under arches</div>
              </div>
              <div>
                <div className="font-semibold text-white">Mobile & Power-Ups</div>
                <div className="mt-1 text-rose-100/75">Swipe in any direction</div>
                <div className="text-rose-100/75">Love Magnet: Pulls hearts (5s)</div>
                <div className="text-rose-100/75">Cupid Jetpack: Fly above traffic</div>
              </div>
            </div>

            {/* Cloud Account & Leaderboard Strip */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs">
              {user ? (
                <>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">
                      {profile?.displayName || user.displayName || 'Runner'}
                    </div>
                    <div className="font-mono-tabular text-rose-200/75">
                      {profile
                        ? `${profile.totalRuns} runs · ${profile.totalHearts} hearts`
                        : 'Cloud sync active'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLeaderboard(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-amber-300/30 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                    >
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Leaderboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={authBusy}
                      aria-label="Sign out"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.05] text-rose-100 transition-colors hover:bg-white/[0.12] disabled:opacity-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-rose-100/80">
                    Sign in to save high scores & join leaderboard
                  </span>
                  <button
                    type="button"
                    onClick={signIn}
                    disabled={authBusy}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.08] px-3 py-1.5 font-semibold text-white transition-colors hover:bg-white/[0.15] disabled:opacity-50"
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{authBusy ? 'Signing in...' : 'Google Sign In'}</span>
                  </button>
                </>
              )}
            </div>
            {authError && <p className="mt-2 text-xs text-rose-300">{authError}</p>}
          </div>
        </div>
      )}

      {/* Level Complete Romantic Cutscene Overlay */}
      {hud.phase === 'levelcomplete' &&
        activeRunningLevel &&
        !showLevelSelect &&
        !showWeddingSlideshow && (
          <CutsceneOverlay
            level={activeRunningLevel}
            score={hud.score}
            hearts={hud.hearts}
            cutsceneTime={hud.cutsceneTime}
            boyScreen={hud.boyScreen}
            girlScreen={hud.girlScreen}
            onContinue={handleContinueAfterLevel}
            onOpenLevelSelect={() => setShowLevelSelect(true)}
            onBackToMenu={handleReturnToMenu}
          />
        )}

      {/* Pause Menu Overlay */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#180d1c]/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#1b1024]/96 p-7 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">Game Paused</h2>
            <p className="mt-1.5 text-sm text-rose-100/75">
              {hud.gameMode === 'story' && activeRunningLevel
                ? `Level ${activeRunningLevel.id}: ${activeRunningLevel.title}`
                : 'Take a breath — she is still just ahead.'}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleResume}
                className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-rose-300"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleRetryCurrent}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-rose-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restart {hud.gameMode === 'story' ? 'Level' : 'Run'}</span>
              </button>
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-6 py-2.5 text-xs font-semibold text-rose-200/85 transition-colors hover:bg-white/[0.08]"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Screen Overlay */}
      {hud.phase === 'gameover' && !showLeaderboard && !showLevelSelect && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#180d1c]/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#1b1024]/96 p-7 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between text-xs font-medium text-rose-300">
              <span>
                {hud.gameMode === 'story' && activeRunningLevel
                  ? `Level ${activeRunningLevel.id} Interrupted`
                  : 'Run Ended'}
              </span>
              {user && (
                <span className="text-rose-200/80">
                  {syncBusy ? 'Saving to cloud...' : 'Saved to cloud'}
                </span>
              )}
            </div>
            <h2 className="font-display mt-1 text-3xl font-extrabold text-white">
              Almost Caught Her!
            </h2>
            <p className="mt-1.5 text-sm text-rose-100/80">
              {hud.gameMode === 'story' && activeRunningLevel
                ? `Only ${Math.max(0, activeRunningLevel.targetDistance - hud.distance)} m left to reach the ending of "${activeRunningLevel.title}".`
                : 'You stumbled in the boulevard rush, but the love letter is still safe in your hand.'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div>
                <div className="text-xs text-rose-200/75">Final Score</div>
                <div className="font-mono-tabular mt-0.5 text-2xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-rose-200/75">High Score</div>
                <div className="font-mono-tabular mt-0.5 text-2xl font-bold text-amber-300">
                  {bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-rose-200/75">Distance Traveled</div>
                <div className="font-mono-tabular mt-0.5 text-lg font-semibold text-rose-100">
                  {hud.distance} m
                </div>
              </div>
              <div>
                <div className="text-xs text-rose-200/75">Hearts Collected</div>
                <div className="font-mono-tabular mt-0.5 flex items-center gap-1.5 text-lg font-semibold text-rose-300">
                  <Heart className="h-4 w-4 fill-rose-500 text-rose-500" aria-hidden="true" />
                  <span>{hud.hearts}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRetryCurrent}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-rose-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{hud.gameMode === 'story' ? 'Retry Level' : 'Play Again'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLevelSelect(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-rose-100 transition-colors hover:bg-white/[0.12]"
                >
                  <Map className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Story Map</span>
                </button>
                <button
                  type="button"
                  onClick={handleReturnToMenu}
                  className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12]"
                >
                  Main Menu
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-500/15 px-5 py-2.5 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>View Leaderboard</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signIn}
                  disabled={authBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.12] disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>{authBusy ? 'Signing in...' : 'Sign in with Google to Save Score'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 30-Level Story Map Modal */}
      {showLevelSelect && (
        <LevelSelectModal
          unlockedLevel={storyProgress.unlockedLevel}
          completedLevels={storyProgress.completedLevels}
          selectedLevelId={storyProgress.selectedLevelId}
          allUnlocked={storyProgress.allUnlocked}
          onToggleUnlockAll={() =>
            setStoryProgress((curr) => ({ ...curr, allUnlocked: !curr.allUnlocked }))
          }
          onSelectLevel={handlePlayStoryLevel}
          onClose={() => setShowLevelSelect(false)}
        />
      )}

      {/* Final Wedding Slideshow (unlocked upon completing Level 30) */}
      {showWeddingSlideshow && (
        <WeddingSlideshow
          onCloseToMenu={handleReturnToMenu}
          onOpenLevelSelect={() => {
            engineRef.current?.stopCutsceneMusic();
            setShowWeddingSlideshow(false);
            setShowLevelSelect(true);
          }}
        />
      )}

      {/* Cloud Leaderboard & Recent Runs Modal */}
      {showLeaderboard && user && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#180d1c]/82 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#1b1024]/98 p-6 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-amber-300">Sunset Boulevard Top 10</div>
                <h2 className="font-display text-2xl font-bold text-white">Runner Leaderboard</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                aria-label="Close leaderboard"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-rose-100 transition-colors hover:bg-white/[0.14]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.03]">
              {leaderboard.length === 0 ? (
                <div className="p-6 text-center text-sm text-rose-100/70">
                  No scores recorded yet. Complete a run to claim the top spot!
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {leaderboard.map((entry, idx) => {
                    const isMe = entry.uid === user.uid;
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
                          isMe ? 'bg-rose-500/15' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="font-mono-tabular w-6 text-xs font-bold text-amber-300">
                            #{idx + 1}
                          </span>
                          <span className="truncate font-semibold text-white">
                            {entry.displayName}
                            {isMe ? ' (You)' : ''}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-4 text-xs">
                          <span className="font-mono-tabular text-rose-200/80">
                            {entry.bestDistance} m
                          </span>
                          <span className="font-mono-tabular font-bold text-amber-200">
                            {entry.highScore.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {recentRuns.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-rose-200/80">Your Recent Runs</div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs">
                  {recentRuns.slice(0, 3).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5"
                    >
                      <span className="font-mono-tabular font-semibold text-white">
                        {r.score.toLocaleString()} pts
                      </span>
                      <span className="font-mono-tabular text-rose-200/75">
                        {r.distance} m · {r.hearts} hearts · x{r.maxMultiplier}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowLeaderboard(false)}
              className="mt-5 w-full rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-400"
            >
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
