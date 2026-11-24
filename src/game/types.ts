export type GamePhase = 'start' | 'playing' | 'paused' | 'gameover' | 'levelcomplete';

export type PowerUpType = 'magnet' | 'jetpack';

export type ObstacleKind = 'cone' | 'roadblock' | 'overhead' | 'cart' | 'tram';

export interface ScreenPoint {
  x: number; // percentage 0..100
  y: number; // percentage 0..100
}

export interface HudSnapshot {
  phase: GamePhase;
  gameMode: 'story' | 'endless';
  levelId: number | null;
  levelTitle: string;
  targetDistance: number;
  score: number;
  distance: number;
  hearts: number;
  multiplier: number;
  heartMeter: number; // 0 to 100
  magnetRemaining: number; // seconds
  jetpackRemaining: number; // seconds
  highScore: number;
  speedKmh: number;
  surgeBanner: string | null;
  introBubble: string | null;
  cutsceneTime: number;
  boyScreen: ScreenPoint;
  girlScreen: ScreenPoint;
}
