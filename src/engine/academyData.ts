export interface AcademyLesson {
  id: string;
  category: 'Opening' | 'Tactics' | 'Strategy' | 'Endgame';
  title: string;
  level: string;
  duration: string;
  summary: string;
  keyTakeaways: string[];
  practiceFen: string;
}

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'lesson-center-control',
    category: 'Opening',
    title: 'Classical Center & Rapid Development',
    level: 'Beginner',
    duration: '4 min',
    summary:
      'Control e4, d4, e5, and d5 with pawns and minor pieces while castling early to secure your monarch.',
    keyTakeaways: [
      'Move central pawns (e4 or d4) before flank pawns.',
      'Develop knights toward f3/c3 before pushing the Queen out early.',
      'Castle within the first 8 moves to connect your rooks.',
    ],
    practiceFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3',
  },
  {
    id: 'lesson-tactical-forks',
    category: 'Tactics',
    title: 'Knight Forks & Royal Double Attacks',
    level: 'Intermediate',
    duration: '6 min',
    summary:
      'Spot undefended pieces on the same color square to unleash devastating knight forks against King and Rook.',
    keyTakeaways: [
      'Knights leap over defenders and always alternate square colors.',
      'Look for Queen + King or King + Rook alignments on c7, f7, c2, or f2.',
      'Combine checks with double attacks to remove counterplay.',
    ],
    practiceFen: 'r2qkb1r/ppp2ppp/2n1bn2/3pp1N1/4P3/2NP4/PPP2PPP/R1BQKB1R w KQkq - 2 6',
  },
  {
    id: 'lesson-pins-open-files',
    category: 'Strategy',
    title: 'Absolute Pins & Open File Domination',
    level: 'Advanced',
    duration: '7 min',
    summary:
      'Immobilize defenders against the opponent King and double rooks on open files to infiltrate the 7th rank.',
    keyTakeaways: [
      'Place bishops on long diagonals targeting f7/f2 or pinned knights.',
      'Double rooks on half-open and open files before breaking through.',
      'Attack pinned pieces with pawns or lower-value units.',
    ],
    practiceFen: 'r2qk2r/ppp2ppp/2n1pn2/3p4/1b1P4/2NBPN2/PP3PPP/R1BQK2R w KQkq - 2 7',
  },
  {
    id: 'lesson-lucena-opposition',
    category: 'Endgame',
    title: 'King Opposition & Passed Pawn Promotion',
    level: 'Master',
    duration: '8 min',
    summary:
      'Use direct King opposition to shoulder aside the defending King and escort your passed pawn to coronation.',
    keyTakeaways: [
      'Keep your King in front of your passed pawn whenever possible.',
      'Claim direct opposition (1 empty square between Kings) when the opponent must move.',
      'In rook endgames, cut off the enemy King along a file or rank.',
    ],
    practiceFen: '8/8/4k3/8/4P3/4K3/8/8 w - - 0 1',
  },
];
