// The difficulty's names, for the Lobby on both sides. What each does is in ai/tuning.ts.

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  easy: 'Easy: computer Teams earn 30% less from mines and passive gold, and attack later',
  normal: 'Normal: computer Teams earn what you do',
  hard: 'Hard: computer Teams earn 35% more from mines and passive gold, and attack sooner',
}
