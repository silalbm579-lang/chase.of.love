export type GamePhase = 'loading' | 'start' | 'playing' | 'paused' | 'crashing' | 'gameover' | 'levelcomplete';

export type PowerUpType = 'magnet' | 'jetpack';

export type ObstacleKind = 'cone' | 'roadblock' | 'overhead' | 'cart' | 'tram';

export type CameraViewMode = 'third-person' | 'first-person';

export type TimeOfDay = 'day' | 'sunset' | 'night';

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
  runDuration: number; // active gameplay seconds
  hearts: number;
  runCoins: number;
  globalCoins: number;
  extraLives: number;
  multiplier: number;
  heartMeter: number; // 0 to 100
  magnetRemaining: number; // seconds
  jetpackRemaining: number; // seconds
  highScore: number;
  speedKmh: number;
  surgeBanner: string | null;
  introBubble: string | null;
  cutsceneTime: number;
  crashFlash: number; // 0 to 1 dark red vignette flash intensity
  goldFlash: number; // 0 to 1 gold HUD reward flash intensity
  cyanFlash: number; // 0 to 1 bright cyan power-up flash intensity
  envFade: number; // 0 to 1 smooth cinematic fade transition between themes
  playFade: number; // 0 to 1 quick 1-second fade-in transition from menu into gameplay
  pickupSeq: number; // increments on every collectible pickup
  comboSeq: number; // increments on every combo multiplier increase
  missionItemLabel: string | null; // active 3D mission item name for story level
  missionCollected: boolean; // whether the level's 3D mission item has been collected
  timeOfDay: TimeOfDay;
  cameraView: CameraViewMode;
  boyScreen: ScreenPoint;
  girlScreen: ScreenPoint;
}

