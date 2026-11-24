import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Map,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface WeddingSlideshowProps {
  onCloseToMenu: () => void;
  onOpenLevelSelect: () => void;
}

interface WeddingSlide {
  id: string;
  chapter: string;
  title: string;
  caption: string;
  imageSrc: string;
  objectPosition: string;
  scaleClass: string;
}

const WEDDING_SLIDES: WeddingSlide[] = [
  {
    id: 'engagement',
    chapter: 'Moment I of VII',
    title: 'The Engagement Photograph',
    caption:
      'Surrounded by glowing rose arches under the starlit sky, her tearful YES sealed the promise of forever.',
    imageSrc: '/src/assets/images/wedding_engagement_1795506973260.jpg',
    objectPosition: '50% 42%',
    scaleClass: 'scale-100',
  },
  {
    id: 'bride',
    chapter: 'Moment II of VII',
    title: 'The Bride in Her Wedding Dress',
    caption:
      'Radiant in pearl-ivory silk and holding a cascade of crimson roses, she steps down the candlelit aisle.',
    imageSrc: '/src/assets/images/wedding_bride_groom_1795506974100.jpg',
    objectPosition: '28% 35%',
    scaleClass: 'scale-125',
  },
  {
    id: 'groom',
    chapter: 'Moment III of VII',
    title: 'The Groom in His Wedding Outfit',
    caption:
      'In a tailored evening tuxedo with a red rose boutonniere, the boy who never stopped running waits with tears of joy.',
    imageSrc: '/src/assets/images/wedding_bride_groom_1795506974100.jpg',
    objectPosition: '74% 35%',
    scaleClass: 'scale-125',
  },
  {
    id: 'ceremony',
    chapter: 'Moment IV of VII',
    title: 'The Wedding Ceremony',
    caption:
      'Beneath crystal chandeliers and cascading floral garlands, their journey of thirty chapters becomes one shared life.',
    imageSrc: '/src/assets/images/wedding_ceremony_rings_1795506973557.jpg',
    objectPosition: '50% 45%',
    scaleClass: 'scale-100',
  },
  {
    id: 'rings',
    chapter: 'Moment V of VII',
    title: 'The Ring Exchange',
    caption:
      'Golden bands meet at the altar—two promises whispered softly as petals drift through the warm light.',
    imageSrc: '/src/assets/images/wedding_ceremony_rings_1795506973557.jpg',
    objectPosition: '50% 58%',
    scaleClass: 'scale-135',
  },
  {
    id: 'celebration',
    chapter: 'Moment VI of VII',
    title: 'The Marriage Celebration',
    caption:
      'Fireworks bloom across the night horizon as they step hand-in-hand through cheering garlands and golden confetti.',
    imageSrc: '/src/assets/images/wedding_celebration_1795506974524.jpg',
    objectPosition: '50% 45%',
    scaleClass: 'scale-100',
  },
  {
    id: 'final-photo',
    chapter: 'Moment VII of VII',
    title: 'Final Wedding Photograph Together',
    caption:
      'Framed beneath rose petals and glowing twilight, every hurdle and heartbeat was worth this timeless portrait.',
    imageSrc: '/src/assets/images/wedding_final_photo_1795506974131.jpg',
    objectPosition: '50% 40%',
    scaleClass: 'scale-100',
  },
];

const PETALS = Array.from({ length: 16 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 6.5 + 3) % 96}%`,
  duration: `${6 + (idx % 5) * 1.4}s`,
  delay: `${-(idx * 0.7)}s`,
  size: 10 + (idx % 4) * 4,
}));

export function WeddingSlideshow({
  onCloseToMenu,
  onOpenLevelSelect,
}: WeddingSlideshowProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [isFinale, setIsFinale] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!autoPlay || isFinale) return;
    const timer = window.setTimeout(() => {
      if (slideIndex < WEDDING_SLIDES.length - 1) {
        setSlideIndex((prev) => prev + 1);
      } else {
        setIsFinale(true);
      }
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [autoPlay, slideIndex, isFinale]);

  const currentSlide = WEDDING_SLIDES[slideIndex];

  const handleNext = () => {
    if (isFinale) return;
    if (slideIndex < WEDDING_SLIDES.length - 1) {
      setSlideIndex((prev) => prev + 1);
    } else {
      setIsFinale(true);
    }
  };

  const handlePrev = () => {
    if (isFinale) {
      setIsFinale(false);
      setSlideIndex(WEDDING_SLIDES.length - 1);
      return;
    }
    setSlideIndex((prev) => Math.max(0, prev - 1));
  };

  const handleReplay = () => {
    setIsFinale(false);
    setSlideIndex(0);
    setAutoPlay(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#120718] text-white">
      {/* Subtle Rose Petal Shower */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
        {PETALS.map((petal) => (
          <span
            key={petal.id}
            className="animate-petal-fall absolute top-0 rounded-full bg-gradient-to-br from-rose-300/80 to-pink-500/70"
            style={{
              left: petal.left,
              width: `${petal.size}px`,
              height: `${petal.size * 0.72}px`,
              animationDuration: petal.duration,
              animationDelay: petal.delay,
            }}
          />
        ))}
      </div>

      {/* Main Image / Finale Stage */}
      {!isFinale ? (
        <div className="relative flex-1 overflow-hidden">
          {failedImages[currentSlide.id] ? (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2a1138] via-[#4a1942] to-[#1a0b24] p-8 text-center">
              <Heart className="h-16 w-16 fill-rose-400 text-rose-300" aria-hidden="true" />
              <div className="mt-4 font-display text-3xl font-extrabold text-white">
                {currentSlide.title}
              </div>
            </div>
          ) : (
            <div
              key={currentSlide.id}
              className="animate-ken-burns absolute inset-0 h-full w-full"
            >
              <img
                src={currentSlide.imageSrc}
                alt={currentSlide.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                }
                className={`h-full w-full object-cover transition-opacity duration-700 ${currentSlide.scaleClass}`}
                style={{ objectPosition: currentSlide.objectPosition }}
              />
            </div>
          )}

          {/* Soft cinematic vignettes */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#120718]/90 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#120718] via-[#120718]/80 to-transparent" />
        </div>
      ) : (
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-[#1d0b28] via-[#2e103b] to-[#120718] p-6 text-center">
          <div className="relative z-20 max-w-2xl rounded-3xl border border-amber-300/35 bg-[#1b0c24]/92 p-8 shadow-2xl sm:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/20">
              <Heart className="h-8 w-8 fill-rose-400 text-rose-300" aria-hidden="true" />
            </div>

            <div className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-amber-200">
              Story Adventure Complete · 30 of 30 Chapters
            </div>

            <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
              FROM A SINGLE ROSE TO A LIFETIME OF LOVE ❤️
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-rose-100/85 sm:text-base">
              Thank you for running every mile—from the first shy rose on city streets through rain,
              snow, memories, and second chances—all the way to forever.
            </p>

            <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-rose-200/80">
              Created by <span className="font-bold text-amber-200">ADWAITH.SI</span> · Partner:{' '}
              <span className="font-bold text-rose-200">ASWINLAL</span>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReplay}
                className="flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Replay Wedding</span>
              </button>
              <button
                type="button"
                onClick={onOpenLevelSelect}
                className="flex items-center gap-2 rounded-xl border border-amber-300/35 bg-amber-500/15 px-5 py-3.5 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                <Map className="h-4 w-4" aria-hidden="true" />
                <span>30-Level Story Map</span>
              </button>
              <button
                type="button"
                onClick={onCloseToMenu}
                className="rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.12]"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 p-4 sm:p-6">
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#160b21]/85 px-4 py-2 text-xs font-bold tracking-wider uppercase text-amber-200">
          <Sparkles className="h-4 w-4 text-rose-300" aria-hidden="true" />
          <span>{isFinale ? 'Happily Ever After' : currentSlide.chapter}</span>
        </div>

        {!isFinale && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoPlay((prev) => !prev)}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#160b21]/85 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2a173b]"
            >
              {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{autoPlay ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFinale(true)}
              className="rounded-xl border border-white/15 bg-[#160b21]/85 px-3.5 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-[#2a173b]"
            >
              Final Message
            </button>
          </div>
        )}
      </div>

      {/* Bottom Caption & Slide Controls */}
      {!isFinale && (
        <div className="relative z-20 border-t border-white/10 bg-[#120718]/95 px-4 py-4 sm:px-8 sm:py-5">
          <div className="mx-auto flex max-w-4xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
                {currentSlide.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-rose-100/85 sm:text-sm">
                {currentSlide.caption}
              </p>

              {/* Progress Bars */}
              <div className="mt-3 flex items-center gap-1.5">
                {WEDDING_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Jump to ${s.title}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIndex
                        ? 'w-8 bg-rose-400'
                        : idx < slideIndex
                        ? 'w-4 bg-amber-300/80'
                        : 'w-4 bg-white/20 hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={slideIndex === 0}
                aria-label="Previous slide"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition-colors hover:bg-white/[0.14] disabled:opacity-35"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="flex h-11 items-center gap-1.5 rounded-xl bg-rose-500 px-5 text-sm font-bold text-white transition-colors hover:bg-rose-400"
              >
                <span>
                  {slideIndex === WEDDING_SLIDES.length - 1 ? 'Finale' : 'Next'}
                </span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
