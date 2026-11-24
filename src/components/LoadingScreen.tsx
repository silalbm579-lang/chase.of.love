import { useEffect, useRef, useState } from 'react';
import { LoadingSubwayScene } from '../game/LoadingSubwayScene';

interface LoadingScreenProps {
  onComplete: () => void;
}

const STATUS_MESSAGES = [
  'WARMING UP SUNSET TRACKS...',
  'CHARGING NEON BOOSTERS...',
  'GET READY TO RUN!',
];

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LoadingSubwayScene | null>(null);
  const completedRef = useRef(false);

  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const subwayScene = new LoadingSubwayScene(mount);
    sceneRef.current = subwayScene;

    return () => {
      subwayScene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const durationMs = 3000;
    const startTime = performance.now();
    let rafId = 0;
    let fadeTimeout = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const linear = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve with authentic micro-pauses feel while guaranteed to finish
      const eased = 1 - Math.pow(1 - linear, 2.2);
      const pct = Math.min(100, Math.round(eased * 100));

      setProgress(pct);
      sceneRef.current?.setProgress(eased);

      if (linear < 1) {
        rafId = requestAnimationFrame(step);
      } else if (!completedRef.current) {
        completedRef.current = true;
        setFadingOut(true);
        fadeTimeout = window.setTimeout(() => {
          onComplete();
        }, 550);
      }
    };

    rafId = requestAnimationFrame(step);

    // Failsafe guarantee so the loading screen can never get stuck
    const hardTimeout = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        setProgress(100);
        setFadingOut(true);
        fadeTimeout = window.setTimeout(() => {
          onComplete();
        }, 450);
      }
    }, 3800);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(fadeTimeout);
      clearTimeout(hardTimeout);
    };
  }, [onComplete]);

  const statusMessage =
    progress < 38
      ? STATUS_MESSAGES[0]
      : progress < 72
        ? STATUS_MESSAGES[1]
        : STATUS_MESSAGES[2];

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#090514] transition-opacity duration-500 ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label={`Loading game, ${progress}%`}
    >
      {/* 3D Urban Graffiti Subway Station Canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Edge Contrast Vignette (No backdrop-filter over WebGL) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(9, 5, 20, 0.12) 0%, rgba(9, 5, 20, 0.72) 85%, rgba(6, 3, 14, 0.92) 100%)',
        }}
      />

      {/* Top Accent Bar */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-6">
        <div className="text-xs font-semibold tracking-widest text-cyan-300/90">
          CHASE OF LOVE · METRO EDITION
        </div>
        <div className="font-mono-tabular text-xs font-semibold text-orange-300/90">
          3D RUNNER
        </div>
      </div>

      {/* Center Hero Graffiti Creator & Partner Lockup */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="animate-float-slow w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0e071e]/78 px-5 py-7 shadow-[0_0_60px_rgba(176,38,255,0.28)] sm:px-10 sm:py-9">
          <div className="text-xs font-bold tracking-[0.26em] text-cyan-300 sm:text-sm">
            CREATED BY
          </div>

          <h1
            className="font-graffiti mt-2 -skew-x-6 select-none bg-gradient-to-r from-[#00e5ff] via-[#c026d3] to-[#ff6b1a] bg-clip-text text-4xl leading-none tracking-wider text-transparent sm:text-6xl md:text-7xl"
            style={{
              filter: 'drop-shadow(0 4px 0 #140826) drop-shadow(0 0 18px rgba(0, 229, 255, 0.55))',
            }}
          >
            ADWAITH.SI
          </h1>

          <div className="mt-4 inline-block -skew-x-6 rounded-lg border border-orange-400/45 bg-[#1b0d33]/90 px-4 py-1.5 shadow-[0_0_24px_rgba(255,107,26,0.3)] sm:mt-5 sm:px-6 sm:py-2">
            <span
              className="font-graffiti text-base tracking-wider text-orange-300 sm:text-xl md:text-2xl"
              style={{
                textShadow: '0 2px 0 #140826, 0 0 12px rgba(255, 107, 26, 0.7)',
              }}
            >
              PARTNER: ASWINLAL
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Animated Loading Progress Bar */}
      <div className="relative z-10 mx-auto w-full max-w-xl px-5 pb-7 sm:px-8 sm:pb-10">
        <div className="rounded-2xl border border-white/15 bg-[#0e071e]/86 p-4 shadow-[0_0_40px_rgba(0,229,255,0.18)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-graffiti text-xs tracking-wider text-cyan-200 sm:text-sm">
              {statusMessage}
            </span>
            <span className="font-mono-tabular text-base font-bold text-orange-300 sm:text-lg">
              {progress}%
            </span>
          </div>

          <div className="relative mt-3 h-4 w-full overflow-hidden rounded-full border border-white/15 bg-[#1a1030]">
            <div
              className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#00e5ff] via-[#b026ff] to-[#ff6b1a] transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                boxShadow: '0 0 18px rgba(0, 229, 255, 0.65), 0 0 28px rgba(255, 107, 26, 0.45)',
              }}
            >
              <div className="animate-loading-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
