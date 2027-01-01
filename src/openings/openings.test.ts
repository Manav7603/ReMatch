import { expect, it } from 'vitest'
import type { Game } from '../database/database'
import { nameOf, openingOf } from './names'
import { branchesAt, buildTree, pickReply, troubles } from './tree'

const game = (pgn: string): Game => ({ owner: 'a', opponent: 'b', color: 'white', rules: 'chess', timeControl: '60', pgn }) as Game

it.each([
  ['Alapin-Sicilian-Defense...6.cxd4-b6-7.Nc3-Bb7-8.Bd3', 'Sicilian Defense', 'Alapin Sicilian Defense'],
  ['Nimzowitsch-Larsen-Attack-Classical-Variation-2.Bb2-Nf6', 'Nimzowitsch Larsen Attack', 'Nimzowitsch Larsen Attack Classical Variation'],
  ['Caro-Kann-Defense-Main-Line-4...Nf6', 'Caro-Kann Defense', 'Caro-Kann Defense Main Line'],
  ['Modern-Defense-with-1-e4-2.d4-d6', 'Modern Defense', 'Modern Defense'],
  ['Queens-Gambit-Declined-Exchange-Positional-Line...6.e3', 'Queen’s Gambit Declined', 'Queen’s Gambit Declined Exchange Positional Line'],
  ['Bishops-Opening-Berlin-Spielmann-Attack', 'Bishop’s Opening', 'Bishop’s Opening Berlin Spielmann Attack'],
  ['Giuoco-Piano', 'Giuoco Piano', 'Giuoco Piano'],
])('names %s', (slug, family, full) => {
  expect(nameOf(slug)).toEqual({ family, full })
})

it('has no name for variants or games without one', () => {
  const pgn = '[ECOUrl "https://www.chess.com/openings/French-Defense"]\n\n1. e4 e6'
  expect(openingOf({ pgn, rules: 'chess' })?.family).toBe('French Defense')
  expect(openingOf({ pgn, rules: 'chess960' })).toBeUndefined()
  expect(openingOf({ pgn: '1. e4', rules: 'chess' })).toBeUndefined()
})

it('joins games into one tree, even when the moves come in another order', () => {
  const tree = buildTree([game('1. e4 e5 2. Nf3 Nc6'), game('1. e4 c5'), game('1. e4 e5'), game('1. Nf3 Nc6 2. e4 e5 3. Bb5')])
  const [e4, nf3] = branchesAt(tree, { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' } as never)
  expect([e4?.san, e4?.count, nf3?.san, nf3?.count]).toEqual(['e4', 3, 'Nf3', 1])
  const replies = branchesAt(tree, e4!.position)
  expect(replies.map(({ san, count }) => [san, count])).toEqual([['e5', 2], ['c5', 1]])
  expect(pickReply(replies, 0.5)?.san).toBe('e5')
  expect(pickReply(replies, 0.9)?.san).toBe('c5')
  expect(pickReply([])).toBeUndefined()
})

it('puts repeated opening mistakes first', () => {
  const slip = (key: string, san: string, loss: number, phase = 'opening') => ({ key, san, loss, phase, color: 'white' }) as never
  const found = troubles([slip('a', 'h4', 40), slip('b', 'f3', 6), slip('b', 'f3', 6), slip('c', 'g4', 50, 'endgame')], 'white')
  expect(found.map(({ slip, count }) => [slip.san, count])).toEqual([['f3', 2], ['h4', 1]])
})
