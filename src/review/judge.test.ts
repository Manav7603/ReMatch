import { describe, expect, it } from 'vitest'
import type { Evaluation, Game } from '../database/database'
import { judge, markFor, moveAccuracy } from './judge'
import { replayGame, type Replay } from './replay'

const positions = (pgn: string) =>
  (replayGame({ owner: 'a', opponent: 'b', color: 'white', rules: 'chess', timeControl: '60', pgn } as Game) as Replay).positions
const at = (value: number, ...line: string[]): Evaluation => ({ score: { type: 'pawns', value }, line })

describe('judge', () => {
  const game = positions('1. e4 e5 2. Qh5 Ke7 3. Qxe5#')

  it('marks each move by what it gave away', () => {
    const { moves } = judge(game, [
      at(0.3, 'e2e4'), at(0.3, 'c7c5'), at(0.3, 'g1f3'), at(-0.4, 'b8c6'),
      { score: { type: 'mate', moves: 1 }, line: ['h5e5'] }, { score: { type: 'mate', moves: 1 }, line: [] },
    ])
    expect(moves.map((m) => m?.mark)).toEqual([undefined, 'best', 'excellent', 'inaccuracy', 'blunder', 'best'])
    expect(moves[3]?.best).toBe('Nf3')
    expect(moves[2]?.loss).toBe(0)
  })

  it('counts a gain for the opponent as Black’s loss', () => {
    const { moves } = judge(game.slice(0, 3), [at(0, 'e2e4'), at(0, 'c7c5'), at(3, 'g1f3')])
    expect(moves[2]?.mark).toBe('blunder')
  })

  it('marks moves as soon as it can, but gives accuracy only at the end', () => {
    const { moves, accuracy } = judge(game, [at(0, 'e2e4'), at(0, 'e7e5')])
    expect(moves.map((m) => m?.mark)).toEqual([undefined, 'best', undefined, undefined, undefined, undefined])
    expect(accuracy).toEqual({})
  })

  it('gives perfect play 100, and lowers it for bad moves', () => {
    const all = game.map((_, i) => at(0, ['e2e4', 'e7e5', 'd1h5', 'e8e7', 'h5e5'][i] ?? ''))
    expect(judge(game, all).accuracy).toEqual({ white: 100, black: 100 })
    const { accuracy } = judge(game, [at(0, 'e2e4'), at(0, 'e7e5'), at(0, 'd1h5'), at(0, 'b8c6'), at(9, 'h5e5'), at(9)])
    expect(accuracy.white).toBe(100)
    expect(accuracy.black).toBeLessThan(60)
  })
})

it('sets the marks at 5, 10 and 15 points', () => {
  expect([0, 1.9, 2, 5, 10, 15, 80].map(markFor)).toEqual(['excellent', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder', 'blunder'])
  expect([0, 10, 100].map((l) => Math.round(moveAccuracy(l)))).toEqual([100, 65, 0])
})
