import { ArrowRight, Check, Heart, Map, Sparkles } from 'lucide-react';
import { LevelConfig, MODE_INFO } from '../game/levels';
import { getMissionItemLabel } from '../game/models';
import { ScreenPoint } from '../game/types';

interface CutsceneOverlayProps {
  level: LevelConfig;
  score: number;
  hearts: number;
  cutsceneTime: number;
  boyScreen: ScreenPoint;
  girlScreen: ScreenPoint;
  onContinue: () => void;
  onOpenLevelSelect: () => void;
  onBackToMenu: () => void;
}

interface ActiveBubble {
  key: string;
  speaker: 'boy' | 'girl';
  text: string;
  pos: ScreenPoint;
}

function getActiveBubble(
  level: LevelConfig,
  t: number,
  boyScreen: ScreenPoint,
  girlScreen: ScreenPoint
): ActiveBubble | null {
  const isFinale = level.id === 30 || level.ending.mood === 'proposal_yes';

  if (isFinale) {
    if (t >= 1.0 && t < 3.4 && level.ending.roseLine) {
      return {
        key: `${level.id}-rose`,
        speaker: 'boy',
        text: level.ending.roseLine,
        pos: boyScreen,
      };
    }
    if (t >= 3.6 && t < 6.0) {
      return {
        key: `${level.id}-boy`,
        speaker: 'boy',
        text: level.ending.boyLine,
        pos: boyScreen,
      };
    }
    if (t >= 6.2 && t < 8.8) {
      return {
        key: `${level.id}-girl`,
        speaker: 'girl',
        text: level.ending.girlLine,
        pos: girlScreen,
      };
    }
    return null;
  }

  if (t >= 0.9 && t < 3.4) {
    return {
      key: `${level.id}-boy`,
      speaker: 'boy',
      text: level.ending.boyLine,
      pos: boyScreen,
    };
  }
  if (t >= 3.6 && t < 6.1) {
    return {
      key: `${level.id}-girl`,
      speaker: 'girl',
      text: level.ending.girlLine,
      pos: girlScreen,
    };
  }
  return null;
}

export function CutsceneOverlay({
  level,
  score,
  hearts,
  cutsceneTime,
  boyScreen,
  girlScreen,
  onContinue,
  onOpenLevelSelect,
  onBackToMenu,
}: CutsceneOverlayProps) {
  const modeInfo = MODE_INFO[level.mode];
  const isFinaleProposal = level.id === 30 || level.ending.mood === 'proposal_yes';
  const bubble = getActiveBubble(level, cutsceneTime, boyScreen, girlScreen);
  const missionItemName = getMissionItemLabel(level.ending.prop);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {/* Compact Top-Left Level Badge (leaves full viewport open) */}
      <div className="pointer-events-auto absolute top-4 left-4 flex items-center gap-3 rounded-xl border border-white/15 bg-[#160b21]/88 px-3.5 py-2 shadow-lg">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
            {modeInfo.label} · Lv {level.id}
          </div>
          <div className="font-display text-sm font-extrabold text-white sm:text-base">
            {level.title}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
            <Check className="h-3 w-3" aria-hidden="true" />
            <span>{missionItemName}</span>
          </div>
        </div>
        <div className="h-6 w-px bg-white/15" />
        <div className="flex items-center gap-2.5 font-mono-tabular text-xs">
          <span className="font-bold text-white">{score.toLocaleString()}</span>
          <span className="flex items-center gap-1 font-semibold text-rose-300">
            <Heart className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
            {hearts}
          </span>
        </div>
      </div>

      {/* Single Comic-Style Speech Bubble Anchored Near Speaking Character */}
      {bubble && (
        <div
          key={bubble.key}
          className="animate-comic-bubble pointer-events-none absolute z-20"
          style={{
            left: `${bubble.pos.x}%`,
            top: `${Math.max(18, bubble.pos.y - 4)}%`,
          }}
        >
          <div
            className={`relative max-w-[210px] rounded-2xl border-2 px-3.5 py-2 text-center shadow-[3px_3px_0px_rgba(20,9,26,0.9)] ${
              bubble.speaker === 'girl'
                ? 'border-[#881337] bg-[#fff5f7] text-[#1b1024]'
                : 'border-[#1e293b] bg-white text-[#1b1024]'
            }`}
          >
            <span
              className={`block text-[9px] font-extrabold uppercase tracking-wider ${
                bubble.speaker === 'girl' ? 'text-rose-600' : 'text-sky-700'
              }`}
            >
              {bubble.speaker === 'girl' ? 'Her' : 'Him'}
            </span>
            <p className="mt-0.5 text-xs font-extrabold leading-snug sm:text-sm">
              {bubble.text}
            </p>
            {/* Comic Speech Tail */}
            <span
              aria-hidden="true"
              className={`absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 ${
                bubble.speaker === 'girl'
                  ? 'border-[#881337] bg-[#fff5f7]'
                  : 'border-[#1e293b] bg-white'
              }`}
            />
          </div>
        </div>
      )}

      {/* Slim Bottom-Center Continue Dock */}
      <div className="pointer-events-auto absolute inset-x-0 bottom-4 flex justify-center px-4">
        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#160b21]/90 p-2 shadow-2xl">
          <button
            type="button"
            onClick={onContinue}
            className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition-colors sm:px-6 sm:text-sm ${
              isFinaleProposal
                ? 'bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400'
                : 'bg-rose-500 hover:bg-rose-400'
            }`}
          >
            {isFinaleProposal ? (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>WATCH WEDDING</span>
              </>
            ) : (
              <>
                <span>CONTINUE · LV {level.id + 1}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenLevelSelect}
            aria-label="Open 30-level map"
            className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-rose-100 transition-colors hover:bg-white/[0.12]"
          >
            <Map className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Levels</span>
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="h-10 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-rose-200/85 transition-colors hover:bg-white/[0.1]"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
