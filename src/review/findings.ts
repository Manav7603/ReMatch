/** What one reviewed game teaches: where each side slipped, how, and when. */
import type { Evaluation } from '../database/database'
import { winChance } from '../engine/score'
import { judge, type Mark } from './judge'
import { followLine, type Color, type Position, type Replay } from './replay'

export const KINDS = ['missed-mate', 'allowed-mate', 'left-piece', 'missed-win', 'tactic', 'trade', 'opening', 'middlegame', 'endgame'] as const
export type Kind = (typeof KINDS)[number]
export type Phase = 'opening' | 'middlegame' | 'endgame'
/** "hurried" counts moves made with little time left, in any phase. */
export type Bucket = Phase | 'hurried'

/** An inaccuracy, mistake or blunder. */
export interface Slip {
  /** The position the move led to. */
  ply: number
  color: Color
  mark: Mark
  loss: number
  /** The mover's winning chances before the move, out of 100. */
  chance: number
  kind: Kind
  phase: Phase
  hurried: boolean
  san: string
  best: string
  /** The same for every game that reaches the position before the move. */
  key: string
}

export interface Findings {
  accuracy: Partial<Record<Color, number>>
  slips: Slip[]
  /** Moves made, and winning chances given away, in each part of the game. */
  tally: Record<Color, Record<Bucket, { moves: number; loss: number }>>
}

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

/** White's pieces minus Black's, in pawns. */
export function material(fen: string): number {
  let total = 0
  for (const letter of fen.split(' ')[0]!) {
    const value = VALUES[letter.toLowerCase()] ?? 0
    total += letter === letter.toLowerCase() ? -value : value
  }
  return total
}

/** A position without its move counters, so the same position always matches. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export function phaseOf({ fen }: Position, moveNumber: number): Phase {
  const pieces = fen.split(' ')[0]!.replace(/[^nbrq]/gi, '').length
  if (pieces <= 6) return 'endgame'
  return moveNumber <= 10 ? 'opening' : 'middlegame'
}

export function findGame({ positions }: Replay, evaluations: Evaluation[]): Findings {
  const { moves, accuracy } = judge(positions, evaluations)
  const start = positions[0]!.clocks.white
  const side = () => ({
    opening: { moves: 0, loss: 0 },
    middlegame: { moves: 0, loss: 0 },
    endgame: { moves: 0, loss: 0 },
    hurried: { moves: 0, loss: 0 },
  })
  const tally = { white: side(), black: side() }
  const slips: Slip[] = []

  moves.forEach((judged, ply) => {
    const before = positions[ply - 1]
    const move = positions[ply]?.move
    if (!judged || !before || !move) return
    const { color, san } = move
    const phase = phaseOf(before, move.number)
    const clock = before.clocks[color]
    const hurried = start !== undefined && clock !== undefined && clock < start / 10
    for (const bucket of hurried ? [phase, 'hurried' as const] : [phase]) {
      tally[color][bucket].moves++
      tally[color][bucket].loss += judged.loss
    }
    if (judged.loss < 5 || !judged.best) return
    const white = winChance(evaluations[ply - 1]!.score)
    slips.push({
      ply, color, mark: judged.mark, loss: judged.loss, san, best: judged.best, phase, hurried,
      chance: color === 'white' ? white : 100 - white,
      kind: kindOf(positions, evaluations, ply, color, phase),
      key: positionKey(before.fen),
    })
  })
  return { accuracy, slips, tally }
}

/** Why a move was wrong, read from the lines Stockfish found before and after it. */
function kindOf(positions: Position[], evaluations: Evaluation[], ply: number, color: Color, phase: Phase): Kind {
  const before = positions[ply - 1]!
  const after = positions[ply]!
  const [then, now] = [evaluations[ply - 1]!, evaluations[ply]!]
  const sign = color === 'white' ? 1 : -1
  const mates = ({ score }: Evaluation) => (score.type === 'mate' ? Math.sign(score.moves) * sign : 0)
  if (mates(then) > 0 && mates(now) <= 0) return 'missed-mate'
  if (mates(now) < 0 && mates(then) >= 0) return 'allowed-mate'

  // Pieces won or lost once the exchanges are over, compared with before the move.
  const owned = material(before.fen) * sign
  const settled = (from: Position, line: string[], count: number) => {
    const reached = followLine(from, line.slice(0, count))
    return { change: material((reached.at(-1) ?? from).fen) * sign - owned, first: reached[0]?.move }
  }
  const punished = settled(after, now.line, 4)
  if (punished.change <= -2) return punished.first?.san.includes('x') ? 'left-piece' : 'tactic'
  if (settled(before, then.line, 6).change >= 2) return 'missed-win'
  // Nothing was won or lost at once, so it was a matter of position.
  return after.move!.san.includes('x') ? 'trade' : phase
}
