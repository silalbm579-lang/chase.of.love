import { useState } from 'react';
import { CheckCircle2, Heart, Lock, MapPin, Play, Sparkles, Unlock, X } from 'lucide-react';
import { DifficultyMode, LevelConfig, MODE_INFO, STORY_LEVELS } from '../game/levels';

interface LevelSelectModalProps {
  unlockedLevel: number;
  completedLevels: number[];
  selectedLevelId: number;
  allUnlocked: boolean;
  onToggleUnlockAll: () => void;
  onSelectLevel: (level: LevelConfig) => void;
  onClose: () => void;
}

const MODES: DifficultyMode[] = ['easy', 'medium', 'hard'];

export function LevelSelectModal({
  unlockedLevel,
  completedLevels,
  selectedLevelId,
  allUnlocked,
  onToggleUnlockAll,
  onSelectLevel,
  onClose,
}: LevelSelectModalProps) {
  const initialMode =
    STORY_LEVELS.find((lvl) => lvl.id === selectedLevelId)?.mode ?? 'easy';
  const [activeMode, setActiveMode] = useState<DifficultyMode>(initialMode);

  const levelsInMode = STORY_LEVELS.filter((lvl) => lvl.mode === activeMode);
  const modeMeta = MODE_INFO[activeMode];
  const completedCount = completedLevels.length;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#140a1a]/88 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1024] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
              <span>30-Level Romantic Story Adventure</span>
              <span className="font-mono-tabular text-amber-200">
                ({completedCount}/30 Completed)
              </span>
            </div>
            <h2 className="font-display mt-0.5 text-2xl font-extrabold text-white">
              Choose Your Chapter
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleUnlockAll}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                allUnlocked
                  ? 'border-amber-300/40 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-white/[0.06] text-rose-100 hover:bg-white/[0.12]'
              }`}
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{allUnlocked ? 'All 30 Unlocked' : 'Unlock All 30'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close level selector"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-rose-100 transition-colors hover:bg-white/[0.14]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 3 Difficulty Mode Tabs */}
        <div className="grid grid-cols-3 gap-2 border-b border-white/10 bg-[#150c1d] p-3 sm:px-6">
          {MODES.map((modeKey) => {
            const info = MODE_INFO[modeKey];
            const isSelected = activeMode === modeKey;
            const modeDone = STORY_LEVELS.filter(
              (l) => l.mode === modeKey && completedLevels.includes(l.id)
            ).length;

            return (
              <button
                key={modeKey}
                type="button"
                onClick={() => setActiveMode(modeKey)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'border-rose-400/60 bg-rose-500/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-rose-100/75 hover:bg-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold tracking-wide text-amber-200">
                    {info.label}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-rose-200/80">
                    {modeDone}/10
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">{info.range}</div>
                <div className="hidden truncate text-[11px] text-rose-200/75 sm:block">
                  {info.theme}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Mode Banner */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-5 py-2.5 text-xs sm:px-6">
          <span className="font-semibold text-rose-200">
            {modeMeta.label} · {modeMeta.theme}
          </span>
          <span className="text-rose-100/70">
            {activeMode === 'easy'
              ? 'Gentle pace · Building the spark'
              : activeMode === 'medium'
              ? 'Faster streets · Growing closer'
              : 'High-speed challenge · Road to forever'}
          </span>
        </div>

        {/* 10 Levels Grid */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6">
          {levelsInMode.map((level) => {
            const isUnlocked = allUnlocked || level.id <= unlockedLevel;
            const isCompleted = completedLevels.includes(level.id);
            const isCurrent = level.id === selectedLevelId;
            const isProposalMilestone =
              level.id === 10 || level.id === 20 || level.id === 30;

            return (
              <button
                key={level.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectLevel(level)}
                className={`group flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  !isUnlocked
                    ? 'cursor-not-allowed border-white/8 bg-white/[0.02] opacity-55'
                    : isCurrent
                    ? 'border-rose-400/70 bg-rose-500/18 hover:bg-rose-500/25'
                    : 'border-white/12 bg-white/[0.04] hover:border-rose-300/45 hover:bg-white/[0.09]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-tabular inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-bold ${
                        isCompleted
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : isUnlocked
                          ? 'bg-rose-500/25 text-rose-200'
                          : 'bg-white/10 text-white/50'
                      }`}
                    >
                      {level.id}
                    </span>
                    <span className="truncate text-sm font-bold text-white">
                      {level.title}
                    </span>
                    {isProposalMilestone && (
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-amber-300"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-100/75">
                    <MapPin className="h-3 w-3 shrink-0 text-rose-300" aria-hidden="true" />
                    <span className="truncate">{level.location}</span>
                  </div>

                  <div className="mt-2 flex items-center gap-3 font-mono-tabular text-[11px] text-rose-200/70">
                    <span>Goal: {level.targetDistance} m</span>
                    <span>·</span>
                    <span>
                      {level.weather === 'none'
                        ? level.isNight
                          ? 'Night Lights'
                          : 'Clear Sky'
                        : level.weather.charAt(0).toUpperCase() + level.weather.slice(1)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end justify-between self-stretch">
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-label="Completed" />
                  ) : isUnlocked ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white transition-transform group-hover:scale-105">
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    </span>
                  ) : (
                    <Lock className="h-4 w-4 text-white/40" aria-label="Locked" />
                  )}

                  {isUnlocked && (
                    <span className="mt-2 text-[11px] font-semibold text-amber-200">
                      {isCompleted ? 'Replay' : 'Play'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
