/** Reads the text that Stockfish sends back (the "UCI" protocol). */
import type { Score } from './score'

export interface Info {
  depth: number
  /** 1 for the best line, 2 for the second best... */
  rank: number
  score: Score
  /** Moves such as "e2e4" and "e7e8q". */
  moves: string[]
}

/** Undefined for messages that carry no usable line, such as progress reports. */
export function parseInfo(message: string, turn: 'white' | 'black'): Info | undefined {
  // "lowerbound" and "upperbound" scores are guesses that Stockfish is about to correct.
  if (!message.startsWith('info ') || /\b(lower|upper)bound\b/.test(message)) return undefined
  const depth = /\bdepth (\d+)/.exec(message)?.[1]
  const score = /\bscore (cp|mate) (-?\d+)/.exec(message)
  const moves = /\bpv (.+)$/.exec(message)?.[1]
  if (!depth || !score || !moves) return undefined

  // Stockfish scores for the side to move. We always want White's side.
  const value = Number(score[2]) * (turn === 'white' ? 1 : -1)
  return {
    depth: Number(depth),
    rank: Number(/\bmultipv (\d+)/.exec(message)?.[1] ?? 1),
    score: score[1] === 'mate' ? { type: 'mate', moves: value } : { type: 'pawns', value: value / 100 },
    moves: moves.trim().split(/\s+/),
  }
}
