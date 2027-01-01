/** Runs Stockfish in a background worker, one position at a time. */
import type { Score } from './score'
import { parseInfo, type Info } from './uci'

const STOCKFISH = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`
const MEMORY_MB = 32

export interface Line {
  score: Score
  moves: string[]
}

export interface Analysis {
  depth: number
  /** Best first. */
  lines: Line[]
  /** True once Stockfish has finished with the position. */
  done: boolean
}

export interface Search {
  fen: string
  chess960: boolean
  /** How many of the best moves to look for. */
  lines: number
  /**
   * When to stop. A number of nodes (positions looked at) gives the same answer
   * on every computer; a depth with a time limit suits watching it think.
   */
  limit: { nodes: number } | { depth: number; maxMs: number }
  onUpdate: (analysis: Analysis) => void
}

export class Engine {
  private readonly worker: Worker
  private state: 'starting' | 'idle' | 'searching' | 'stopping' = 'starting'
  private current?: Search
  private next?: Search
  private found: Analysis = { depth: 0, lines: [], done: false }
  /** The depth being worked on, shown only once all its lines are in. */
  private incoming: Info[] = []

  constructor(onFail: () => void, worker = new Worker(STOCKFISH)) {
    this.worker = worker
    worker.onmessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data === 'string') for (const line of event.data.split('\n')) this.receive(line.trim())
    }
    worker.onerror = onFail
    this.send('uci')
  }

  /** Starts on a new position, dropping whatever it was doing. Returns a way to stop. */
  analyse(search: Search): () => void {
    this.next = search
    if (this.state === 'searching') this.stop()
    else if (this.state === 'idle') this.startNext()
    return () => {
      if (this.next === search) this.next = undefined
      if (this.current === search && this.state === 'searching') this.stop()
    }
  }

  dispose() {
    this.next = undefined
    this.worker.terminate()
  }

  private send(command: string) {
    this.worker.postMessage(command)
  }

  private stop() {
    // Stockfish still answers "bestmove" for the old position, so wait for that.
    this.state = 'stopping'
    this.send('stop')
  }

  private startNext() {
    const search = this.next
    if (!search) return
    this.next = undefined
    this.current = search
    this.state = 'searching'
    this.found = { depth: 0, lines: [], done: false }
    this.incoming = []
    this.send(`setoption name UCI_Chess960 value ${search.chess960}`)
    this.send(`setoption name MultiPV value ${search.lines}`)
    this.send(`position fen ${search.fen}`)
    const { limit } = search
    this.send('nodes' in limit ? `go nodes ${limit.nodes}` : `go depth ${limit.depth} movetime ${limit.maxMs}`)
  }

  private receive(message: string) {
    if (message === 'uciok') {
      this.send(`setoption name Hash value ${MEMORY_MB}`)
      this.send('isready')
    } else if (message === 'readyok') {
      this.state = 'idle'
      this.startNext()
    } else if (message.startsWith('bestmove')) {
      const finished = this.state === 'searching' ? this.current : undefined
      if (finished) this.publish(finished, true)
      this.current = undefined
      this.state = 'idle'
      this.startNext()
    } else if (this.state === 'searching' && this.current) {
      const info = parseInfo(message, this.current.fen.split(' ')[1] === 'b' ? 'black' : 'white')
      if (!info) return
      // Positions with few legal moves have fewer lines, so a new depth also ends the last one.
      if (info.rank === 1 && this.incoming.length > 0) this.publish(this.current, false)
      this.incoming.push(info)
      if (info.rank === this.current.lines) this.publish(this.current, false)
    }
  }

  private publish(search: Search, done: boolean) {
    const best = this.incoming[0]
    // When time runs out part-way through a depth, keep the last complete one.
    const complete = this.incoming.length >= this.found.lines.length
    if (best && complete) {
      this.found = { depth: best.depth, lines: this.incoming.map(({ score, moves }) => ({ score, moves })), done }
    } else {
      this.found = { ...this.found, done }
    }
    this.incoming = []
    search.onUpdate(this.found)
  }
}
