import { useEffect, useMemo, useRef } from 'react'
import type { Evaluation } from '../database/database'
import { Pool } from '../engine/pool'
import { winChance } from '../engine/score'
import type { Position } from '../review/replay'
import { endEvaluation, NODES } from '../review/reviewGame'

/** Judges moves you try in practice and lessons, the same way as in a full review. */
export function useReferee(chess960: boolean) {
  const pool = useRef<Pool>(undefined)
  useEffect(
    () => () => {
      pool.current?.dispose()
      pool.current = undefined
    },
    [],
  )

  return useMemo(() => {
    const known = new Map<string, Promise<Evaluation>>()
    let queue: Promise<unknown> = Promise.resolve()

    const ask = (position: Position) => {
      const answer = queue.then(async () => {
        pool.current ??= new Pool(1)
        let found: Evaluation | undefined
        await pool.current.run([{ fen: position.fen, chess960 }], {
          nodes: NODES,
          signal: new AbortController().signal,
          onResult: (_, evaluation) => (found = evaluation),
        })
        return found!
      })
      queue = answer.catch(() => {})
      return answer
    }
    const evaluate = (position: Position): Promise<Evaluation> => {
      const ended = endEvaluation(position)
      if (ended) return Promise.resolve(ended)
      let answer = known.get(position.fen)
      if (!answer) known.set(position.fen, (answer = ask(position)))
      return answer
    }
    /** Winning chances a move gives away, out of 100. */
    const loss = async (before: Position, after: Position): Promise<number> => {
      if (after.ending === 'checkmate') return 0
      const [then, now] = await Promise.all([evaluate(before), evaluate(after)])
      return Math.max(0, (winChance(then.score) - winChance(now.score)) * (before.turn === 'white' ? 1 : -1))
    }
    return { evaluate, loss }
  }, [chess960])
}
