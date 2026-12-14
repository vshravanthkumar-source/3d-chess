import React from 'react';
import { ACADEMY_LESSONS, AcademyLesson } from '../engine/academyData';
import { BookOpen, Play } from './Icons';

interface AcademyPanelProps {
  onPracticeLesson: (lesson: AcademyLesson) => void;
}

export const AcademyPanel: React.FC<AcademyPanelProps> = ({
  onPracticeLesson,
}) => {
  return (
    <aside
      className="animate-panel-enter w-full lg:w-[420px] xl:w-[440px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#D4AF37]/25 bg-[#F5F0E2] dark:bg-[#101C38]/95 flex flex-col h-full overflow-y-auto custom-scroll p-5 lg:p-6 space-y-5"
    >
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[#8C6B20] dark:text-[#D4AF37]">
          Master Curriculum
        </div>
        <h2 className="font-display text-2xl font-bold text-[#080B14] dark:text-[#F5F0E2] mt-1">
          Chess Academy
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Study classical openings, tactical motifs, and endgame principles, then practice each position live on the 3D board.
        </p>
      </div>

      <div className="space-y-3">
        {ACADEMY_LESSONS.map((lesson) => (
          <div
            key={lesson.id}
            className="rounded-2xl border border-[#D4AF37]/25 bg-white/85 dark:bg-[#080B14]/75 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#087CCB] dark:text-[#D4AF37]">
                {lesson.category} · {lesson.level}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {lesson.duration}
              </span>
            </div>

            <div className="flex items-start gap-2">
              <BookOpen className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F0E2]">
                {lesson.title}
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {lesson.summary}
            </p>

            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 list-disc pl-4">
              {lesson.keyTakeaways.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onPracticeLesson(lesson)}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8C6B20] via-[#D4AF37] to-[#ebd174] py-2.5 px-3 text-xs font-bold text-[#080B14] hover:brightness-105 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Practice Position on 3D Board
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
};
