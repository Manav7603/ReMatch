import { describe, expect, it } from 'vitest'
import type { Game } from '../database/database'
import { back, forward, play, positionAt, START, toEnd } from './path'
import { describeLine, isPromotion, legalMoves, replayGame, tryMove, type Position, type Replay } from './replay'

const game = (pgn: string, details: Partial<Game> = {}): Game => ({
  owner: 'ann', url: 'x', endedAt: 0, color: 'white', outcome: 'won', ending: 'resigned', rating: 1500, opponent: 'Bob',
  opponentRating: 1500, timeControl: '180+2', timeClass: 'blitz', rated: true, rules: 'chess', pgn, ...details,
})
const replay = (pgn: string, details?: Partial<Game>) => {
  const result = replayGame(game(pgn, details))
  if (typeof result === 'string') throw new Error(result)
  return result
}
const from = (fen: string): Position => ({ fen, turn: fen.includes(' w ') ? 'white' : 'black', check: false, clocks: {} })
const last = (r: Replay) => r.positions.at(-1)!

describe('replayGame', () => {
  it('reads moves, names and clocks', () => {
    const r = replay('[White "Ann"]\n[Black "Bob"]\n\n1. e4 {[%clk 0:02:58.7]} 1... e5 {[%clk 0:03:01]} 2. Nf3 {[%clk 0:02:50]} 1-0')
    expect(r.names).toEqual({ white: 'Ann', black: 'Bob' })
    expect(r.positions.map((p) => p.move && `${p.move.number} ${p.move.color} ${p.move.san}`)).toEqual([
      undefined, '1 white e4', '1 black e5', '2 white Nf3',
    ])
    expect(r.positions.map((p) => p.clocks)).toEqual([
      { white: 180, black: 180 }, { white: 178.7, black: 180 }, { white: 178.7, black: 181 }, { white: 170, black: 181 },
    ])
  })

  it('shows no clocks in daily games, which only note the time spent', () => {
    expect(last(replay('1. e4 {[%clk 0:00:26.7]}', { timeControl: '1/86400' })).clocks).toEqual({})
  })

  it('shows castling as the king’s move', () => {
    expect(last(replay('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O')).move).toMatchObject({ san: 'O-O', from: 'e1', to: 'g1' })
  })

  it('knows checkmate and check', () => {
    expect(last(replay('1. f3 e5 2. g4 Qh4# 0-1'))).toMatchObject({ ending: 'checkmate', check: true, turn: 'white' })
  })

  it('starts Chess960 games from their own position', () => {
    const fen = '1k5r/p7/8/8/8/8/P7/1K3R2 w Fh - 0 1'
    const r = replay(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. O-O 1-0`, { rules: 'chess960' })
    expect(r.chess960).toBe(true)
    expect(last(r).move).toMatchObject({ san: 'O-O', from: 'b1', to: 'g1' })
  })

  it('says why a game cannot be shown', () => {
    expect(replayGame(game('1. e4', { rules: 'bughouse' }))).toBe('variant')
    expect(replayGame(game('1. e4 e4'))).toBe('unreadable')
    expect(replayGame(game(''))).toBe('unreadable')
  })
})

describe('your own moves', () => {
  const start = replay('1. e4').positions[0]!

  it('allows only legal ones', () => {
    expect(tryMove(start, 'g1f3')?.move?.san).toBe('Nf3')
    expect(tryMove(start, 'e2e5')).toBeUndefined()
    expect(legalMoves(start, false).get('e2')).toEqual(expect.arrayContaining(['e3', 'e4']))
  })

  it('asks for a piece only when a pawn reaches the end', () => {
    const position = from('7k/P7/8/8/8/8/R7/K7 w - - 0 1')
    expect(isPromotion(position, 'a7', 'a8')).toBe(true)
    expect(isPromotion(from('7k/R7/8/8/8/8/8/K7 w - - 0 1'), 'a7', 'a8')).toBe(false)
    expect(tryMove(position, 'a7a8n')?.move?.san).toBe('a8=N')
  })

  it('writes Stockfish’s lines as chess moves', () => {
    const { fen } = replay('1. e4').positions[1]!
    expect(describeLine(fen, ['e7e5', 'g1f3', 'b8c6', 'f1c4'], 3)).toEqual({ text: '1… e5 2. Nf3 Nc6', from: 'e7', to: 'e5' })
    expect(describeLine(start.fen, ['e2e4', 'e7e5'], 9).text).toBe('1. e4 e5')
  })
})

describe('moving through a game', () => {
  const { positions } = replay('1. e4 e5 2. Nf3')
  const own = (path: Parameters<typeof play>[1], uci: string) => play(positions, path, tryMove(positionAt(positions, path), uci)!)

  it('stops at both ends', () => {
    expect(back(START)).toEqual({ ply: 0 })
    expect(forward(positions, { ply: 3 })).toEqual({ ply: 3 })
    expect(toEnd(positions, START)).toEqual({ ply: 3 })
  })

  it('stays in the game when you play the game’s move', () => {
    expect(own(START, 'e2e4')).toEqual({ ply: 1 })
  })

  it('keeps your own line apart and returns to the game', () => {
    let path = own({ ply: 1 }, 'c7c5')
    path = own(path, 'g1f3')
    expect(path.own?.positions.map((p) => p.move?.san)).toEqual(['c5', 'Nf3'])
    path = back(path)
    expect(positionAt(positions, path).move?.san).toBe('c5')
    expect(own(path, 'g1f3').own?.positions).toHaveLength(2)
    expect(own(path, 'b1c3').own?.positions.map((p) => p.move?.san)).toEqual(['c5', 'Nc3'])
    expect(back(path)).toEqual({ ply: 1 })
  })
})
