import { useEffect, useRef, useState } from 'react';

interface LoadingScreenProps {
  onSwoopStart: () => void;
  onComplete: () => void;
}

export function LoadingScreen({ onSwoopStart, onComplete }: LoadingScreenProps) {
  const completedRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const durationMs = 2400;
    const startTime = performance.now();
    let rafId = 0;
    let fadeTimeout = 0;

    const triggerExit = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      setProgress(100);
      onSwoopStart();
      setFadingOut(true);
      fadeTimeout = window.setTimeout(() => {
        onComplete();
      }, 450);
    };

    const step = (now: number) => {
      const elapsed = now - startTime;
      const linear = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - linear, 2.2);
      const pct = Math.min(100, Math.round(eased * 100));

      setProgress(pct);

      if (linear < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        triggerExit();
      }
    };

    rafId = requestAnimationFrame(step);

    // Failsafe guarantee so the loading screen can never get stuck
    const hardTimeout = window.setTimeout(() => {
      triggerExit();
    }, 3200);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(fadeTimeout);
      clearTimeout(hardTimeout);
    };
  }, [onSwoopStart, onComplete]);

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 flex flex-col justify-between overflow-hidden transition-all duration-450 ease-out ${
        fadingOut ? 'scale-[1.03] opacity-0' : 'scale-100 opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label={`Loading game, ${progress}%`}
    >
      {/* Subtle Top & Bottom Edge Scrims (Center 3D character & Sunset City remain 100% unobstructed) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-[#14071f]/78 via-[#14071f]/32 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#12061c]/88 via-[#12061c]/44 to-transparent"
      />

      {/* Upper Sky Hero Credits: Glowing Neon Pulse Typography (Unboxed over Sunset Horizon) */}
      <header className="relative z-10 flex flex-col items-center px-5 pt-7 text-center sm:pt-10">
        <div
          className="font-display text-[11px] font-bold tracking-[0.34em] text-cyan-200 sm:text-xs"
          style={{
            textShadow: '0 0 12px rgba(34, 211, 238, 0.85), 0 2px 6px rgba(10, 4, 20, 0.9)',
          }}
        >
          CREATED BY
        </div>

        <h1 className="font-graffiti animate-neon-text-pulse mt-1.5 -skew-x-6 select-none bg-gradient-to-r from-cyan-300 via-pink-400 to-amber-300 bg-clip-text text-4xl leading-none tracking-wider text-transparent sm:text-6xl">
          ADWAITH.SI
        </h1>

        <div className="mt-3 sm:mt-3.5">
          <span className="font-graffiti animate-neon-partner-pulse inline-block -skew-x-6 text-sm tracking-[0.18em] text-amber-300 sm:text-lg">
            PARTNER: ASWINLAL
          </span>
        </div>
      </header>

      {/* Center Viewport Left Completely Open for Live 3D Running Character & Sunset Sakura City */}
      <div className="flex-1" aria-hidden="true" />

      {/* Bottom Sleek Futuristic Neon Line Loading Bar */}
      <footer className="relative z-10 mx-auto w-full max-w-xl px-6 pb-8 sm:px-8 sm:pb-11">
        <div className="flex items-end justify-between gap-4">
          <span
            className="font-display text-xs font-extrabold tracking-[0.22em] text-cyan-200 sm:text-sm"
            style={{
              textShadow:
                '0 0 12px rgba(34, 211, 238, 0.9), 0 0 24px rgba(244, 63, 94, 0.45), 0 2px 4px rgba(10, 4, 20, 0.9)',
            }}
          >
            WARMING UP SUNSET TRACKS...
          </span>
          <span
            className="font-mono-tabular text-sm font-bold text-amber-300 sm:text-base"
            style={{
              textShadow: '0 0 12px rgba(251, 191, 36, 0.85), 0 2px 4px rgba(10, 4, 20, 0.9)',
            }}
          >
            {progress}%
          </span>
        </div>

        {/* Sleek Neon Laser Rail */}
        <div className="relative mt-3 h-[4px] w-full overflow-visible rounded-full bg-white/15">
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-cyan-300 via-fuchsia-400 to-amber-300 transition-[width] duration-75"
            style={{
              width: `${progress}%`,
              boxShadow:
                '0 0 14px rgba(34, 211, 238, 0.95), 0 0 28px rgba(244, 63, 94, 0.72), 0 0 42px rgba(251, 191, 36, 0.45)',
            }}
          >
            <div className="animate-loading-sheen absolute inset-0 overflow-hidden rounded-full">
              <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
            </div>
          </div>

          {/* Glowing Leading Neon Photon Tip */}
          {progress > 1 && progress < 100 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-2.5 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
              style={{
                left: `${progress}%`,
                boxShadow:
                  '0 0 14px #ffffff, 0 0 24px rgba(34, 211, 238, 1), 0 0 36px rgba(244, 63, 94, 0.9)',
              }}
            />
          )}
        </div>
      </footer>
    </div>
  );
}
