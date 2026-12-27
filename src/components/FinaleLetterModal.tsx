import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FINALE_LETTER, FINALE_LETTER_TITLE } from '../data/finaleLetter';

interface FinaleLetterModalProps {
  reducedMotion: boolean;
  onClose: () => void;
}

// Lightweight floating blue & blush-pink watercolor petal decorations
const PETALS = [
  { left: '8%', delay: '0s', dur: '7.5s', size: 12, color: '#9fd0ff' },
  { left: '19%', delay: '1.2s', dur: '8.2s', size: 10, color: '#f3cad8' },
  { left: '31%', delay: '0.6s', dur: '7.0s', size: 13, color: '#b7daf9' },
  { left: '44%', delay: '2.1s', dur: '8.8s', size: 11, color: '#f6d2de' },
  { left: '58%', delay: '0.9s', dur: '7.9s', size: 12, color: '#a8d3fc' },
  { left: '72%', delay: '1.7s', dur: '8.4s', size: 10, color: '#f2c4d4' },
  { left: '83%', delay: '0.3s', dur: '7.4s', size: 13, color: '#c4e2ff' },
  { left: '91%', delay: '2.4s', dur: '8.0s', size: 11, color: '#f5ccd9' },
];

export function FinaleLetterModal({
  reducedMotion,
  onClose,
}: FinaleLetterModalProps) {
  const totalLines = FINALE_LETTER.paragraphs.length + 2; // salutation + paragraphs + sign-off
  const [visibleCount, setVisibleCount] = useState(reducedMotion ? totalLines : 1);

  useEffect(() => {
    if (reducedMotion || visibleCount >= totalLines) return;
    const timer = window.setTimeout(() => {
      setVisibleCount((c) => Math.min(totalLines, c + 1));
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, visibleCount, totalLines]);

  const allShown = visibleCount >= totalLines;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#0a142d]/68 px-4 py-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={FINALE_LETTER_TITLE}
    >
      {/* Drifting blue & blush-pink petals rising with the letter */}
      {!reducedMotion && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {PETALS.map((petal, idx) => (
            <span
              key={idx}
              className="finale-petal absolute rounded-[60%_40%_60%_40%]"
              style={{
                left: petal.left,
                bottom: '-24px',
                width: `${petal.size}px`,
                height: `${Math.round(petal.size * 0.72)}px`,
                backgroundColor: petal.color,
                opacity: 0.72,
                animationDelay: petal.delay,
                animationDuration: petal.dur,
              }}
            />
          ))}
        </div>
      )}

      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet relative flex max-h-[88vh] w-full max-w-xl flex-col rounded-2xl px-6 py-7 sm:px-10 sm:py-9 shadow-[0_28px_72px_rgba(6,14,34,0.62)] animate-fade-rise"
      >
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          aria-label="Close letter"
          className="pointer-events-auto absolute right-3 top-3 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#a99478]/35 text-[#42516b] transition-colors hover:bg-[#e5d8c0]/60 cursor-pointer"
        >
          <X className="pointer-events-none h-4 w-4" />
        </button>

        <p className="font-serif-story mb-1 pr-10 text-xs tracking-[0.14em] text-[#6d7c94]">
          {FINALE_LETTER_TITLE}
        </p>
        <div className="mb-5 h-px w-full bg-[#cbbba2]/50" />

        <div className="font-handwritten flex-1 space-y-4 overflow-y-auto pr-1 text-2xl leading-[1.35] text-[#26344d]">
          <p className="animate-fade-rise">{FINALE_LETTER.salutation}</p>

          {FINALE_LETTER.paragraphs.map((para, idx) => {
            if (visibleCount < idx + 2) return null;
            const isNote = idx === FINALE_LETTER.paragraphs.length - 1;
            return (
              <p
                key={idx}
                className={`animate-fade-rise ${
                  isNote ? 'text-[18px] text-[#667387]' : ''
                }`}
              >
                {para}
              </p>
            );
          })}

          {allShown && (
            <div className="pt-2 text-right animate-fade-rise">
              <p className="text-xl text-[#4a5a75]">{FINALE_LETTER.closing}</p>
              <p className="text-2xl text-[#2b3f63]">{FINALE_LETTER.signature}</p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#cbbba2]/45 pt-4">
          {!allShown ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setVisibleCount(totalLines)}
              className="rounded-full border border-[#8099b8]/55 bg-[#f7f0e2] px-4 py-2 font-ui text-xs font-medium text-[#2c4a75] transition-colors hover:bg-[#e8decb] cursor-pointer"
            >
              Show all
            </button>
          ) : (
            <span className="font-ui text-xs text-[#667387]">
              Saved in Little Letters
            </span>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="rounded-full bg-[#244170] px-6 py-2.5 font-ui text-xs sm:text-sm font-medium text-[#f2f8ff] shadow-[0_6px_18px_rgba(24,45,82,0.3)] transition-colors hover:bg-[#2f528b] cursor-pointer"
          >
            {allShown ? 'Keep under the stars' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
