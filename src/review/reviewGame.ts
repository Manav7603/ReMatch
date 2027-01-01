/** Gets Stockfish's evaluation of every position in a game, from the database if it is there. */
import { getReview, saveReview, type Evaluation } from '../database/database'
import type { Pool } from '../engine/pool'
import { findGame } from './findings'
import type { Position, Replay } from './replay'

/** Around a third of a second per position. */
export const NODES = 80_000
/** Change this when the effort or the findings change, so that old reviews are made again. */
export const ENGINE = 'stockfish-19-lite/80k/findings-2'

interface Options {
  signal: AbortSignal
  /** Called as each position is finished, not always in order. */
  onProgress?: (evaluations: (Evaluation | undefined)[]) => void
}

/** The rules already settle a finished position, so there is nothing to ask Stockfish. */
export function endEvaluation({ ending, turn }: Position): Evaluation | undefined {
  if (!ending) return undefined
  return { score: ending === 'checkmate' ? { type: 'mate', moves: turn === 'white' ? -1 : 1 } : { type: 'pawns', value: 0 }, line: [] }
}

export async function savedReview(url: string, replay: Replay): Promise<Evaluation[] | undefined> {
  const saved = await getReview(url)
  return saved?.engine === ENGINE && saved.evaluations.length === replay.positions.length ? saved.evaluations : undefined
}

export async function reviewGame(url: string, replay: Replay, pool: Pool, { signal, onProgress }: Options): Promise<Evaluation[]> {
  const { positions, chess960 } = replay
  const evaluations: (Evaluation | undefined)[] = positions.map(endEvaluation)
  const open = positions.flatMap((position, ply) => (position.ending ? [] : [ply]))
  await pool.run(
    open.map((ply) => ({ fen: positions[ply]!.fen, chess960 })),
    {
      nodes: NODES,
      signal,
      onResult: (index, evaluation) => {
        evaluations[open[index]!] = evaluation
        onProgress?.([...evaluations])
      },
    },
  )
  const complete = evaluations as Evaluation[]
  await saveReview({ url, engine: ENGINE, evaluations: complete, findings: findGame(replay, complete) })
  return complete
}
