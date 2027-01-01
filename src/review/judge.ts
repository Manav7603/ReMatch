/** Marks every move from best to blunder, and scores how accurately each side played. */
import type { Evaluation } from '../database/database'
import { winChance } from '../engine/score'
import { tryMove, type Color, type Position } from './replay'

export const MARKS = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'] as const
export type Mark = (typeof MARKS)[number]

/** The smallest drop in winning chances, out of 100, that earns each mark. */
const DROPS: [Mark, number][] = [
  ['blunder', 15],
  ['mistake', 10],
  ['inaccuracy', 5],
  ['good', 2],
  ['excellent', 0],
]

export interface Judgement {
  mark: Mark
  /** How much of their winning chances the player gave away, out of 100. */
  loss: number
  /** Stockfish's choice instead, such as "Nf3". */
  best?: string
}

export interface Judged {
  /** One per position. Empty for the first, which no move led to, and for any not evaluated yet. */
  moves: (Judgement | undefined)[]
  /** Out of 100. Empty until every position is evaluated, or if that side never moved. */
  accuracy: Partial<Record<Color, number>>
}

export function markFor(loss: number): Mark {
  return DROPS.find(([, drop]) => loss >= drop)?.[0] ?? 'excellent'
}

export function judge(positions: Position[], evaluations: (Evaluation | undefined)[]): Judged {
  const moves = positions.map((position, ply): Judgement | undefined => {
    const before = positions[ply - 1]
    const then = evaluations[ply - 1]
    const now = evaluations[ply]
    if (!before || !then || !now || !position.move) return undefined
    const best = then.line[0] ? tryMove(before, then.line[0]) : undefined
    // Any checkmate is as good as Stockfish's own.
    if (best?.fen === position.fen || position.ending === 'checkmate') return { mark: 'best', loss: 0, best: best?.move?.san }
    const drop = (winChance(then.score) - winChance(now.score)) * (position.move.color === 'white' ? 1 : -1)
    const loss = Math.max(0, drop)
    return { mark: markFor(loss), loss, best: best?.move?.san }
  })
  const done = positions.length > 1 && positions.every((_, ply) => evaluations[ply])
  return { moves, accuracy: done ? accuracies(positions, evaluations as Evaluation[], moves) : {} }
}

/**
 * The method Lichess uses. Each move scores 100 or less by its drop in winning
 * chances. A side's accuracy is the middle of two averages: one that counts
 * tense parts of the game more, and one that is pulled down by bad moves.
 */
function accuracies(positions: Position[], evaluations: Evaluation[], moves: Judged['moves']): Judged['accuracy'] {
  const chances = evaluations.map(({ score }) => winChance(score))
  const size = Math.min(8, Math.max(2, Math.floor((chances.length - 1) / 10)))
  const result: Judged['accuracy'] = {}
  for (const color of ['white', 'black'] as const) {
    const scored = moves.flatMap((move, ply) => {
      if (!move || positions[ply]?.move?.color !== color) return []
      const start = Math.max(0, ply + 1 - size)
      const weight = Math.min(12, Math.max(0.5, deviation(chances.slice(start, start + size))))
      return [{ accuracy: moveAccuracy(move.loss), weight }]
    })
    if (scored.length === 0) continue
    const weighted = sum(scored.map((s) => s.accuracy * s.weight)) / sum(scored.map((s) => s.weight))
    const harmonic = scored.length / sum(scored.map((s) => 1 / Math.max(1, s.accuracy)))
    result[color] = (weighted + harmonic) / 2
  }
  return result
}

export function moveAccuracy(loss: number): number {
  if (loss <= 0) return 100
  // The 1 allows for Stockfish itself being slightly unsure.
  return Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1))
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

function deviation(values: number[]): number {
  const mean = sum(values) / values.length
  return Math.sqrt(sum(values.map((value) => (value - mean) ** 2)) / values.length)
}
