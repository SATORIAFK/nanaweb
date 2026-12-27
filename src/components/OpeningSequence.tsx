import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../assets/manifest';
import { INVITATION_LETTER, OPENING_COPY } from '../data/dialogue';
import { audioSystem } from '../systems/audio';

type OpeningStage = 'envelope' | 'letter' | 'doorway';

interface OpeningSequenceProps {
  muted: boolean;
  onToggleMute: () => void;
  onEnterMeadow: () => void;
}

export function OpeningSequence({
  muted,
  onToggleMute,
  onEnterMeadow,
}: OpeningSequenceProps) {
  const [stage, setStage] = useState<OpeningStage>('envelope');
  const [envelopeImgFailed, setEnvelopeImgFailed] = useState(false);
  const doorwayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (doorwayTimerRef.current !== null) {
        window.clearTimeout(doorwayTimerRef.current);
        doorwayTimerRef.current = null;
      }
    };
  }, []);

  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        top: `${15 + ((i * 53) % 78)}%`,
        size: 2 + (i % 4),
        delay: `${(i * 0.45) % 8}s`,
        duration: `${7 + (i % 6) * 1.4}s`,
        dx: `${((i % 5) - 2) * 14}px`,
        dy: `${-65 - (i % 4) * 28}px`,
        opacity: 0.25 + (i % 4) * 0.14,
      })),
    []
  );

  const handleOpenEnvelope = () => {
    // Always advance state first so audio availability can never block the button
    setStage('letter');
    audioSystem.unlock();
    audioSystem.playSfx('paper');
  };

  const handleStepThroughDoorway = () => {
    if (stage === 'doorway') return;
    setStage('doorway');
    audioSystem.unlock();
    audioSystem.playSfx('doorway');
    audioSystem.enterMeadow();
    doorwayTimerRef.current = window.setTimeout(() => {
      doorwayTimerRef.current = null;
      onEnterMeadow();
    }, 1750);
  };

  const handleMuteClick = () => {
    onToggleMute();
    audioSystem.unlock();
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center overflow-hidden transition-opacity duration-700 ${
        stage === 'doorway' ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      style={{
        background:
          stage === 'doorway'
            ? 'radial-gradient(ellipse at center, rgba(210, 233, 255, 0.35) 0%, rgba(12, 24, 48, 0.55) 60%, rgba(8, 16, 34, 0.78) 100%)'
            : 'radial-gradient(ellipse at 50% 35%, #1d3560 0%, #10203e 52%, #081124 100%)',
      }}
    >
      {/* Subtle drifting glowing particles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {particles.map((p) => (
          <span
            key={p.id}
            className="pointer-events-none absolute rounded-full bg-[#dcecff]"
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              boxShadow: '0 0 10px 2px rgba(186, 218, 252, 0.65)',
              animation: `floatParticle ${p.duration} ease-in-out ${p.delay} infinite`,
              ['--p-dx' as string]: p.dx,
              ['--p-dy' as string]: p.dy,
              ['--p-opacity' as string]: p.opacity,
            }}
          />
        ))}
      </div>

      {/* Persistent top-right mute toggle (stays clickable even during doorway fade) */}
      <button
        type="button"
        onClick={handleMuteClick}
        className="fantasy-button pointer-events-auto fixed right-4 top-4 z-50 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#dcecff] cursor-pointer"
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        title={muted ? 'Unmute' : 'Mute'}
      >
        {muted ? (
          <VolumeX className="pointer-events-none h-4 w-4" />
        ) : (
          <Volume2 className="pointer-events-none h-4 w-4" />
        )}
      </button>

      {/* Stage 1: Floating Blue Envelope */}
      {stage === 'envelope' && (
        <div className="relative z-10 flex max-w-xl flex-col items-center px-6 text-center animate-fade-rise">
          <p className="font-serif-story mb-8 text-2xl sm:text-3xl italic tracking-wide text-[#e8f2fc] [text-wrap:balance]">
            {OPENING_COPY.kicker}
          </p>

          <button
            type="button"
            onClick={handleOpenEnvelope}
            className="group pointer-events-auto relative flex flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#dcecff] cursor-pointer"
            aria-label="Open the blue envelope"
          >
            {/* Soft powder-blue breathing aura */}
            <div
              className="animate-breathe-glow pointer-events-none absolute -inset-6 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(168, 208, 248, 0.34) 0%, rgba(168, 208, 248, 0) 72%)',
              }}
              aria-hidden="true"
            />

            <div className="animate-float-gentle pointer-events-none relative overflow-hidden rounded-2xl border border-[#cde2f8]/40 bg-[#0d1a33]/80 shadow-[0_24px_60px_rgba(4,10,24,0.62)] transition-transform duration-300 group-hover:scale-[1.03]">
              {!envelopeImgFailed ? (
                <img
                  src={ASSETS.envelopeSeal}
                  alt="A pale blue paper envelope sealed with a silver crescent moon"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => setEnvelopeImgFailed(true)}
                  className="pointer-events-none h-52 w-72 sm:h-60 sm:w-80 object-cover opacity-95"
                />
              ) : (
                <div className="pointer-events-none flex h-52 w-72 sm:h-60 sm:w-80 flex-col items-center justify-center bg-gradient-to-br from-[#c9e0f6] to-[#8db8e4] text-[#1e3357]">
                  <span className="font-serif-story text-lg italic">A sealed blue letter</span>
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl"
                style={{
                  boxShadow: 'inset 0 0 32px rgba(10, 22, 46, 0.45)',
                }}
                aria-hidden="true"
              />
            </div>

            <span className="font-ui pointer-events-none mt-7 text-sm tracking-[0.06em] text-[#bfd9f2]/92 transition-colors group-hover:text-white">
              <span className="hidden sm:inline">{OPENING_COPY.openEnvelopePrompt}</span>
              <span className="sm:hidden">{OPENING_COPY.openEnvelopePromptTouch}</span>
            </span>
          </button>
        </div>
      )}

      {/* Stage 2: Cream Parchment Invitation */}
      {stage === 'letter' && (
        <div className="relative z-10 flex w-full max-w-lg flex-col items-center px-5 animate-fade-rise">
          <div className="parchment-sheet pointer-events-auto relative w-full rounded-xl px-7 py-8 sm:px-10 sm:py-10">
            <p className="font-serif-story mb-1 text-xs tracking-[0.14em] text-[#6d7c94]">
              An anonymous invitation
            </p>
            <div className="mb-5 h-px w-full bg-[#cbbba2]/50" />

            <div className="font-handwritten space-y-4 text-2xl sm:text-[26px] leading-[1.35] text-[#26344d]">
              <p>{INVITATION_LETTER.salutation}</p>
              {INVITATION_LETTER.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={idx === INVITATION_LETTER.paragraphs.length - 1 ? 'text-[19px] text-[#667387]' : ''}
                >
                  {para}
                </p>
              ))}
              <div className="pt-2 text-right">
                <p className="text-xl text-[#4a5a75]">{INVITATION_LETTER.closing}</p>
                <p className="text-2xl text-[#2b3f63]">{INVITATION_LETTER.signature}</p>
              </div>
            </div>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={handleStepThroughDoorway}
                className="font-ui pointer-events-auto rounded-full border border-[#3d6396]/40 bg-[#233d68] px-7 py-3 text-sm font-medium text-[#f2f7ff] shadow-[0_10px_28px_rgba(24,44,82,0.28)] transition-all duration-200 hover:bg-[#2c4b7f] hover:shadow-[0_12px_32px_rgba(44,75,127,0.38)] active:scale-95 cursor-pointer"
              >
                {OPENING_COPY.enterMeadowButton}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 3: Glowing Doorway Transition into the Rose Meadow */}
      {stage === 'doorway' && (
        <div className="pointer-events-none relative z-20 flex flex-col items-center justify-center">
          <div
            className="animate-doorway-bloom flex h-80 w-52 items-center justify-center rounded-t-full border border-[#edf6ff]/80"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(255,255,255,0.96) 0%, rgba(214,234,255,0.86) 44%, rgba(140,186,235,0.36) 76%, transparent 100%)',
              boxShadow:
                '0 0 90px 28px rgba(190, 224, 255, 0.65), inset 0 0 40px rgba(255, 255, 255, 0.85)',
            }}
          />
          <p className="font-serif-story mt-8 text-xl italic text-[#f2f8ff] drop-shadow-md">
            {OPENING_COPY.doorwayWhisper}
          </p>
        </div>
      )}
    </div>
  );
}
