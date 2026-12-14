import React from 'react';
import { PieceColor, PieceType } from '../types/chess';

interface PromotionModalProps {
  color: PieceColor;
  onSelect: (piece: Exclude<PieceType, 'p' | 'k'>) => void;
  onCancel: () => void;
}

const OPTIONS: {
  type: Exclude<PieceType, 'p' | 'k'>;
  label: string;
  whiteGlyph: string;
  blackGlyph: string;
}[] = [
  { type: 'q', label: 'Queen', whiteGlyph: '♕', blackGlyph: '♛' },
  { type: 'r', label: 'Rook', whiteGlyph: '♖', blackGlyph: '♜' },
  { type: 'b', label: 'Bishop', whiteGlyph: '♗', blackGlyph: '♝' },
  { type: 'n', label: 'Knight', whiteGlyph: '♘', blackGlyph: '♞' },
];

export const PromotionModal: React.FC<PromotionModalProps> = ({
  color,
  onSelect,
  onCancel,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose promotion piece"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#17222f] p-5 shadow-2xl">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Pawn Promotion
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Select the piece to promote your pawn into.
        </p>

        <div className="mt-4 grid grid-cols-4 gap-2.5">
          {OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSelect(opt.type)}
              className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1f2d3d] py-3.5 px-2 hover:border-amber-500 dark:hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-500/10 transition-colors cursor-pointer"
            >
              <span className="text-3xl leading-none">
                {color === 'w' ? opt.whiteGlyph : opt.blackGlyph}
              </span>
              <span className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {opt.label}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-4 w-full rounded-xl border border-slate-200 dark:border-slate-700 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
