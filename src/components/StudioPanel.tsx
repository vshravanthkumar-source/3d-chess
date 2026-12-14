import React from 'react';
import {
  BoardMaterial,
  ChessSetStyle,
  LightingPreset,
  StudioSettings,
} from '../types/chess';

interface StudioPanelProps {
  settings: StudioSettings;
  onUpdate: (patch: Partial<StudioSettings>) => void;
}

const BOARD_MATERIALS: { id: BoardMaterial; swatchClass: string; badge: string }[] = [
  { id: 'Sapphire Blue', swatchClass: 'from-[#f5f0e2] to-[#087ccb]', badge: 'Signature' },
  { id: 'Royal Gold', swatchClass: 'from-[#f5d370] to-[#6a4419]', badge: 'Palace' },
  { id: 'Emerald Green', swatchClass: 'from-[#f4f1e6] to-[#135d42]', badge: 'Imperial' },
  { id: 'Obsidian Black', swatchClass: 'from-[#e8ebf2] to-[#121622]', badge: 'Midnight' },
  { id: 'Silver Platinum', swatchClass: 'from-[#dde2eb] to-[#293342]', badge: 'Alloy' },
  { id: 'Classic Wood', swatchClass: 'from-[#e6d3b3] to-[#4e3222]', badge: 'Walnut' },
  { id: 'Crystal Glass', swatchClass: 'from-[#dbeeff] to-[#087ccb]', badge: 'Glass' },
];

const CHESS_SETS: { id: ChessSetStyle; glyph: string; sub: string }[] = [
  { id: 'Royal King', glyph: '♔', sub: 'Ivory, Navy & 24k Gold' },
  { id: 'Classic Staunton', glyph: '♕', sub: 'Carved boxwood & ebony' },
  { id: 'Marble', glyph: '♖', sub: 'Carrara & charcoal stone' },
  { id: 'Crystal', glyph: '♗', sub: 'Quartz & sapphire crystal' },
  { id: 'Obsidian', glyph: '♚', sub: 'Alabaster & gloss obsidian' },
  { id: 'Metallic', glyph: '♘', sub: 'Chrome silver & gunmetal' },
];

const LIGHTING_PRESETS: LightingPreset[] = [
  'Royal Palace',
  'Studio',
  'Midnight',
  'Sunset',
];

export const StudioPanel: React.FC<StudioPanelProps> = ({
  settings,
  onUpdate,
}) => {
  return (
    <aside
      className="animate-panel-enter w-full lg:w-[400px] xl:w-[430px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-6"
    >
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
          Royal Customization Studio
        </div>
        <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
          Board & Piece Atelier
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Customize your 3D chessboard, sculpted pieces, and hall lighting with instant live preview.
        </p>
      </div>

      {/* 7 Board Themes */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2]">
            Board Themes (7)
          </h3>
          <span className="text-[11px] font-medium text-[#087CCB] dark:text-[#D4AF37]">
            Saved automatically
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
          {BOARD_MATERIALS.map((mat) => {
            const active = settings.boardMaterial === mat.id;
            return (
              <button
                key={mat.id}
                type="button"
                onClick={() => onUpdate({ boardMaterial: mat.id })}
                className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 royal-gold-glow'
                    : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 hover:border-[#D4AF37]/60'
                }`}
              >
                <span
                  className={`block h-9 w-9 shrink-0 rounded-lg bg-gradient-to-br ${mat.swatchClass} border border-white/20`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2] truncate">
                    {mat.id}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {mat.badge}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6 Piece Collections */}
      <div>
        <h3 className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2.5">
          Piece Collections (6)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {CHESS_SETS.map((set) => {
            const active = settings.chessSet === set.id;
            return (
              <button
                key={set.id}
                type="button"
                onClick={() => onUpdate({ chessSet: set.id })}
                className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 royal-gold-glow'
                    : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 hover:border-[#D4AF37]/60'
                }`}
              >
                <div className="text-xl leading-none mb-1.5 text-[#087CCB] dark:text-[#D4AF37]">
                  {set.glyph}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F0E2]">
                  {set.id}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {set.sub}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Environment Lighting */}
      <div>
        <h3 className="text-xs font-semibold text-slate-800 dark:text-[#F5F0E2] mb-2.5">
          Hall Lighting
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {LIGHTING_PRESETS.map((preset) => {
            const active = settings.lighting === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onUpdate({ lighting: preset })}
                className={`rounded-xl border py-2.5 px-3 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-slate-900 dark:text-[#D4AF37]'
                    : 'border-slate-300/70 dark:border-slate-700/80 bg-white/80 dark:bg-[#080B14]/70 text-slate-700 dark:text-slate-300'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>

      {/* Board Coordinates Toggle */}
      <div className="pt-3 border-t border-slate-300/60 dark:border-slate-700/70 space-y-3">
        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="font-medium text-slate-800 dark:text-[#F5F0E2]">
            Show Board Coordinates (A–H, 1–8)
          </span>
          <input
            type="checkbox"
            checked={settings.showCoordinates}
            onChange={(e) => onUpdate({ showCoordinates: e.target.checked })}
            className="w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
          />
        </label>
      </div>
    </aside>
  );
};
