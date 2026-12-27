import { Check, X } from 'lucide-react';
import {
  CottageDecorations,
  DECORATION_CATALOG,
  DecorationSlot,
} from '../data/cottage';

interface DecorationPickerProps {
  slot: DecorationSlot;
  current: CottageDecorations;
  onSelect: (slot: DecorationSlot, optionId: string) => void;
  onClose: () => void;
}

export function DecorationPicker({
  slot,
  current,
  onSelect,
  onClose,
}: DecorationPickerProps) {
  const meta = DECORATION_CATALOG[slot];
  const activeId = current[slot];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-30 flex items-end justify-center p-4 sm:p-6"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="fantasy-panel w-full max-w-lg rounded-2xl p-5 sm:p-6 animate-fade-rise"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif-story text-2xl font-medium text-[#f2f8ff]">
              {meta.title}
            </h3>
            <p className="font-ui text-xs text-[#bfd9f2]/80">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label="Close decoration picker"
            className="fantasy-button flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full cursor-pointer"
          >
            <X className="pointer-events-none h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {meta.options.map((opt) => {
            const selected = opt.id === activeId;
            return (
              <button
                key={opt.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onSelect(slot, opt.id)}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'border-[#d6e9ff]/75 bg-[#2e528a]/75'
                    : 'border-[#bfd9f2]/25 bg-[#122443]/60 hover:bg-[#1e3761]/75'
                }`}
              >
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/40"
                  style={{ backgroundColor: opt.swatch }}
                  aria-hidden="true"
                >
                  {selected && <Check className="h-3 w-3 text-[#182c4e]" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-ui text-xs font-medium text-[#f2f8ff] truncate">
                    {opt.label}
                  </span>
                  <span className="block font-ui mt-0.5 text-[11px] leading-snug text-[#bfd9f2]/75">
                    {opt.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
