import { useEffect, useState } from 'react';
import { Lock, MapPin, X } from 'lucide-react';
import { ASSETS } from '../assets/manifest';
import { getLanlanCottageHint } from '../data/cottage';
import { getLanlanSecretGardenHint } from '../data/secretGarden';
import { getLanlanStarlightHint, WishStarId } from '../data/starlight';
import { LocationId } from '../systems/save';

interface StorybookMapModalProps {
  currentLocation: LocationId;
  unlockedLocations: LocationId[];
  lanlanNamed: boolean;
  blueRoseDiscovered: boolean;
  cottageLettersRead: Array<'cottage_letter_tea' | 'cottage_letter_shelf'>;
  wishStarsFound: WishStarId[];
  showCottageUnlockAnim: boolean;
  showStarlightUnlockAnim: boolean;
  showGardenUnlockAnim: boolean;
  onUnlockAnimComplete: () => void;
  onStarlightUnlockAnimComplete: () => void;
  onGardenUnlockAnimComplete: () => void;
  onSelectLocation: (loc: LocationId) => void;
  onClose: () => void;
}

export function StorybookMapModal({
  currentLocation,
  unlockedLocations,
  lanlanNamed,
  blueRoseDiscovered,
  cottageLettersRead,
  wishStarsFound,
  showCottageUnlockAnim,
  showStarlightUnlockAnim,
  showGardenUnlockAnim,
  onUnlockAnimComplete,
  onStarlightUnlockAnimComplete,
  onGardenUnlockAnimComplete,
  onSelectLocation,
  onClose,
}: StorybookMapModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [bloomingCottage, setBloomingCottage] = useState(showCottageUnlockAnim);
  const [bloomingStarlight, setBloomingStarlight] = useState(showStarlightUnlockAnim);
  const [bloomingSecretGarden, setBloomingSecretGarden] = useState(showGardenUnlockAnim);

  const cottageUnlocked = unlockedLocations.includes('little_cottage');
  const starlightUnlocked = unlockedLocations.includes('starlight_hill');
  const secretGardenUnlocked = unlockedLocations.includes('secret_garden');

  useEffect(() => {
    if (!showCottageUnlockAnim) return;
    setBloomingCottage(true);
    setHintText('The winding path to Little Cottage just brightened!');
    const timer = window.setTimeout(() => {
      setBloomingCottage(false);
      onUnlockAnimComplete();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [showCottageUnlockAnim, onUnlockAnimComplete]);

  useEffect(() => {
    if (!showStarlightUnlockAnim) return;
    setBloomingStarlight(true);
    setHintText('The evening trail to Starlight Hill is shimmering open!');
    const timer = window.setTimeout(() => {
      setBloomingStarlight(false);
      onStarlightUnlockAnimComplete();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [showStarlightUnlockAnim, onStarlightUnlockAnimComplete]);

  useEffect(() => {
    if (!showGardenUnlockAnim) return;
    setBloomingSecretGarden(true);
    setHintText('The hidden path behind the rose tree just awakened to the Secret Garden!');
    const timer = window.setTimeout(() => {
      setBloomingSecretGarden(false);
      onGardenUnlockAnimComplete();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [showGardenUnlockAnim, onGardenUnlockAnimComplete]);

  const handleCottageClick = () => {
    if (cottageUnlocked) {
      if (currentLocation === 'little_cottage') onClose();
      else onSelectLocation('little_cottage');
      return;
    }
    setHintText(getLanlanCottageHint(lanlanNamed, blueRoseDiscovered));
  };

  const handleStarlightClick = () => {
    if (starlightUnlocked) {
      if (currentLocation === 'starlight_hill') onClose();
      else onSelectLocation('starlight_hill');
      return;
    }
    setHintText(getLanlanStarlightHint(cottageLettersRead));
  };

  const handleSecretGardenClick = () => {
    if (secretGardenUnlocked) {
      if (currentLocation === 'secret_garden') onClose();
      else onSelectLocation('secret_garden');
      return;
    }
    setHintText(getLanlanSecretGardenHint(wishStarsFound));
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#081224]/65 px-3 py-4 backdrop-blur-sm sm:px-6"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet relative flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-4 sm:p-6 animate-fade-rise"
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <div>
            <p className="font-ui text-[11px] tracking-[0.14em] uppercase text-[#6a7992]">
              Storybook Map
            </p>
            <h2 className="font-serif-story text-2xl sm:text-3xl font-medium text-[#22324d]">
              Nana&apos;s Little Universe
            </h2>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label="Close map"
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#9e8d74]/40 text-[#3c4d69] transition-colors hover:bg-[#e7dbc5]/70 cursor-pointer"
          >
            <X className="pointer-events-none h-4 w-4" />
          </button>
        </div>

        {/* Illustrated parchment map canvas */}
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#bcae96]/55 bg-[#efe5d0]">
          {!imgFailed ? (
            <img
              src={ASSETS.storybookMap}
              alt="Illustrated parchment map showing Rose Meadow, Little Cottage, Starlight Hill, and Secret Garden"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImgFailed(true)}
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : (
            <div className="pointer-events-none flex h-full w-full items-center justify-center bg-gradient-to-br from-[#f6eedc] to-[#e4d9c4] text-[#5c6d87] font-serif-story italic">
              Watercolor Storybook Map
            </div>
          )}

          {/* Subtle mist fade over the still-locked Secret Garden corner */}
          {!secretGardenUnlocked && (
            <div
              className="pointer-events-none absolute bottom-0 right-0 h-[48%] w-[44%] bg-gradient-to-tl from-[#dfd8ca]/65 via-[#dfd8ca]/25 to-transparent"
              aria-hidden="true"
            />
          )}

          {/* 1. Rose Meadow (bottom-left) */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (currentLocation === 'rose_meadow') onClose();
              else onSelectLocation('rose_meadow');
            }}
            style={{ left: '22%', top: '78%' }}
            className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3d6ea3]"
          >
            <span className="flex items-center gap-1.5 rounded-full border border-[#3a689c]/50 bg-[#f9f5eb]/94 px-3.5 py-1.5 font-serif-story text-sm sm:text-base font-medium text-[#1e3254] shadow-[0_6px_18px_rgba(32,54,88,0.22)] transition-transform group-hover:scale-105 whitespace-nowrap">
              {currentLocation === 'rose_meadow' && (
                <MapPin className="h-3.5 w-3.5 text-[#3a6fa9]" />
              )}
              Rose Meadow
            </span>
          </button>

          {/* 2. Little Cottage (upper-left) */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleCottageClick}
            style={{ left: '35%', top: '34%' }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3d6ea3] ${
              cottageUnlocked ? '' : 'opacity-78'
            }`}
          >
            {bloomingCottage && (
              <span
                className="pointer-events-none absolute -inset-6 rounded-full animate-ping"
                style={{
                  background:
                    'radial-gradient(circle, rgba(164, 210, 252, 0.55) 0%, rgba(255, 240, 200, 0.28) 55%, transparent 72%)',
                }}
                aria-hidden="true"
              />
            )}
            <span
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-serif-story text-sm sm:text-base font-medium shadow-[0_6px_18px_rgba(32,54,88,0.2)] transition-all group-hover:scale-105 whitespace-nowrap ${
                cottageUnlocked
                  ? 'border-[#3a689c]/55 bg-[#fcf7ec]/96 text-[#1e3254]'
                  : 'border-[#8e8578]/50 bg-[#ece4d5]/92 text-[#5b6472]'
              }`}
            >
              {currentLocation === 'little_cottage' && (
                <MapPin className="h-3.5 w-3.5 text-[#3a6fa9]" />
              )}
              {!cottageUnlocked && <Lock className="h-3.5 w-3.5 text-[#6b7585]" />}
              Little Cottage
            </span>
          </button>

          {/* 3. Starlight Hill (upper-right) */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleStarlightClick}
            style={{ left: '79%', top: '29%' }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3d6ea3] ${
              starlightUnlocked ? '' : 'opacity-72'
            }`}
          >
            {bloomingStarlight && (
              <span
                className="pointer-events-none absolute -inset-6 rounded-full animate-ping"
                style={{
                  background:
                    'radial-gradient(circle, rgba(212, 202, 252, 0.62) 0%, rgba(168, 212, 255, 0.32) 55%, transparent 72%)',
                }}
                aria-hidden="true"
              />
            )}
            <span
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-serif-story text-sm sm:text-base font-medium shadow-[0_6px_18px_rgba(32,54,88,0.2)] transition-all group-hover:scale-105 whitespace-nowrap ${
                starlightUnlocked
                  ? 'border-[#4a5fa3]/55 bg-[#fcf7ec]/96 text-[#1e3254]'
                  : 'border-[#8e8578]/50 bg-[#ece4d5]/92 text-[#5b6472]'
              }`}
            >
              {currentLocation === 'starlight_hill' && (
                <MapPin className="h-3.5 w-3.5 text-[#3a6fa9]" />
              )}
              {!starlightUnlocked && <Lock className="h-3.5 w-3.5 text-[#6b7585]" />}
              Starlight Hill
            </span>
          </button>

          {/* 4. Secret Garden (bottom-right) */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleSecretGardenClick}
            style={{ left: '71%', top: '74%' }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3d6ea3] ${
              secretGardenUnlocked ? '' : 'opacity-65'
            }`}
          >
            {bloomingSecretGarden && (
              <span
                className="pointer-events-none absolute -inset-6 rounded-full animate-ping"
                style={{
                  background:
                    'radial-gradient(circle, rgba(164, 210, 255, 0.65) 0%, rgba(242, 200, 224, 0.34) 55%, transparent 72%)',
                }}
                aria-hidden="true"
              />
            )}
            <span
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-serif-story text-sm sm:text-base font-medium shadow-[0_6px_18px_rgba(32,54,88,0.2)] transition-all group-hover:scale-105 whitespace-nowrap ${
                secretGardenUnlocked
                  ? 'border-[#3a689c]/55 bg-[#fcf7ec]/96 text-[#1e3254]'
                  : 'border-[#8e8578]/45 bg-[#eae2d3]/88 text-[#576170]'
              }`}
            >
              {currentLocation === 'secret_garden' && (
                <MapPin className="h-3.5 w-3.5 text-[#3a6fa9]" />
              )}
              {!secretGardenUnlocked && <Lock className="h-3 w-3 text-[#6b7585]" />}
              Secret Garden
            </span>
          </button>
        </div>

        {/* Gentle Lanlan hint / location guidance line */}
        <div className="mt-3 flex min-h-[28px] items-center justify-between gap-4">
          <p className="font-serif-story text-base sm:text-lg italic text-[#384b68]">
            {hintText ??
              (secretGardenUnlocked
                ? 'All four places are open — tap any spot on the map to visit.'
                : starlightUnlocked
                ? 'Collect all three wish stars on Starlight Hill to wake the Secret Garden.'
                : cottageUnlocked
                ? 'Read both notes in Little Cottage to brighten the path to Starlight Hill.'
                : 'Little Cottage is still shy — ask Lanlan what might open the path.')}
          </p>
        </div>
      </div>
    </div>
  );
}
