import { beforeEach, describe, expect, it } from 'vitest'
import { Engine, type Analysis, type Search } from './engine'
import { scoreText, winChance } from './score'
import { parseInfo } from './uci'

const WHITE = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const BLACK = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
const info = (depth: number, rank: number, cp: number, moves: string) =>
  `info depth ${depth} seldepth 9 multipv ${rank} score cp ${cp} nodes 1 nps 1 hashfull 1 time 1 pv ${moves}`

describe('parseInfo', () => {
  it('turns Black’s scores around to White’s side', () => {
    expect(parseInfo(info(5, 2, 30, 'e7e5 g1f3'), 'black')).toEqual({
      depth: 5, rank: 2, score: { type: 'pawns', value: -0.3 }, moves: ['e7e5', 'g1f3'],
    })
    expect(parseInfo('info depth 3 multipv 1 score mate -2 pv a1a2', 'black')?.score).toEqual({ type: 'mate', moves: 2 })
  })
  it.each([
    'info string NNUE evaluation',
    'info depth 9 currmove e2e4 currmovenumber 1',
    'info depth 9 multipv 1 score cp 20 lowerbound nodes 1 pv e2e4',
    'readyok',
  ])('ignores %j', (message) => expect(parseInfo(message, 'white')).toBeUndefined())
})

describe('scores', () => {
  it('writes them the way chess players do', () => {
    const pawns = [0.4, -1.25, 0, -0.04].map((value) => scoreText({ type: 'pawns', value }))
    expect(pawns).toEqual(['+0.4', '-1.3', '0.0', '0.0'])
    expect([3, -3].map((moves) => scoreText({ type: 'mate', moves }))).toEqual(['M3', '-M3'])
  })
  it('turns them into winning chances', () => {
    expect(winChance({ type: 'pawns', value: 0 })).toBe(50)
    expect(winChance({ type: 'pawns', value: 1 })).toBeCloseTo(59.1, 1)
    expect(winChance({ type: 'mate', moves: -4 })).toBe(0)
  })
})

describe('Engine', () => {
  let sent: string[]
  let engine: Engine
  let worker: { postMessage: (m: string) => void; onmessage?: (e: { data: string }) => void; terminate: () => void }
  const say = (...lines: string[]) => lines.forEach((data) => worker.onmessage?.({ data }))
  const search = (fen: string, updates: Analysis[] = []): Search => ({
    fen, chess960: false, lines: 2, limit: { depth: 10, maxMs: 1000 }, onUpdate: (a) => updates.push(a),
  })
  const positions = () => sent.filter((m) => m.startsWith('position'))

  beforeEach(() => {
    sent = []
    worker = { postMessage: (m) => sent.push(m), terminate: () => {} }
    engine = new Engine(() => {}, worker as unknown as Worker)
  })
  const ready = () => say('uciok', 'readyok')

  it('waits until Stockfish is ready', () => {
    engine.analyse(search(WHITE))
    expect(positions()).toEqual([])
    ready()
    expect(positions()).toEqual([`position fen ${WHITE}`])
  })

  it('shows a depth only when all its lines are in', () => {
    const updates: Analysis[] = []
    ready()
    engine.analyse(search(WHITE, updates))
    say(info(1, 1, 20, 'e2e4'))
    expect(updates).toEqual([])
    say(info(1, 2, 10, 'd2d4'))
    expect(updates.at(-1)).toMatchObject({ depth: 1, done: false, lines: [{ moves: ['e2e4'] }, { moves: ['d2d4'] }] })
    say(info(2, 1, 30, 'c2c4'), 'bestmove c2c4')
    expect(updates.at(-1)).toMatchObject({ depth: 1, done: true, lines: [{ moves: ['e2e4'] }, { moves: ['d2d4'] }] })
  })

  it('still reports positions with a single legal move', () => {
    const updates: Analysis[] = []
    ready()
    engine.analyse(search(WHITE, updates))
    say(info(1, 1, 20, 'e2e4'), info(2, 1, 25, 'e2e4'), 'bestmove e2e4')
    expect(updates.at(-1)).toMatchObject({ depth: 2, done: true, lines: [{ moves: ['e2e4'] }] })
  })

  it('never mixes up two positions, and skips ones you passed quickly', () => {
    const first: Analysis[] = [], skipped: Analysis[] = [], last: Analysis[] = []
    ready()
    engine.analyse(search(WHITE, first))
    engine.analyse(search('skipped w', skipped))
    engine.analyse(search(BLACK, last))
    say(info(1, 1, 99, 'a2a3'), info(1, 2, 98, 'a2a4'), 'bestmove a2a3')
    expect(positions()).toEqual([`position fen ${WHITE}`, `position fen ${BLACK}`])
    say(info(1, 1, 40, 'e7e5'), info(1, 2, 10, 'c7c5'))
    expect([first, skipped]).toEqual([[], []])
    expect(last.at(-1)?.lines[0]?.score).toEqual({ type: 'pawns', value: -0.4 })
  })

  it('goes quiet when stopped', () => {
    const updates: Analysis[] = []
    ready()
    const stop = engine.analyse(search(WHITE, updates))
    stop()
    expect(sent.at(-1)).toBe('stop')
    say(info(1, 1, 20, 'e2e4'), info(1, 2, 10, 'd2d4'), 'bestmove e2e4')
    expect(updates).toEqual([])
  })
})
