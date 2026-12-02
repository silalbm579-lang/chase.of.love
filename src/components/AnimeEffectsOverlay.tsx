import type { CSSProperties } from 'react';
import { CameraViewMode, GamePhase, TimeOfDay } from '../game/types';

interface AnimeEffectsOverlayProps {
  phase: GamePhase;
  speedKmh: number;
  cameraView: CameraViewMode;
  timeOfDay: TimeOfDay;
  isLoading: boolean;
  hasOpenModal?: boolean;
}

interface PetalSpec {
  id: number;
  leftPercent: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  tint: string;
}

interface SpeedLineSpec {
  id: number;
  side: 'left' | 'right' | 'top' | 'bottom';
  posPercent: number;
  angleDeg: number;
  lengthPx: number;
  thicknessPx: number;
  durationSec: number;
  delaySec: number;
  tint: string;
}

const SAKURA_PETALS: PetalSpec[] = [
  { id: 1, leftPercent: -4, sizePx: 14, durationSec: 8.4, delaySec: -1.2, tint: '#ffc2d9' },
  { id: 2, leftPercent: 6, sizePx: 11, durationSec: 9.8, delaySec: -4.7, tint: '#ffd6e6' },
  { id: 3, leftPercent: 14, sizePx: 16, durationSec: 7.9, delaySec: -2.5, tint: '#ffa8ca' },
  { id: 4, leftPercent: 22, sizePx: 12, durationSec: 10.6, delaySec: -6.1, tint: '#ffe3ee' },
  { id: 5, leftPercent: 31, sizePx: 15, durationSec: 8.8, delaySec: -0.9, tint: '#ffbad4' },
  { id: 6, leftPercent: 40, sizePx: 11, durationSec: 9.2, delaySec: -5.4, tint: '#ffd6e6' },
  { id: 7, leftPercent: 48, sizePx: 17, durationSec: 7.6, delaySec: -3.1, tint: '#ffb3d0' },
  { id: 8, leftPercent: 56, sizePx: 13, durationSec: 10.2, delaySec: -7.2, tint: '#ffe8f1' },
  { id: 9, leftPercent: 64, sizePx: 15, durationSec: 8.5, delaySec: -2.1, tint: '#ffc2d9' },
  { id: 10, leftPercent: 72, sizePx: 12, durationSec: 9.5, delaySec: -5.9, tint: '#ffa8ca' },
  { id: 11, leftPercent: 80, sizePx: 16, durationSec: 8.1, delaySec: -4.0, tint: '#ffd6e6' },
  { id: 12, leftPercent: 88, sizePx: 12, durationSec: 10.4, delaySec: -1.8, tint: '#ffe3ee' },
  { id: 13, leftPercent: 10, sizePx: 13, durationSec: 9.0, delaySec: -7.8, tint: '#ffbad4' },
  { id: 14, leftPercent: 52, sizePx: 14, durationSec: 8.7, delaySec: -6.6, tint: '#ffc2d9' },
  // Extra heavy falling sakura petals for Anime Sunset mode
  { id: 15, leftPercent: -8, sizePx: 18, durationSec: 6.8, delaySec: -0.4, tint: '#fda4af' },
  { id: 16, leftPercent: 2, sizePx: 15, durationSec: 7.4, delaySec: -3.6, tint: '#ffbad4' },
  { id: 17, leftPercent: 18, sizePx: 19, durationSec: 6.5, delaySec: -1.5, tint: '#ffb3d0' },
  { id: 18, leftPercent: 27, sizePx: 14, durationSec: 7.9, delaySec: -5.2, tint: '#ffd6e6' },
  { id: 19, leftPercent: 36, sizePx: 17, durationSec: 6.9, delaySec: -2.8, tint: '#fda4af' },
  { id: 20, leftPercent: 44, sizePx: 13, durationSec: 7.3, delaySec: -4.4, tint: '#ffa8ca' },
  { id: 21, leftPercent: 54, sizePx: 18, durationSec: 6.6, delaySec: -0.7, tint: '#ffc2d9' },
  { id: 22, leftPercent: 60, sizePx: 15, durationSec: 7.7, delaySec: -3.9, tint: '#fda4af' },
  { id: 23, leftPercent: 68, sizePx: 16, durationSec: 7.0, delaySec: -6.0, tint: '#ffbad4' },
  { id: 24, leftPercent: 76, sizePx: 14, durationSec: 8.0, delaySec: -1.1, tint: '#ffd6e6' },
  { id: 25, leftPercent: 84, sizePx: 18, durationSec: 6.7, delaySec: -4.9, tint: '#ffb3d0' },
  { id: 26, leftPercent: 92, sizePx: 15, durationSec: 7.5, delaySec: -2.3, tint: '#fda4af' },
  { id: 27, leftPercent: 12, sizePx: 17, durationSec: 7.1, delaySec: -5.6, tint: '#ffe3ee' },
  { id: 28, leftPercent: 46, sizePx: 16, durationSec: 6.4, delaySec: -3.3, tint: '#ffa8ca' },
];

const SPEED_LINES: SpeedLineSpec[] = [
  // Left edge converging inward
  { id: 1, side: 'left', posPercent: 10, angleDeg: 18, lengthPx: 150, thicknessPx: 2.5, durationSec: 0.34, delaySec: -0.05, tint: '#ffffff' },
  { id: 2, side: 'left', posPercent: 22, angleDeg: 11, lengthPx: 185, thicknessPx: 2, durationSec: 0.28, delaySec: -0.18, tint: '#e0f2fe' },
  { id: 3, side: 'left', posPercent: 35, angleDeg: 5, lengthPx: 140, thicknessPx: 3, durationSec: 0.31, delaySec: -0.11, tint: '#ffffff' },
  { id: 4, side: 'left', posPercent: 50, angleDeg: 0, lengthPx: 165, thicknessPx: 2, durationSec: 0.26, delaySec: -0.22, tint: '#ffffff' },
  { id: 5, side: 'left', posPercent: 66, angleDeg: -6, lengthPx: 175, thicknessPx: 2.5, durationSec: 0.33, delaySec: -0.08, tint: '#ffffff' },
  { id: 6, side: 'left', posPercent: 80, angleDeg: -13, lengthPx: 155, thicknessPx: 2, durationSec: 0.29, delaySec: -0.16, tint: '#e0f2fe' },
  { id: 7, side: 'left', posPercent: 90, angleDeg: -19, lengthPx: 170, thicknessPx: 3, durationSec: 0.35, delaySec: -0.24, tint: '#ffffff' },

  // Right edge converging inward
  { id: 8, side: 'right', posPercent: 11, angleDeg: -18, lengthPx: 155, thicknessPx: 2.5, durationSec: 0.32, delaySec: -0.12, tint: '#ffffff' },
  { id: 9, side: 'right', posPercent: 24, angleDeg: -11, lengthPx: 180, thicknessPx: 2, durationSec: 0.27, delaySec: -0.04, tint: '#e0f2fe' },
  { id: 10, side: 'right', posPercent: 38, angleDeg: -4, lengthPx: 145, thicknessPx: 3, durationSec: 0.34, delaySec: -0.21, tint: '#ffffff' },
  { id: 11, side: 'right', posPercent: 52, angleDeg: 0, lengthPx: 165, thicknessPx: 2, durationSec: 0.28, delaySec: -0.14, tint: '#ffffff' },
  { id: 12, side: 'right', posPercent: 67, angleDeg: 7, lengthPx: 175, thicknessPx: 2.5, durationSec: 0.31, delaySec: -0.07, tint: '#ffffff' },
  { id: 13, side: 'right', posPercent: 81, angleDeg: 14, lengthPx: 155, thicknessPx: 2, durationSec: 0.29, delaySec: -0.19, tint: '#e0f2fe' },
  { id: 14, side: 'right', posPercent: 91, angleDeg: 20, lengthPx: 165, thicknessPx: 3, durationSec: 0.33, delaySec: -0.25, tint: '#ffffff' },

  // Top & Bottom corners for extra velocity framing without entering center lane
  { id: 15, side: 'top', posPercent: 18, angleDeg: 64, lengthPx: 125, thicknessPx: 2, durationSec: 0.30, delaySec: -0.09, tint: '#ffffff' },
  { id: 16, side: 'top', posPercent: 82, angleDeg: 116, lengthPx: 125, thicknessPx: 2, durationSec: 0.29, delaySec: -0.17, tint: '#e0f2fe' },
  { id: 17, side: 'bottom', posPercent: 16, angleDeg: -62, lengthPx: 130, thicknessPx: 2, durationSec: 0.31, delaySec: -0.13, tint: '#ffffff' },
  { id: 18, side: 'bottom', posPercent: 84, angleDeg: -118, lengthPx: 130, thicknessPx: 2, durationSec: 0.28, delaySec: -0.20, tint: '#ffffff' },
];

export function AnimeEffectsOverlay({
  phase,
  speedKmh,
  cameraView,
  timeOfDay,
  isLoading,
  hasOpenModal = false,
}: AnimeEffectsOverlayProps) {
  const showPetals =
    isLoading || phase === 'loading' || phase === 'start' || phase === 'playing' || phase === 'levelcomplete';
  const activePetals =
    phase === 'start' || timeOfDay === 'sunset' || isLoading ? SAKURA_PETALS : SAKURA_PETALS.slice(0, 14);

  // In Night mode, bright white edge streak lines stay active across the run to heighten speed perception
  const isNight = timeOfDay === 'night';
  const thresholdKmh = isNight ? 24 : cameraView === 'first-person' ? 33 : 40;
  const speedRatio =
    phase === 'playing'
      ? Math.max(0, Math.min(1, (speedKmh - thresholdKmh) / 24))
      : 0;
  const speedOpacity =
    phase === 'playing' && isNight
      ? 0.42 + speedRatio * 0.48
      : speedRatio > 0.04
        ? 0.16 + speedRatio * 0.62
        : 0;

  const layerZClass =
    (phase === 'start' || isLoading) && !hasOpenModal ? 'z-35' : 'z-10';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${layerZClass} overflow-hidden`}
    >
      {/* Subtle anime-style cherry blossom petals drifting across the viewport (heavy during Anime Sunset) */}
      {showPetals &&
        activePetals.map((petal) => (
          <svg
            key={petal.id}
            viewBox="0 0 24 24"
            className="animate-anime-petal absolute -top-6"
            style={{
              left: `${petal.leftPercent}%`,
              width: `${petal.sizePx}px`,
              height: `${petal.sizePx}px`,
              animationDuration: `${petal.durationSec}s`,
              animationDelay: `${petal.delaySec}s`,
              filter: 'drop-shadow(0 2px 4px rgba(244, 114, 182, 0.28))',
            }}
          >
            <path
              d="M12 2 C15.8 4.2 19 8.6 17.8 14.5 C16.9 18.6 14.4 20.8 12.6 21.8 L12 18.2 L11.4 21.8 C9.6 20.8 7.1 18.6 6.2 14.5 C5 8.6 8.2 4.2 12 2 Z"
              fill={petal.tint}
              fillOpacity="0.92"
            />
          </svg>
        ))}

      {/* Anime edge speed lines when running fast (keeps central 70% lane sightline completely unobstructed) */}
      {speedOpacity > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{ opacity: speedOpacity }}
        >
          {SPEED_LINES.map((line) => {
            const containerStyle: CSSProperties =
              line.side === 'left'
                ? {
                    left: '-18px',
                    top: `${line.posPercent}%`,
                    transform: `rotate(${line.angleDeg}deg)`,
                    transformOrigin: 'left center',
                  }
                : line.side === 'right'
                  ? {
                      right: '-18px',
                      top: `${line.posPercent}%`,
                      transform: `rotate(${line.angleDeg}deg) scaleX(-1)`,
                      transformOrigin: 'right center',
                    }
                  : line.side === 'top'
                    ? {
                        top: '-10px',
                        left: `${line.posPercent}%`,
                        transform: `rotate(${line.angleDeg}deg)`,
                        transformOrigin: 'left center',
                      }
                    : {
                        bottom: '-10px',
                        left: `${line.posPercent}%`,
                        transform: `rotate(${line.angleDeg}deg)`,
                        transformOrigin: 'left center',
                      };

            return (
              <div key={line.id} className="absolute" style={containerStyle}>
                <div
                  className="animate-anime-speed-line rounded-full"
                  style={
                    {
                      width: `${line.lengthPx}px`,
                      height: `${line.thicknessPx}px`,
                      background: `linear-gradient(90deg, ${line.tint} 0%, rgba(255,255,255,0.65) 45%, transparent 100%)`,
                      animationDuration: `${line.durationSec}s`,
                      animationDelay: `${line.delaySec}s`,
                      '--streak-start': '-30px',
                      '--streak-end': '95px',
                      '--streak-alpha': '0.88',
                    } as CSSProperties
                  }
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
