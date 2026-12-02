import { RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Map, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { LevelConfig } from '../game/levels';
import { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  activeRunningLevel: LevelConfig | null;
  bestScore: number;
  isNewHighScore: boolean;
  syncBusy: boolean;
  saveScoreError: string | null;
  savedName: string;
  topCoinTargetRef: RefObject<HTMLDivElement | null>;
  onCoinArrive: () => void;
  onRetry: () => void;
  onOpenStoryMap: () => void;
  onMainMenu: () => void;
  onOpenLeaderboard: () => void;
}

interface FlyingCoinState {
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  count: number;
}

const BURST_PARTICLES = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const radius = 66 + (idx % 3) * 24;
  return {
    id: idx,
    tx: Math.round(Math.cos(angle) * radius),
    ty: Math.round(Math.sin(angle) * (radius * 0.62)),
    size: idx % 2 === 0 ? 8 : 5,
    isGold: idx % 3 !== 1,
    delay: (idx % 4) * 0.04,
  };
});

export function GameOverModal({
  hud,
  activeRunningLevel,
  bestScore,
  isNewHighScore,
  syncBusy,
  saveScoreError,
  savedName,
  topCoinTargetRef,
  onCoinArrive,
  onRetry,
  onOpenStoryMap,
  onMainMenu,
  onOpenLeaderboard,
}: GameOverModalProps) {
  const originCoinRef = useRef<HTMLDivElement | null>(null);
  const [flyingCoin, setFlyingCoin] = useState<FlyingCoinState | null>(null);
  const [coinsLanded, setCoinsLanded] = useState(hud.runCoins <= 0);

  const isAmazingRun = useMemo(() => {
    if (isNewHighScore) return true;
    if (hud.score >= 2500) return true;
    if (hud.score >= 450 && bestScore > 0 && hud.score >= bestScore * 0.82) return true;
    if (
      hud.gameMode === 'story' &&
      activeRunningLevel &&
      hud.distance >= activeRunningLevel.targetDistance * 0.8
    ) {
      return true;
    }
    return false;
  }, [isNewHighScore, hud.score, hud.gameMode, hud.distance, bestScore, activeRunningLevel]);

  const headline = isAmazingRun ? 'AMAZING RUN!' : 'ALMOST CAUGHT HER!';

  const subMessage = isNewHighScore
    ? 'You smashed your personal record across the boulevard!'
    : isAmazingRun
      ? 'Incredible pace — you were right on her heels!'
      : hud.gameMode === 'story' && activeRunningLevel
        ? `Only ${Math.max(0, activeRunningLevel.targetDistance - hud.distance)} m left in "${activeRunningLevel.title}".`
        : 'You stumbled in the rush, but the love letter is still safe in your hand.';

  // Trigger coin flight animation from "Coins Earned" up into the top Total Coin Counter
  useEffect(() => {
    if (hud.runCoins <= 0) {
      setCoinsLanded(true);
      return;
    }

    const launchTimer = window.setTimeout(() => {
      const originEl = originCoinRef.current;
      const targetEl = topCoinTargetRef.current;
      if (!originEl || !targetEl) {
        setCoinsLanded(true);
        return;
      }

      const originRect = originEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const startX = originRect.left + originRect.width / 2;
      const startY = originRect.top + originRect.height / 2;
      const endX = targetRect.left + targetRect.width / 2;
      const endY = targetRect.top + targetRect.height / 2;

      setFlyingCoin({
        startX,
        startY,
        dx: endX - startX,
        dy: endY - startY,
        count: Math.min(4, Math.max(1, hud.runCoins)),
      });
    }, 500);

    const arriveTimer = window.setTimeout(() => {
      setCoinsLanded(true);
      onCoinArrive();
    }, 1150);

    return () => {
      window.clearTimeout(launchTimer);
      window.clearTimeout(arriveTimer);
    };
  }, [hud.runCoins, topCoinTargetRef, onCoinArrive]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
        animate={{ opacity: 1, backdropFilter: 'blur(12px)' }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="absolute inset-0 z-30 flex items-center justify-center bg-[#0e0518]/80 p-4 pt-16 sm:pt-4"
      >
        {/* Flying Gold Coins arcing into the top Total Coin Counter */}
        {flyingCoin &&
          Array.from({ length: flyingCoin.count }, (_, idx) => (
            <motion.div
              key={`fly-coin-${idx}`}
              aria-hidden="true"
              initial={{ x: 0, y: 0, scale: 0.7, opacity: 0 }}
              animate={{
                x: [0, flyingCoin.dx * 0.28 - 18 + idx * 8, flyingCoin.dx],
                y: [0, flyingCoin.dy * 0.35 - 42, flyingCoin.dy],
                scale: [0.85, 1.38, 0.72],
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                duration: 0.66,
                delay: idx * 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                position: 'fixed',
                left: flyingCoin.startX - 13,
                top: flyingCoin.startY - 13,
                zIndex: 50,
                pointerEvents: 'none',
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-yellow-200 bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-[#1b1024] shadow-[0_0_16px_rgba(250,204,21,0.95)]"
            >
              <Coins className="h-4 w-4" />
            </motion.div>
          ))}

        {/* Main Game Over Panel with Bouncy Spring Entrance from Bottom */}
        <motion.div
          initial={{ opacity: 0, y: 120, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            type: 'spring',
            stiffness: 290,
            damping: 20,
            mass: 0.9,
            delay: 0.14,
          }}
          className="relative max-h-[calc(100dvh-5.25rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-white/18 bg-gradient-to-b from-[#231233]/96 via-[#1a0d26]/98 to-[#12071b]/98 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] sm:p-8"
        >
        {/* Subtle top rim highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-pink-300/70 to-transparent"
        />

        {/* Top Context & Cloud Sync Status */}
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-rose-200/80">
          <span>
            {hud.gameMode === 'story' && activeRunningLevel
              ? `Level ${activeRunningLevel.id} · ${activeRunningLevel.title}`
              : 'Endless Chase'}
          </span>
          <span
            className={`truncate ${
              saveScoreError ? 'text-rose-300' : 'text-amber-200/85'
            }`}
          >
            {syncBusy
              ? 'Verifying & saving...'
              : saveScoreError
                ? saveScoreError
                : `Saved as ${savedName}`}
          </span>
        </div>

        {/* Emotional Headline */}
        <div className="mt-2 text-center">
          <h2
            className={`font-display text-3xl font-extrabold tracking-tight sm:text-4xl ${
              isAmazingRun
                ? 'bg-gradient-to-r from-yellow-200 via-amber-300 to-pink-300 bg-clip-text text-transparent drop-shadow-[0_2px_14px_rgba(250,204,21,0.4)]'
                : 'text-white drop-shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
            }`}
          >
            {headline}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-rose-100/78 sm:text-sm">
            {subMessage}
          </p>
        </div>

        {/* Visual Hierarchy: Massive Gold Final Score + Burst + Glowing High Score */}
        <div className="relative mt-5 flex flex-col items-center py-2 text-center">
          {/* Particle Burst behind Final Score when beating High Score */}
          {isNewHighScore && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
            >
              <motion.div
                initial={{ scale: 0.25, opacity: 0.95 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 1.05, delay: 0.28, ease: 'easeOut' }}
                className="h-36 w-36 rounded-full bg-radial from-yellow-300/65 via-amber-400/30 to-transparent"
              />
              {BURST_PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{
                    x: p.tx,
                    y: p.ty,
                    scale: [0, 1.35, 0.3],
                    opacity: [1, 1, 0],
                  }}
                  transition={{
                    duration: 0.95,
                    delay: 0.26 + p.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ width: p.size, height: p.size }}
                  className={`absolute rounded-full ${
                    p.isGold
                      ? 'bg-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.95)]'
                      : 'bg-pink-400 shadow-[0_0_10px_rgba(244,114,182,0.95)]'
                  }`}
                />
              ))}
            </div>
          )}

          {isNewHighScore && (
            <div className="relative mb-1 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-yellow-300 drop-shadow-[0_0_10px_rgba(250,204,21,0.75)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>NEW HIGH SCORE!</span>
            </div>
          )}

          <div className="relative text-xs font-semibold uppercase tracking-widest text-amber-200/80">
            Final Score
          </div>
          <motion.div
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.25 }}
            className="font-mono-tabular relative mt-0.5 bg-gradient-to-b from-yellow-100 via-yellow-300 to-amber-500 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent drop-shadow-[0_4px_24px_rgba(250,204,21,0.55)] sm:text-6xl"
          >
            {hud.score.toLocaleString()}
          </motion.div>

          {/* High Score Box with Glowing Outline */}
          <div className="relative mt-3 flex items-center gap-3 rounded-xl border border-amber-300/65 bg-[#12071b]/85 px-4 py-1.5 shadow-[0_0_20px_rgba(251,191,36,0.28)]">
            <span className="text-xs font-semibold text-amber-200/85">High Score</span>
            <span className="font-mono-tabular text-lg font-extrabold text-amber-300 sm:text-xl">
              {bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Distance & Coins Earned Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
          <div>
            <div className="text-[11px] font-medium text-sky-200/75">Distance</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
              {hud.distance} m
            </div>
          </div>

          <div className="flex flex-col items-end text-right">
            <div className="text-[11px] font-medium text-amber-200/80">Coins Earned</div>
            <div className="font-mono-tabular mt-0.5 flex items-center gap-1.5 text-lg font-bold text-amber-300">
              <div
                ref={originCoinRef}
                className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-[#1b1024] shadow-[0_0_12px_rgba(250,204,21,0.75)] transition-transform duration-300 ${
                  coinsLanded ? 'scale-100' : 'scale-110'
                }`}
              >
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <span>+{hud.runCoins}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons Hierarchy */}
        <div className="mt-5 flex flex-col gap-3">
          {/* Primary Massive Bright Pink Retry CTA */}
          <button
            type="button"
            onClick={onRetry}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-pink-300/70 bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-500 px-6 py-4 font-display text-lg font-extrabold tracking-wide text-white shadow-[0_0_32px_rgba(236,72,153,0.62)] transition-transform hover:scale-[1.02] hover:from-pink-400 hover:to-fuchsia-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-pink-300"
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            <span>{hud.gameMode === 'story' ? 'Retry Level' : 'Play Again'}</span>
          </button>

          {/* Prominent Leaderboard Button */}
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/55 bg-amber-400/15 px-5 py-3 text-sm font-bold text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.24)] transition-colors hover:bg-amber-400/25 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Trophy className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>Leaderboard (Top 10)</span>
          </button>

          {/* Smaller Secondary Outlined Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={onOpenStoryMap}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-transparent px-4 text-xs font-semibold text-rose-100/90 transition-colors hover:border-white/45 hover:bg-white/[0.08]"
            >
              <Map className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Story Map</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex h-10 items-center justify-center rounded-xl border border-white/25 bg-transparent px-4 text-xs font-semibold text-rose-100/90 transition-colors hover:border-white/45 hover:bg-white/[0.08]"
            >
              Main Menu
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
    </MotionConfig>
  );
}
