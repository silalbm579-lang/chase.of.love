import { Award, Crown, Flame, Loader2, Trophy, User, X } from 'lucide-react';
import { HighScoreEntry } from '../firebase';

interface LeaderboardModalProps {
  scores: HighScoreEntry[];
  loading: boolean;
  error: string | null;
  playerName: string;
  defaultDisplayName?: string | null;
  lastSavedScoreId: string | null;
  onChangePlayerName: (name: string) => void;
  onClose: () => void;
}

export function LeaderboardModal({
  scores,
  loading,
  error,
  playerName,
  defaultDisplayName,
  lastSavedScoreId,
  onChangePlayerName,
  onClose,
}: LeaderboardModalProps) {
  const placeholderName = defaultDisplayName?.trim() || 'Anonymous';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#12071b]/82 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-amber-300/30 bg-[#1b1024]/98 p-6 shadow-[0_0_50px_rgba(251,191,36,0.2)] sm:p-7">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/50 bg-gradient-to-br from-amber-400/25 to-rose-500/25 text-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.3)]">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Global Top 10
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white">Leaderboard</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-rose-100 transition-colors hover:bg-white/[0.14]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Runner Name Input for Next Run */}
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <label
            htmlFor="runner-name-input"
            className="flex items-center gap-1.5 text-xs font-semibold text-rose-100/85"
          >
            <User className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>Your Runner Name (saved when a run ends)</span>
          </label>
          <input
            id="runner-name-input"
            type="text"
            maxLength={40}
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder={placeholderName}
            className="mt-2 w-full rounded-lg border border-white/15 bg-[#12081a] px-3 py-2 text-sm font-medium text-white placeholder:text-rose-200/45 focus:border-amber-300/70 focus:outline-none"
          />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}

        {/* Top 10 Scores List */}
        <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.03]">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 p-8 text-sm text-rose-100/75">
              <Loader2 className="h-6 w-6 animate-spin text-amber-300" aria-hidden="true" />
              <span>Loading top scores...</span>
            </div>
          ) : scores.length === 0 ? (
            <div className="p-8 text-center text-sm text-rose-100/75">
              No scores recorded yet. Finish a run to claim #1!
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {scores.map((entry, idx) => {
                const isLatest = lastSavedScoreId !== null && entry.id === lastSavedScoreId;
                const rank = idx + 1;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors ${
                      isLatest
                        ? 'bg-amber-400/15'
                        : rank === 1
                          ? 'bg-amber-500/[0.07]'
                          : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          rank === 1
                            ? 'bg-amber-400/25 text-amber-300'
                            : rank === 2
                              ? 'bg-slate-300/20 text-slate-200'
                              : rank === 3
                                ? 'bg-orange-400/20 text-orange-300'
                                : 'bg-white/[0.06] text-rose-200/80'
                        }`}
                      >
                        {rank === 1 ? (
                          <Crown className="h-4 w-4" aria-hidden="true" />
                        ) : rank <= 3 ? (
                          <Award className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          `#${rank}`
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {entry.name}
                          {isLatest && (
                            <span className="ml-2 text-xs font-bold text-amber-300">New!</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-rose-200/70">
                          {entry.gameMode === 'endless' ? (
                            <span>Endless</span>
                          ) : entry.levelId ? (
                            <span>Level {entry.levelId}</span>
                          ) : (
                            <span>Story</span>
                          )}
                          {entry.distance > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{entry.distance} m</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 font-mono-tabular text-base font-extrabold text-amber-300">
                      {rank === 1 && (
                        <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
                      )}
                      <span>{entry.score.toLocaleString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 px-5 py-3 text-sm font-bold text-white transition-transform hover:scale-[1.01] hover:from-rose-400 hover:to-pink-400"
        >
          Back to Menu
        </button>
      </div>
    </div>
  );
}
