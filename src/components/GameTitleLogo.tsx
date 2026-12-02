interface GameTitleLogoProps {
  variant?: 'loading' | 'menu';
}

export function GameTitleLogo({ variant = 'menu' }: GameTitleLogoProps) {
  const isLoading = variant === 'loading';

  return (
    <div className="pointer-events-none flex flex-col items-center text-center select-none">
      {/* Stylized Romantic Neon Crest + Winged Heart Emblem */}
      <div
        aria-hidden="true"
        className={`flex items-center justify-center gap-3 ${isLoading ? 'mb-1.5' : 'mb-1'}`}
      >
        <svg
          viewBox="0 0 180 34"
          className={isLoading ? 'h-7 w-40 sm:h-8 sm:w-48' : 'h-6 w-36 sm:h-7 sm:w-44'}
          fill="none"
        >
          <defs>
            <linearGradient id="crestCyanPink" x1="0" y1="0" x2="180" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
          </defs>
          {/* Left Neon Wing Flourish */}
          <path
            d="M12 18 H62 C68 18 72 13 76 11"
            stroke="url(#crestCyanPink)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M28 24 H66"
            stroke="#67e8f9"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Center Stylized Heart */}
          <path
            d="M90 29 C90 29 75 19.5 75 11.5 C75 7.4 78.3 4.5 82.2 4.5 C85.3 4.5 88.1 6.3 90 9.1 C91.9 6.3 94.7 4.5 97.8 4.5 C101.7 4.5 105 7.4 105 11.5 C105 19.5 90 29 90 29 Z"
            fill="#fb7185"
            fillOpacity="0.28"
            stroke="url(#crestCyanPink)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Tiny Sakura Accent Inside Heart */}
          <circle cx="90" cy="14" r="2.2" fill="#fde047" />
          {/* Right Neon Wing Flourish */}
          <path
            d="M168 18 H118 C112 18 108 13 104 11"
            stroke="url(#crestCyanPink)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M152 24 H114"
            stroke="#fde047"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      </div>

      {/* Main Stylized Glowing Neon Game Logo */}
      <div className="animate-logo-neon-pulse relative flex flex-col items-center">
        <h1
          className={`font-graffiti -skew-x-6 tracking-wide text-transparent bg-clip-text bg-gradient-to-b from-white via-pink-200 to-rose-400 ${
            isLoading
              ? 'text-4xl leading-none sm:text-6xl'
              : 'text-3xl leading-none sm:text-5xl md:text-[3.4rem]'
          }`}
          style={{
            WebkitTextStroke: '1px rgba(255, 255, 255, 0.35)',
          }}
        >
          CHASE{' '}
          <span className="font-display align-middle text-[0.58em] font-extrabold italic tracking-widest text-amber-200">
            of
          </span>{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-pink-300 to-amber-300 bg-clip-text text-transparent">
            LOVE
          </span>
        </h1>
      </div>

      {/* Creator Credit Directly Beneath Game Logo */}
      <div
        className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 ${
          isLoading ? 'mt-2.5' : 'mt-1.5'
        }`}
      >
        <span
          className={`font-display font-extrabold tracking-[0.26em] text-cyan-200 ${
            isLoading ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'
          }`}
          style={{
            textShadow:
              '0 0 12px rgba(34, 211, 238, 0.9), 0 0 26px rgba(244, 63, 94, 0.45), 0 2px 5px rgba(10, 4, 20, 0.95)',
          }}
        >
          CREATED BY <span className="text-white">ADWAITH.SI</span>
        </span>

        <span aria-hidden="true" className="text-xs text-pink-300/75">
          ·
        </span>

        <span
          className={`font-display animate-neon-partner-pulse font-extrabold tracking-[0.2em] text-amber-300 ${
            isLoading ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'
          }`}
        >
          PARTNER: ASWINLAL
        </span>
      </div>
    </div>
  );
}
