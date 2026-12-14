import React from 'react';
import {
  AnimSpeed,
  AppLanguage,
  GraphicsQuality,
  StudioSettings,
} from '../types/chess';
import { Maximize2, Minimize2 } from './Icons';

interface SettingsPanelProps {
  settings: StudioSettings;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onUpdate: (patch: Partial<StudioSettings>) => void;
  onOpenStudio: () => void;
}

const LANGUAGES: { id: AppLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'hi', label: 'हिन्दी' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  isFullscreen,
  onToggleFullscreen,
  onUpdate,
  onOpenStudio,
}) => {
  return (
    <aside
      className="animate-panel-enter w-full lg:w-[400px] xl:w-[430px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-6"
    >
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
          Platform Controls
        </div>
        <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
          Settings
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Every control takes effect immediately and saves to your local and cloud preferences.
        </p>
      </div>

      {/* Audio & Music */}
      <div className="space-y-3.5 rounded-2xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
          Audio & Music
        </h3>

        <div className="space-y-2">
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Piece & UI Sound Effects
            </span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdate({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
            />
          </label>
          <input
            type="range"
            min={0}
            max={100}
            disabled={!settings.soundEnabled}
            value={Math.round(settings.sfxVolume * 100)}
            onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) / 100 })}
            className="w-full accent-[#D4AF37] cursor-pointer disabled:opacity-40"
          />
        </div>

        <div className="space-y-2 pt-1">
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Royal Ambient Music
            </span>
            <input
              type="checkbox"
              checked={settings.musicEnabled}
              onChange={(e) => onUpdate({ musicEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
            />
          </label>
          <input
            type="range"
            min={0}
            max={100}
            disabled={!settings.musicEnabled}
            value={Math.round(settings.musicVolume * 100)}
            onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) / 100 })}
            className="w-full accent-[#D4AF37] cursor-pointer disabled:opacity-40"
          />
        </div>
      </div>

      {/* Graphics, Speed & Engine Timing */}
      <div className="space-y-4 rounded-2xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
          Graphics & Engine Performance
        </h3>

        <div>
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            3D Graphics Quality
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onUpdate({ graphicsQuality: q })}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize cursor-pointer transition-all ${
                  settings.graphicsQuality === q
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-slate-900 dark:text-[#D4AF37]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Piece Animation Speed
            </span>
            <span className="text-[#087CCB] dark:text-[#D4AF37] font-semibold">
              {settings.animSpeed === 1
                ? 'Slow'
                : settings.animSpeed === 2
                  ? 'Normal'
                  : 'Fast'}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={3}
            value={settings.animSpeed}
            onChange={(e) =>
              onUpdate({ animSpeed: Number(e.target.value) as AnimSpeed })
            }
            className="w-full accent-[#D4AF37] cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Stockfish AI Thinking Time
            </span>
            <span className="font-mono-tabular text-[#087CCB] dark:text-[#D4AF37] font-semibold">
              {(settings.aiThinkTimeMs / 1000).toFixed(1)}s
            </span>
          </div>
          <input
            type="range"
            min={300}
            max={2500}
            step={100}
            value={settings.aiThinkTimeMs}
            onChange={(e) =>
              onUpdate({ aiThinkTimeMs: Number(e.target.value) })
            }
            className="w-full accent-[#D4AF37] cursor-pointer"
          />
        </div>
      </div>

      {/* Appearance, Fullscreen & Language */}
      <div className="space-y-3.5 rounded-2xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
          Display & Language
        </h3>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Interface Theme
          </span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#101C38] p-0.5">
            <button
              type="button"
              onClick={() => onUpdate({ darkMode: true })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                settings.darkMode
                  ? 'bg-[#D4AF37] text-[#080B14]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Royal Dark
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ darkMode: false })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                !settings.darkMode
                  ? 'bg-white text-[#080B14] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Royal Ivory
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Language
          </span>
          <select
            value={settings.language}
            onChange={(e) => onUpdate({ language: e.target.value as AppLanguage })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101C38] px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 py-2.5 px-3 text-xs font-semibold text-slate-900 dark:text-[#D4AF37] hover:bg-[#D4AF37]/25 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Fullscreen
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] hover:border-[#D4AF37] cursor-pointer"
          >
            Board & Pieces →
          </button>
        </div>
      </div>

      {/* Accessibility */}
      <div className="space-y-3 rounded-2xl border border-[#D4AF37]/25 bg-white/80 dark:bg-[#080B14]/70 p-4">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
          Accessibility
        </h3>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Reduced Motion
          </span>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => onUpdate({ reducedMotion: e.target.checked })}
            className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            High Contrast UI
          </span>
          <input
            type="checkbox"
            checked={settings.highContrast}
            onChange={(e) => onUpdate({ highContrast: e.target.checked })}
            className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Larger Interface Text
          </span>
          <input
            type="checkbox"
            checked={settings.largeText}
            onChange={(e) => onUpdate({ largeText: e.target.checked })}
            className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
          />
        </label>
      </div>
    </aside>
  );
};
