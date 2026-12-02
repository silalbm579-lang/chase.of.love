import { Check, Coins, Magnet, Rocket, ShieldCheck, Wallet, X } from 'lucide-react';
import { PlayerUpgrades, UPGRADE_CATALOG, UpgradeDefinition, UpgradeId } from '../game/economy';

interface ShopModalProps {
  coinBalance: number;
  upgrades: PlayerUpgrades;
  onPurchase: (upgrade: UpgradeDefinition) => void;
  onClose: () => void;
}

const UPGRADE_ICONS: Record<UpgradeId, typeof Rocket> = {
  headStart: Rocket,
  magnetBoost: Magnet,
  extraLife: ShieldCheck,
};

const ACCENT_STYLES: Record<
  UpgradeDefinition['accent'],
  { iconBox: string; benefitText: string; buyBtn: string }
> = {
  amber: {
    iconBox: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    benefitText: 'text-amber-200',
    buyBtn:
      'bg-amber-400 text-[#1b1024] hover:bg-amber-300 focus-visible:outline-amber-300',
  },
  sky: {
    iconBox: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    benefitText: 'text-sky-200',
    buyBtn:
      'bg-sky-400 text-[#0f172a] hover:bg-sky-300 focus-visible:outline-sky-300',
  },
  rose: {
    iconBox: 'border-rose-400/45 bg-rose-500/18 text-rose-300',
    benefitText: 'text-rose-200',
    buyBtn:
      'bg-rose-500 text-white hover:bg-rose-400 focus-visible:outline-rose-300',
  },
};

export function ShopModal({ coinBalance, upgrades, onPurchase, onClose }: ShopModalProps) {
  const ownedCount = Object.values(upgrades).filter(Boolean).length;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#12081b]/88 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-modal-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1024] shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-sky-200/85">
              <span>Permanent Runner Upgrades</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-rose-200/80">
                {ownedCount}/{UPGRADE_CATALOG.length} Unlocked
              </span>
            </div>
            <h2
              id="shop-modal-title"
              className="font-display mt-0.5 text-2xl font-extrabold tracking-tight text-white"
            >
              Upgrade Shop
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#261635] px-3.5 py-2">
              <Wallet className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span className="font-mono-tabular text-sm font-bold text-amber-200">
                {coinBalance.toLocaleString()}
              </span>
              <span className="text-xs text-amber-100/75">Coins</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-rose-100 transition-colors hover:bg-white/[0.14] focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Upgrade Items */}
        <div className="flex-1 divide-y divide-white/10 overflow-y-auto px-5 py-2 sm:px-6">
          {UPGRADE_CATALOG.map((item) => {
            const Icon = UPGRADE_ICONS[item.id];
            const accent = ACCENT_STYLES[item.accent];
            const isOwned = upgrades[item.id];
            const canAfford = coinBalance >= item.cost;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${accent.iconBox}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="font-display text-base font-bold text-white">
                        {item.name}
                      </h3>
                      <span aria-hidden="true" className="text-xs text-white/30">
                        ·
                      </span>
                      <span className={`text-xs font-semibold ${accent.benefitText}`}>
                        {item.benefitLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-rose-100/75">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end sm:pl-2">
                  {isOwned ? (
                    <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 text-xs font-bold whitespace-nowrap text-emerald-200">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Active</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onPurchase(item)}
                      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-2 ${
                        canAfford
                          ? accent.buyBtn
                          : 'cursor-not-allowed border border-white/10 bg-white/[0.05] text-rose-100/45'
                      }`}
                    >
                      <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono-tabular">
                        {canAfford ? `Buy · ${item.cost}` : `${item.cost} Coins`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#150c1d] px-5 py-3.5 text-xs sm:px-6">
          <span className="text-rose-100/70">
            Collect hearts while running to earn coins automatically.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/[0.14]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
