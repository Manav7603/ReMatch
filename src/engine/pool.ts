/** Several Stockfishes sharing out the positions of a game. */
import type { Evaluation } from '../database/database'
import { Engine } from './engine'

export interface Task {
  fen: string
  chess960: boolean
}

export interface PoolOptions {
  nodes: number
  signal: AbortSignal
  onResult: (index: number, evaluation: Evaluation) => void
}

/** Leaves some of the computer free, so the page and everything else stay smooth. */
export function workerCount(spare: number): number {
  return Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - spare))
}

export class Pool {
  private readonly engines: Engine[]
  private fail: (error: Error) => void = () => {}
  private broken = false

  constructor(size: number, makeEngine = (onFail: () => void) => new Engine(onFail)) {
    this.engines = Array.from({ length: size }, () =>
      makeEngine(() => {
        this.broken = true
        this.fail(new Error('Stockfish could not start'))
      }),
    )
  }

  /** Works through every task. Rejects if cancelled or if Stockfish fails. */
  async run(tasks: Task[], { nodes, signal, onResult }: PoolOptions): Promise<void> {
    signal.throwIfAborted()
    if (this.broken) throw new Error('Stockfish could not start')
    let next = 0
    let stops: (() => void)[] = []
    const stopped = new Promise<never>((_, reject) => {
      this.fail = reject
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
    const work = async (engine: Engine) => {
      for (;;) {
        const index = next++
        const task = tasks[index]
        if (!task || signal.aborted) return
        const evaluation = await new Promise<Evaluation>((resolve, reject) => {
          const stop = engine.analyse({
            ...task,
            lines: 1,
            limit: { nodes },
            onUpdate: ({ done, lines: [best] }) => {
              if (!done) return
              stops = stops.filter((other) => other !== stop)
              if (best) resolve({ score: best.score, line: best.moves.slice(0, 8) })
              else reject(new Error(`Stockfish had no answer for ${task.fen}`))
            },
          })
          stops.push(stop)
        })
        if (signal.aborted) return
        onResult(index, evaluation)
      }
    }
    try {
      await Promise.race([Promise.all(this.engines.map(work)), stopped])
    } finally {
      next = tasks.length
      stops.forEach((stop) => stop())
    }
  }

  dispose() {
    this.engines.forEach((engine) => engine.dispose())
  }
}
