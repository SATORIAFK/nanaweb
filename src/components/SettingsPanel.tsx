import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { GameSettings } from '../systems/save';

interface SettingsPanelProps {
  settings: GameSettings;
  onChange: (next: Partial<GameSettings>) => void;
  onBack: () => void;
}

export function SettingsPanel({ settings, onChange, onBack }: SettingsPanelProps) {
  const musicPercent = Math.round(settings.musicVolume * 100);
  const sfxPercent = Math.round(settings.sfxVolume * 100);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fantasy-panel w-full max-w-sm rounded-2xl px-6 py-7 text-left animate-fade-rise"
    >
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onBack}
          className="fantasy-button flex h-11 min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs cursor-pointer"
          aria-label="Back to pause menu"
        >
          <ArrowLeft className="pointer-events-none h-3.5 w-3.5" />
          <span className="pointer-events-none">Back</span>
        </button>
        <h2 className="font-serif-story text-2xl font-medium tracking-wide text-[#f2f8ff]">
          Settings
        </h2>
        <div className="w-[62px]" aria-hidden="true" />
      </div>

      <div className="space-y-5">
        {/* Music Volume */}
        <label className="block">
          <div className="mb-2 flex items-center justify-between text-xs text-[#dcecff]">
            <span className="font-ui font-medium">Music Volume</span>
            <span className="font-ui tabular-nums text-[#bfd9f2]/85">{musicPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={musicPercent}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) =>
              onChange({ musicVolume: Number(e.target.value) / 100 })
            }
            className="storybook-slider w-full cursor-pointer"
            aria-label="Music volume"
          />
        </label>

        {/* Effects Volume */}
        <label className="block">
          <div className="mb-2 flex items-center justify-between text-xs text-[#dcecff]">
            <span className="font-ui font-medium">Effects Volume</span>
            <span className="font-ui tabular-nums text-[#bfd9f2]/85">{sfxPercent}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={sfxPercent}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) =>
              onChange({ sfxVolume: Number(e.target.value) / 100 })
            }
            className="storybook-slider w-full cursor-pointer"
            aria-label="Effects volume"
          />
        </label>

        <div className="h-px w-full bg-[#bfd9f2]/20" />

        {/* Mute toggle */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-[#eef5ff]">
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-[#bfd9f2]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#bfd9f2]" />
            )}
            <span className="font-ui">Mute Audio</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.muted}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChange({ muted: !settings.muted })}
            className={`relative h-7 w-12 rounded-full border transition-colors cursor-pointer ${
              settings.muted
                ? 'border-[#d8ecff]/70 bg-[#4b79b5]'
                : 'border-[#bfd9f2]/35 bg-[#192f56]'
            }`}
          >
            <span
              className={`pointer-events-none absolute top-0.5 h-5.5 w-5.5 rounded-full bg-[#f2f8ff] shadow transition-transform ${
                settings.muted ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Reduced Motion toggle */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-ui text-sm text-[#eef5ff]">Reduced Motion</p>
            <p className="font-ui text-[11px] text-[#bfd9f2]/70">
              Softens petals, sway, and camera zoom
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reducedMotion}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChange({ reducedMotion: !settings.reducedMotion })}
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors cursor-pointer ${
              settings.reducedMotion
                ? 'border-[#d8ecff]/70 bg-[#4b79b5]'
                : 'border-[#bfd9f2]/35 bg-[#192f56]'
            }`}
          >
            <span
              className={`pointer-events-none absolute top-0.5 h-5.5 w-5.5 rounded-full bg-[#f2f8ff] shadow transition-transform ${
                settings.reducedMotion ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
