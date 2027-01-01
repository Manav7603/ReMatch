import { describe, expect, it } from 'vitest'
import type { Evaluation, Game } from '../database/database'
import type { Score } from '../engine/score'
import { findGame, material, phaseOf } from './findings'
import { replayGame, type Position, type Replay } from './replay'

const replay = (pgn: string) => replayGame({ owner: 'a', opponent: 'b', color: 'white', rules: 'chess', timeControl: '100', pgn } as Game) as Replay
const at = (value: number, line = ''): Evaluation => ({ score: { type: 'pawns', value }, line: line.split(' ').filter(Boolean) })
const mate = (moves: number, line = ''): Evaluation => ({ score: { type: 'mate', moves } satisfies Score, line: line.split(' ').filter(Boolean) })
/** The kind of slip in the last move of a game. */
const kind = (pgn: string, before: Evaluation, after: Evaluation) => {
  const game = replay(pgn)
  const evaluations = game.positions.map(() => at(0))
  evaluations.splice(-2, 2, before, after)
  return findGame(game, evaluations).slips.at(-1)?.kind
}

describe('findGame', () => {
  it('tells kinds of mistakes apart', () => {
    expect(kind('1. e4 e5 2. Qh5 Nc6 3. Qxe5+', at(0.5, 'f1c4'), at(-8, 'c6e5'))).toBe('left-piece')
    expect(kind('1. e4 e5 2. Qh5 Ke7 3. a3', mate(1, 'h5e5'), at(0, 'g8f6'))).toBe('missed-mate')
    expect(kind('1. f3 e5 2. g4', at(-0.5, 'e2e4'), mate(-1, 'd8h4'))).toBe('allowed-mate')
    expect(kind('1. e4 d5 2. exd5 Qxd5 3. Nc3 Qe5+ 4. Kd1'.replace('4. Kd1', '4. Be2 Qxe2+ 5. a3').replace(' 5. a3', ''), at(-1, 'c7c6'), at(8, 'g1e2'))).toBe('left-piece')
    expect(kind('1. e4 e5 2. Nf3 Qg5 3. a3', at(9, 'f3g5'), at(0, 'g5g6'))).toBe('missed-win')
    expect(kind('1. e4 e5 2. a3', at(0.3, 'g1f3'), at(-0.8, 'g8f6'))).toBe('opening')
    expect(kind('1. e4 d5 2. exd5', at(0.5, 'e4e5'), at(-1, 'g8f6'))).toBe('trade')
  })

  it('counts moves by phase, and those made in a hurry', () => {
    const game = replay('1. e4 {[%clk 0:00:50]} e5 {[%clk 0:01:30]} 2. Nf3 {[%clk 0:00:05]} Nc6 {[%clk 0:01:20]} 3. a3 {[%clk 0:00:01]}')
    const { tally, slips } = findGame(game, [at(0), at(0), at(0), at(0), at(0, 'f1b5'), at(-2, 'g8f6')])
    expect(tally.white.opening.moves).toBe(3)
    expect(tally.white.hurried.moves).toBe(1)
    expect(slips).toMatchObject([{ ply: 5, color: 'white', san: 'a3', best: 'Bb5', phase: 'opening', hurried: true, mark: 'blunder' }])
  })

  it('knows pieces and phases', () => {
    expect(material('4k3/8/8/8/8/8/PP6/R3K3 w - - 0 1')).toBe(7)
    expect(phaseOf({ fen: '4k3/8/8/8/8/8/PP6/R3K3 w - - 0 1' } as Position, 5)).toBe('endgame')
    expect(phaseOf(replay('1. e4').positions[0]!, 10)).toBe('opening')
    expect(phaseOf(replay('1. e4').positions[0]!, 11)).toBe('middlegame')
  })
})
