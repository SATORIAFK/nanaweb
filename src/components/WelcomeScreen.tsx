import { useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { SaveData } from '../systems/save';

interface WelcomeScreenProps {
  save: SaveData;
  onContinue: () => void;
  onStartOver: () => void;
}

export function WelcomeScreen({ save, onContinue, onStartOver }: WelcomeScreenProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const discoverySummary: string[] = [];
  if (save.discoveries.lanlanNamed) discoverySummary.push('Met Lanlan 蓝蓝');
  else if (save.discoveries.lanlanGreeted) discoverySummary.push('Met the little blue fox');
  if (save.discoveries.blueRoseDiscovered) discoverySummary.push('Found the blue rose');

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center px-5"
      style={{
        background:
          'radial-gradient(ellipse at 50% 35%, rgba(29, 53, 96, 0.92) 0%, rgba(16, 32, 62, 0.94) 55%, rgba(8, 17, 36, 0.97) 100%)',
      }}
    >
      <div className="fantasy-panel flex w-full max-w-md flex-col items-center rounded-2xl px-7 py-9 text-center animate-fade-rise">
        <p className="font-ui text-[11px] tracking-[0.16em] uppercase text-[#bfd9f2]/75">
          Welcome Back
        </p>
        <h1 className="font-serif-story mt-2 text-3xl sm:text-4xl font-medium tracking-wide text-[#f2f8ff]">
          Nana&apos;s Little Universe
        </h1>
        <p className="font-serif-story mt-2 text-lg italic text-[#d8e8fa]/85">
          {save.location === 'secret_garden'
            ? 'Secret Garden rests softly beneath the Blue Rose Tree.'
            : save.location === 'starlight_hill'
            ? 'Starlight Hill awaits softly beneath the evening sky.'
            : save.location === 'little_cottage'
            ? 'Little Cottage awaits warmly where you left off.'
            : 'Rose Meadow awaits quietly where you left off.'}
        </p>

        {discoverySummary.length > 0 && (
          <p className="font-ui mt-4 text-xs text-[#bfd9f2]/80">
            {discoverySummary.join(' · ')}
          </p>
        )}

        <div className="my-6 h-px w-24 bg-[#bfd9f2]/25" />

        {!confirmingReset ? (
          <div className="flex w-full flex-col gap-3">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onContinue}
              className="fantasy-button flex h-12 w-full items-center justify-center gap-2.5 rounded-full text-sm font-medium bg-[#30548c]/75 hover:bg-[#3a63a2]/85 cursor-pointer"
            >
              <Play className="pointer-events-none h-4 w-4" />
              <span className="pointer-events-none">Continue Adventure</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setConfirmingReset(true)}
              className="fantasy-button flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-normal text-[#d4e5f8]/85 cursor-pointer"
            >
              <RotateCcw className="pointer-events-none h-4 w-4" />
              <span className="pointer-events-none">Start Over</span>
            </button>
          </div>
        ) : (
          <div className="w-full space-y-4">
            <p className="font-serif-story text-lg leading-snug text-[#f2f8ff]">
              Erase your saved meadow progress and begin again from the envelope?
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setConfirmingReset(false)}
                className="fantasy-button flex h-11 flex-1 items-center justify-center rounded-full text-sm cursor-pointer"
              >
                Keep Save
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setConfirmingReset(false);
                  onStartOver();
                }}
                className="flex h-11 flex-1 items-center justify-center rounded-full border border-[#f2c4cf]/45 bg-[#6e3a4d]/75 text-sm font-medium text-[#fff2f5] transition-colors hover:bg-[#82455c]/85 cursor-pointer"
              >
                Erase &amp; Start Over
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
