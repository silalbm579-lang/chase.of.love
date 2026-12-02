import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Eye,
  Gift,
  Heart,
  Infinity as InfinityIcon,
  LogIn,
  LogOut,
  Magnet,
  Map,
  Moon,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimeEffectsOverlay } from './components/AnimeEffectsOverlay';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { GameOverModal } from './components/GameOverModal';
import { GameTitleLogo } from './components/GameTitleLogo';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LevelSelectModal } from './components/LevelSelectModal';
import { LoadingScreen } from './components/LoadingScreen';
import { ShopModal } from './components/ShopModal';
import { WeddingSlideshow } from './components/WeddingSlideshow';
import { useFirebase } from './contexts/FirebaseContext';
import { ChaseGameEngine } from './game/ChaseGameEngine';
import {
  loadCameraView,
  loadCoinBalance,
  loadPlayerUpgrades,
  PlayerUpgrades,
  saveCameraView,
  saveCoinBalance,
  savePlayerUpgrades,
  UpgradeDefinition,
} from './game/economy';
import { LevelConfig, STORY_LEVELS } from './game/levels';
import { CameraViewMode, HudSnapshot } from './game/types';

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
  phase: 'loading',
  gameMode: 'story',
  levelId: 1,
  levelTitle: STORY_LEVELS[0].title,
  targetDistance: STORY_LEVELS[0].targetDistance,
  score: 0,
  distance: 0,
  runDuration: 0,
  hearts: 0,
  runCoins: 0,
  globalCoins: 0,
  extraLives: 0,
  multiplier: 1,
  heartMeter: 0,
  magnetRemaining: 0,
  jetpackRemaining: 0,
  highScore: 0,
  speedKmh: 33,
  surgeBanner: null,
  introBubble: null,
  cutsceneTime: 0,
  crashFlash: 0,
  goldFlash: 0,
  cyanFlash: 0,
  envFade: 0,
  playFade: 0,
  pickupSeq: 0,
  comboSeq: 0,
  missionItemLabel: null,
  missionCollected: false,
  timeOfDay: 'sunset',
  cameraView: 'third-person',
  boyScreen: { x: 40, y: 45 },
  girlScreen: { x: 60, y: 45 },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChaseGameEngine | null>(null);
  const prevPhaseRef = useRef<HudSnapshot['phase']>('start');
  const topCoinTargetRef = useRef<HTMLDivElement | null>(null);
  const preRunBestRef = useRef<number>(0);

  const {
    user,
    profile,
    highScores,
    highScoresLoading,
    highScoresError,
    lastSavedScoreId,
    saveScoreError,
    playerName,
    setPlayerName,
    authBusy,
    syncBusy,
    authError,
    signIn,
    signOut,
    submitHighScore,
    saveRun,
  } = useFirebase();

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [showWeddingSlideshow, setShowWeddingSlideshow] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [coinArriveSeq, setCoinArriveSeq] = useState(0);

  const [coinBalance, setCoinBalance] = useState<number>(() => loadCoinBalance());
  const [upgrades, setUpgrades] = useState<PlayerUpgrades>(() => loadPlayerUpgrades());
  const [cameraView, setCameraView] = useState<CameraViewMode>(() => loadCameraView());
  const [storyProgress, setStoryProgress] = useState<StoredStoryProgress>(loadStoryProgress);

  const handleCoinArrive = useCallback(() => {
    setCoinArriveSeq((curr) => curr + 1);
  }, []);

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
      (snapshot) => {
        setHud(snapshot);
        setCoinBalance(snapshot.globalCoins);
        setCameraView(snapshot.cameraView);
      },
      (lost) => setContextLost(lost)
    );
    engine.setInputEnabled(false);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync completed or ended runs to Firestore and track pre-run high score status
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = hud.phase;

    if (prev !== 'playing' && prev !== 'crashing' && hud.phase === 'playing') {
      preRunBestRef.current = Math.max(hud.highScore, profile?.highScore ?? 0);
      setIsNewHighScore(false);
      setCoinArriveSeq(0);
    }

    const isRunEnded =
      (prev === 'playing' || prev === 'crashing') && hud.phase === 'gameover';
    const isLevelFinished = prev === 'playing' && hud.phase === 'levelcomplete';

    if (isRunEnded) {
      setIsNewHighScore(hud.score > 0 && hud.score > preRunBestRef.current);
      setCoinArriveSeq(0);
    }

    if (isRunEnded || isLevelFinished) {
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

      void submitHighScore({
        score: hud.score,
        distance: hud.distance,
        runDuration: hud.runDuration,
        hearts: hud.hearts,
        levelId: hud.levelId ?? undefined,
        gameMode: hud.gameMode,
      });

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
    hud.runDuration,
    hud.hearts,
    hud.multiplier,
    hud.highScore,
    profile?.highScore,
    user,
    submitHighScore,
    saveRun,
  ]);

  // Disable keyboard/swipe game shortcuts while overlays/modals are open
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.setInputEnabled(
      !isLoading && !showLeaderboard && !showLevelSelect && !showWeddingSlideshow && !showShop
    );
  }, [isLoading, showLeaderboard, showLevelSelect, showWeddingSlideshow, showShop]);

  const handleLoadingSwoopStart = useCallback(() => {
    engineRef.current?.finishLoadingIntro();
  }, []);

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
    setShowShop(false);
    setStoryProgress((curr) => ({ ...curr, selectedLevelId: level.id }));
    engineRef.current?.startLevel(level);
  };

  const handleStartEndless = () => {
    setShowLeaderboard(false);
    setShowLevelSelect(false);
    setShowWeddingSlideshow(false);
    setShowShop(false);
    engineRef.current?.startEndless();
  };

  const handleRetryCurrent = () => {
    setShowLeaderboard(false);
    setShowShop(false);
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
    setShowShop(false);
    engineRef.current?.returnToMenu();
  };

  const handlePurchaseUpgrade = (item: UpgradeDefinition) => {
    if (upgrades[item.id] || coinBalance < item.cost) return;
    const nextBalance = coinBalance - item.cost;
    const nextUpgrades: PlayerUpgrades = {
      ...upgrades,
      [item.id]: true,
    };
    setCoinBalance(nextBalance);
    setUpgrades(nextUpgrades);
    saveCoinBalance(nextBalance);
    savePlayerUpgrades(nextUpgrades);
    engineRef.current?.syncEconomy(nextBalance, nextUpgrades);
  };

  const handleChangeCameraView = (view: CameraViewMode) => {
    setCameraView(view);
    saveCameraView(view);
    engineRef.current?.setCameraView(view);
  };

  const handlePause = () => engineRef.current?.pauseGame();
  const handleResume = () => engineRef.current?.resumeGame();
  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const bestScore = Math.max(hud.highScore, profile?.highScore ?? 0);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#180d1c] text-white">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Anime Sakura Petals & High-Speed Edge Lines */}
      <AnimeEffectsOverlay
        phase={hud.phase}
        speedKmh={hud.speedKmh}
        cameraView={cameraView}
        timeOfDay={hud.timeOfDay}
        isLoading={isLoading}
        hasOpenModal={
          showLeaderboard || showLevelSelect || showWeddingSlideshow || showShop
        }
      />

      {/* Cinematic 3D Sunset City & Hero Running Loading Intro */}
      {isLoading && (
        <LoadingScreen
          onSwoopStart={handleLoadingSwoopStart}
          onComplete={handleLoadingComplete}
        />
      )}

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

      {/* Quick 1-Second Fade-In Transition from Menu into Gameplay */}
      {hud.playFade > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-35 bg-[#12071b]"
          style={{ opacity: hud.playFade }}
        />
      )}

      {/* Smooth Atmospheric Fade Transition on Environment Rotation */}
      {hud.envFade > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-25"
          style={{
            opacity: hud.envFade,
            background:
              hud.timeOfDay === 'night'
                ? 'radial-gradient(circle at center, rgba(15, 23, 42, 0.72) 0%, rgba(6, 8, 31, 0.96) 100%)'
                : hud.timeOfDay === 'sunset'
                  ? 'radial-gradient(circle at center, rgba(251, 146, 60, 0.45) 0%, rgba(190, 24, 93, 0.78) 100%)'
                  : 'radial-gradient(circle at center, rgba(186, 230, 253, 0.6) 0%, rgba(56, 189, 248, 0.85) 100%)',
          }}
        />
      )}

      {/* Bright Cyan Power-Up Screen Flash (Magnet / Jetpack activation) */}
      {hud.cyanFlash > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-25"
          style={{
            opacity: hud.cyanFlash,
            background:
              'radial-gradient(circle at center, rgba(165, 243, 252, 0.24) 22%, rgba(34, 211, 238, 0.65) 75%, rgba(6, 182, 212, 0.85) 100%)',
          }}
        />
      )}

      {/* Crash Impact Dark Red Vignette Flash (signals failure before Game Over modal) */}
      {hud.crashFlash > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-25"
          style={{
            opacity: hud.crashFlash,
            background:
              'radial-gradient(circle at center, rgba(127, 29, 29, 0.18) 18%, rgba(153, 27, 27, 0.72) 64%, rgba(69, 10, 10, 0.94) 100%)',
          }}
        />
      )}

      {/* Active Gameplay HUD (hidden during levelcomplete cutscene; top-right Total Coin Counter stays sharp above Game Over) */}
      {(hud.phase === 'playing' ||
        hud.phase === 'paused' ||
        hud.phase === 'crashing' ||
        hud.phase === 'gameover') && (
        <header
          className={`pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-3 p-4 sm:p-5 ${
            hud.phase === 'gameover' && !showLeaderboard && !showLevelSelect && !showShop
              ? 'z-40 justify-end'
              : 'z-20 justify-between'
          }`}
        >
          {/* Score, Distance, Coins, Hearts & Combo Multiplier (Gold HUD flash + score pop on reward) */}
          {hud.phase !== 'gameover' && (
          <div
            className="pointer-events-auto relative flex items-center gap-5 overflow-hidden rounded-xl border bg-[#160d1c]/88 px-4 py-2.5 transition-colors duration-150"
            style={{
              borderColor:
                hud.goldFlash > 0.05
                  ? `rgba(250, 204, 21, ${0.4 + hud.goldFlash * 0.6})`
                  : 'rgba(255, 255, 255, 0.15)',
              boxShadow:
                hud.goldFlash > 0.05
                  ? `0 0 ${Math.round(14 + hud.goldFlash * 22)}px rgba(250, 204, 21, ${(hud.goldFlash * 0.65).toFixed(2)})`
                  : undefined,
            }}
          >
            {hud.goldFlash > 0.02 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-400/35 via-yellow-300/25 to-fuchsia-500/20"
                style={{ opacity: hud.goldFlash }}
              />
            )}

            <div className="relative">
              <div className="text-[11px] font-medium text-amber-200/85">Score</div>
              <div
                key={`score-${hud.pickupSeq}-${hud.comboSeq}`}
                className={`font-mono-tabular origin-left text-xl font-bold leading-tight sm:text-2xl ${
                  hud.pickupSeq > 0 ? 'animate-score-pop text-amber-200' : 'text-white'
                }`}
              >
                {hud.score.toLocaleString()}
              </div>
            </div>

            <div className="relative h-8 w-px bg-white/15" />

            <div className="relative flex items-center gap-4 text-xs sm:text-sm">
              <div>
                <div className="text-[11px] text-sky-200/75">Distance</div>
                <div className="font-mono-tabular font-semibold text-sky-200">
                  {hud.gameMode === 'story' && hud.targetDistance > 0
                    ? `${hud.distance} / ${hud.targetDistance} m`
                    : `${hud.distance} m`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-200/80">Coins</div>
                <div className="font-mono-tabular flex items-center gap-1 font-bold text-amber-300">
                  <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>{hud.runCoins}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-fuchsia-200/80">Hearts</div>
                <div className="font-mono-tabular flex items-center gap-1 font-bold text-fuchsia-300">
                  <Heart
                    className="h-3.5 w-3.5 fill-fuchsia-500 text-fuchsia-400"
                    aria-hidden="true"
                  />
                  <span>{hud.hearts}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-200/80">Combo</div>
                <div
                  key={`combo-${hud.comboSeq}`}
                  className={`font-mono-tabular origin-center font-extrabold ${
                    hud.comboSeq > 0
                      ? 'animate-combo-pop text-yellow-300'
                      : 'text-amber-300'
                  }`}
                >
                  x{hud.multiplier}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-sky-200/75">Sky</div>
                <div className="flex items-center gap-1 font-semibold">
                  {hud.timeOfDay === 'night' ? (
                    <>
                      <Moon className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                      <span className="text-cyan-200">Neon Night</span>
                    </>
                  ) : hud.timeOfDay === 'sunset' ? (
                    <>
                      <Sunset className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                      <span className="text-pink-200">Anime Sunset</span>
                    </>
                  ) : (
                    <>
                      <Sun className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      <span className="text-sky-200">Day</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Live Story Progress / Heart Meter (Gold HUD flash + Gold-Magenta meter) */}
          {hud.phase !== 'gameover' && (
          <div className="pointer-events-none order-3 w-full max-w-md sm:order-2 sm:w-72 md:w-80">
            <div
              className="relative overflow-hidden rounded-xl border bg-[#160d1c]/88 px-4 py-2.5 transition-colors duration-150"
              style={{
                borderColor:
                  hud.goldFlash > 0.05
                    ? `rgba(250, 204, 21, ${0.35 + hud.goldFlash * 0.55})`
                    : 'rgba(255, 255, 255, 0.15)',
                boxShadow:
                  hud.goldFlash > 0.05
                    ? `0 0 ${Math.round(10 + hud.goldFlash * 18)}px rgba(250, 204, 21, ${(hud.goldFlash * 0.5).toFixed(2)})`
                    : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-fuchsia-100">
                <span className="truncate">
                  {hud.gameMode === 'story' && hud.levelId
                    ? `Lv ${hud.levelId}: ${hud.levelTitle}`
                    : 'Catching Her'}
                </span>
                <span className="font-mono-tabular shrink-0 font-bold text-amber-300">
                  {hud.heartMeter}%
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-pink-400 to-amber-300 transition-[width] duration-150"
                  style={{ width: `${hud.heartMeter}%` }}
                />
              </div>

              {(hud.missionItemLabel ||
                hud.magnetRemaining > 0 ||
                hud.jetpackRemaining > 0 ||
                hud.extraLives > 0) && (
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                  {hud.missionItemLabel && (
                    <div
                      className={`flex items-center gap-1.5 font-semibold ${
                        hud.missionCollected ? 'text-emerald-300' : 'text-cyan-300'
                      }`}
                    >
                      {hud.missionCollected ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {hud.missionCollected
                          ? `${hud.missionItemLabel} Collected`
                          : `Find: ${hud.missionItemLabel}`}
                      </span>
                    </div>
                  )}
                  {hud.extraLives > 0 && (
                    <div className="flex items-center gap-1.5 font-medium text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Extra Life Ready</span>
                    </div>
                  )}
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
          )}

          {/* Top-Right Total Coin Counter + Mute & Pause Actions */}
          <div className="pointer-events-auto order-2 flex items-center gap-2 sm:order-3">
            <div
              ref={topCoinTargetRef}
              aria-label={`Total coins: ${coinBalance.toLocaleString()}`}
              className={`flex h-10 items-center gap-2 rounded-xl border bg-[#160d1c]/92 px-3 transition-shadow ${
                coinArriveSeq > 0
                  ? 'border-yellow-300/80 shadow-[0_0_24px_rgba(250,204,21,0.55)]'
                  : 'border-amber-300/45 shadow-[0_0_16px_rgba(251,191,36,0.24)]'
              }`}
            >
              <span
                key={`top-coin-icon-${coinArriveSeq}`}
                className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-[#1b1024] shadow-[0_0_10px_rgba(250,204,21,0.85)] ${
                  coinArriveSeq > 0 ? 'animate-combo-pop' : ''
                }`}
              >
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span
                key={`top-coin-val-${coinArriveSeq}`}
                className={`font-mono-tabular text-sm font-extrabold ${
                  coinArriveSeq > 0 ? 'animate-score-pop text-yellow-200' : 'text-amber-200'
                }`}
              >
                {coinBalance.toLocaleString()}
              </span>
            </div>

            {hud.phase !== 'gameover' && (
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#160d1c]/88 text-rose-100 transition-colors hover:bg-[#2a1836] focus-visible:outline-2 focus-visible:outline-rose-400"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            )}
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

      {/* Sleek Cinematic Mobile-Style Main Menu (Unobstructed 3D World Panning Behind) */}
      {!isLoading &&
        hud.phase === 'start' &&
        !showLeaderboard &&
        !showLevelSelect &&
        !showWeddingSlideshow &&
        !showShop && (
          <div className="animate-menu-enter pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
            {/* Subtle edge scrims so Title Logo & HUD stay razor-sharp over Day/Sunset/Night without hiding 3D center */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#12071b]/82 via-[#12071b]/36 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#12071b]/88 via-[#12071b]/42 to-transparent"
            />

            {/* Top HUD Row: Audio/Account (Left) · Level Indicator (Center) · Coin Balance (Right) */}
            <header className="relative z-10 grid grid-cols-3 items-start gap-2 p-4 pb-1 sm:p-6 sm:pb-2">
              {/* Top-Left: Quick Audio/Account Icons + Personal Best */}
              <div className="pointer-events-auto flex flex-col items-start gap-2">
                {bestScore > 0 && (
                  <div className="font-mono-tabular text-xs font-semibold text-amber-200/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                    Best {bestScore.toLocaleString()}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                    title={muted ? 'Unmute sound' : 'Mute sound'}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-[#1a0d26]/85 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.28)] transition-transform hover:scale-105 hover:border-rose-300/60 focus-visible:outline-2 focus-visible:outline-rose-300"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(true)}
                    aria-label="Open Leaderboard"
                    title="Global Top 10 Leaderboard"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/45 bg-[#1a0d26]/85 text-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.32)] transition-transform hover:scale-105 hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <Trophy className="h-4 w-4" />
                  </button>

                  {user ? (
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={authBusy}
                      aria-label="Sign out"
                      title="Sign out"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#1a0d26]/85 text-rose-100/85 transition-transform hover:scale-105 hover:border-white/40 disabled:opacity-50"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={signIn}
                      disabled={authBusy}
                      aria-label="Google Sign In"
                      title="Sign in with Google"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-300/40 bg-[#1a0d26]/85 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.28)] transition-transform hover:scale-105 hover:border-sky-200 disabled:opacity-50"
                    >
                      <LogIn className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {authError && (
                  <p className="max-w-[200px] text-xs font-medium text-rose-200 drop-shadow">
                    {authError}
                  </p>
                )}
              </div>

              {/* Top-Center: Sleek Level Indicator */}
              <div className="pointer-events-auto flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowLevelSelect(true)}
                  aria-label={`Level ${currentSelectedLevel.id}: ${currentSelectedLevel.title}. Open levels`}
                  className="group flex flex-col items-center rounded-2xl border border-rose-300/40 bg-[#170b22]/85 px-5 py-2 text-center shadow-[0_0_26px_rgba(244,63,94,0.34)] transition-transform hover:scale-105 hover:border-rose-300/75 focus-visible:outline-2 focus-visible:outline-rose-300"
                >
                  <span className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap text-white sm:text-xl">
                    Level {currentSelectedLevel.id}
                  </span>
                  <span className="max-w-[140px] truncate text-[11px] font-medium text-rose-200/90 sm:max-w-[200px]">
                    {currentSelectedLevel.title}
                  </span>
                </button>
              </div>

              {/* Top-Right: Persistent Coin Balance with Gold Coin Icon */}
              <div className="pointer-events-auto flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowShop(true)}
                  aria-label={`${coinBalance} coins. Open shop`}
                  className="flex items-center gap-2.5 rounded-2xl border border-amber-300/50 bg-[#170b22]/88 px-3.5 py-2 shadow-[0_0_24px_rgba(251,191,36,0.35)] transition-transform hover:scale-105 hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-amber-300 sm:px-4"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-[#1b1024] shadow-[0_0_12px_rgba(250,204,21,0.85)]">
                    <Coins className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono-tabular text-base font-extrabold text-amber-200 sm:text-lg">
                    {coinBalance.toLocaleString()}
                  </span>
                </button>
              </div>
            </header>

            {/* Upper-Center Premium Game Title Logo Above Creator Credit */}
            <div className="relative z-10 flex justify-center px-4 pt-1 sm:pt-2">
              <GameTitleLogo variant="menu" />
            </div>

            {/* Open Center Stage for Live 3D Running Boy & Girl over Sunset Boulevard */}
            <div className="flex-1" aria-hidden="true" />

            {/* Bottom Controls: Center Massive Glowing PLAY + Glowing Action Icons · Bottom-Right Camera Toggle */}
            <footer className="relative z-10 flex items-end justify-between p-5 pt-2 sm:p-7 sm:pt-2">
              {/* Left spacer to keep PLAY anchored dead-center */}
              <div className="w-12 shrink-0 sm:w-14" aria-hidden="true" />

              {/* Center-Bottom: Massive Glowing Pulsing PLAY Button + Glowing Feature Icons */}
              <div className="pointer-events-auto flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => handlePlayStoryLevel(currentSelectedLevel)}
                  className="animate-play-cta flex h-16 min-w-[220px] items-center justify-center gap-3 rounded-2xl border-2 border-amber-200/80 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 px-10 font-display text-2xl font-extrabold tracking-wider whitespace-nowrap text-white transition-transform hover:scale-[1.04] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-amber-200 sm:h-[72px] sm:min-w-[260px]"
                >
                  <Play className="h-7 w-7 fill-current drop-shadow" aria-hidden="true" />
                  <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">PLAY</span>
                </button>

                {/* Sleek Glowing Icon Buttons + Prominent Leaderboard Action */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowLevelSelect(true)}
                    aria-label="Levels"
                    title="30 Story Levels"
                    className="flex h-13 w-13 items-center justify-center rounded-2xl border border-amber-300/55 bg-[#1b0d26]/90 text-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.4)] transition-transform hover:-translate-y-0.5 hover:scale-105 hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <Map className="h-6 w-6" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowShop(true)}
                    aria-label="Shop"
                    title="Upgrade Shop"
                    className="flex h-13 w-13 items-center justify-center rounded-2xl border border-cyan-300/55 bg-[#1b0d26]/90 text-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.42)] transition-transform hover:-translate-y-0.5 hover:scale-105 hover:border-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-300"
                  >
                    <ShoppingBag className="h-6 w-6" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleStartEndless}
                    aria-label="Endless Chase Mode"
                    title="Endless Chase Mode"
                    className="flex h-13 w-13 items-center justify-center rounded-2xl border border-fuchsia-400/55 bg-[#1b0d26]/90 text-fuchsia-300 shadow-[0_0_22px_rgba(232,121,249,0.42)] transition-transform hover:-translate-y-0.5 hover:scale-105 hover:border-fuchsia-200 focus-visible:outline-2 focus-visible:outline-fuchsia-300"
                  >
                    <InfinityIcon className="h-6 w-6" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(true)}
                    className="flex h-13 items-center gap-2 rounded-2xl border border-amber-300/60 bg-[#1b0d26]/92 px-4 text-sm font-bold whitespace-nowrap text-amber-200 shadow-[0_0_22px_rgba(251,191,36,0.42)] transition-transform hover:-translate-y-0.5 hover:scale-105 hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <Trophy className="h-5 w-5 text-amber-300" aria-hidden="true" />
                    <span>Leaderboard</span>
                  </button>

                  {storyProgress.completedLevels.includes(30) && (
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.startWeddingMusic();
                        setShowWeddingSlideshow(true);
                      }}
                      aria-label="Wedding Finale"
                      title="Wedding Memories"
                      className="flex h-13 w-13 items-center justify-center rounded-2xl border border-rose-300/60 bg-[#1b0d26]/90 text-rose-300 shadow-[0_0_22px_rgba(244,63,94,0.48)] transition-transform hover:-translate-y-0.5 hover:scale-105 hover:border-rose-200 focus-visible:outline-2 focus-visible:outline-rose-300"
                    >
                      <Sparkles className="h-6 w-6" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Bottom-Right Corner: Small Glowing Camera View Toggle Icon Button */}
              <div className="pointer-events-auto shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleChangeCameraView(
                      cameraView === 'first-person' ? 'third-person' : 'first-person'
                    )
                  }
                  aria-label={
                    cameraView === 'first-person'
                      ? 'Switch to Third-Person Camera'
                      : 'Switch to First-Person POV Camera'
                  }
                  title={
                    cameraView === 'first-person'
                      ? 'Camera: First-Person POV (Tap to switch)'
                      : 'Camera: Third-Person (Tap to switch)'
                  }
                  aria-pressed={cameraView === 'first-person'}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border bg-[#1b0d26]/90 transition-transform hover:scale-105 focus-visible:outline-2 ${
                    cameraView === 'first-person'
                      ? 'border-cyan-300/70 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.48)] focus-visible:outline-cyan-300'
                      : 'border-rose-300/55 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.38)] focus-visible:outline-rose-300'
                  }`}
                >
                  {cameraView === 'first-person' ? (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <User className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </footer>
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
      {hud.phase === 'gameover' && !showLeaderboard && !showLevelSelect && !showShop && (
        <GameOverModal
          hud={hud}
          activeRunningLevel={activeRunningLevel}
          bestScore={bestScore}
          isNewHighScore={isNewHighScore}
          syncBusy={syncBusy}
          saveScoreError={saveScoreError}
          savedName={playerName.trim() || user?.displayName?.trim() || 'Anonymous'}
          topCoinTargetRef={topCoinTargetRef}
          onCoinArrive={handleCoinArrive}
          onRetry={handleRetryCurrent}
          onOpenStoryMap={() => setShowLevelSelect(true)}
          onMainMenu={handleReturnToMenu}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {/* Upgrade Shop Modal */}
      {showShop && (
        <ShopModal
          coinBalance={coinBalance}
          upgrades={upgrades}
          onPurchase={handlePurchaseUpgrade}
          onClose={() => setShowShop(false)}
        />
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

      {/* Global Top 10 Leaderboard Modal */}
      {showLeaderboard && (
        <LeaderboardModal
          scores={highScores}
          loading={highScoresLoading}
          error={highScoresError}
          playerName={playerName}
          defaultDisplayName={user?.displayName}
          lastSavedScoreId={lastSavedScoreId}
          onChangePlayerName={setPlayerName}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </div>
  );
}
