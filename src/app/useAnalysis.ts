import { useEffect, useReducer, useRef, useState } from 'react'
import { Engine, type Analysis } from '../engine/engine'
import type { Position } from '../review/replay'

const LINES = 3
const DEPTH = 20
const MAX_MS = 10_000

/** Stockfish's view of a position, getting deeper while you look at it. */
export function useAnalysis(position: Position, chess960: boolean, on: boolean) {
  const engine = useRef<Engine>(undefined)
  /** Everything worked out so far, so going back to a move is instant. */
  const [known] = useState(() => new Map<string, Analysis>())
  const [failed, setFailed] = useState(false)
  const [, refresh] = useReducer((count: number) => count + 1, 0)
  const { fen, ending } = position

  useEffect(
    () => () => {
      engine.current?.dispose()
      engine.current = undefined
    },
    [],
  )

  useEffect(() => {
    if (!on || failed || ending || known.get(fen)?.done) return
    engine.current ??= new Engine(() => setFailed(true))
    return engine.current.analyse({
      fen,
      chess960,
      lines: LINES,
      limit: { depth: DEPTH, maxMs: MAX_MS },
      onUpdate: (analysis) => {
        const before = known.get(fen)
        // A second look starts shallow again: keep the deeper answer until it is beaten.
        if (!before || analysis.depth >= before.depth) known.set(fen, analysis)
        else if (analysis.done) known.set(fen, { ...before, done: true })
        refresh()
      },
    })
  }, [fen, ending, chess960, on, failed, known])

  return { analysis: known.get(fen), failed }
}
