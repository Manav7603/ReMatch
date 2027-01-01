import { expect, it } from 'vitest'
import type { ApiGame } from './chesscom'
import { toGame } from './toGame'

const api = (white: string, black: string): ApiGame => ({
  url: 'https://www.chess.com/game/live/1',
  pgn: '1. e4 e5',
  end_time: 1_790_000_000,
  time_control: '180+2',
  time_class: 'blitz',
  rated: true,
  rules: 'chess',
  white: { username: 'Alice', rating: 1500, result: white },
  black: { username: 'Bob', rating: 1600, result: black },
})

it('sees a win from the winner’s side, with how the loser lost', () => {
  expect(toGame(api('win', 'resigned'), 'alice')).toMatchObject({
    color: 'white', outcome: 'won', ending: 'resigned', rating: 1500, opponent: 'Bob', opponentRating: 1600, endedAt: 1_790_000_000_000,
  })
})

it('sees the same game as a loss from the other side', () => {
  expect(toGame(api('win', 'resigned'), 'bob')).toMatchObject({
    color: 'black', outcome: 'lost', ending: 'resigned', rating: 1600, opponent: 'Alice',
  })
})

it.each(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])('counts %s as a draw', (result) => {
  expect(toGame(api(result, result), 'alice')).toMatchObject({ outcome: 'drew', ending: result })
})

it('does not count an aborted game as a loss', () => {
  expect(toGame(api('aborted', 'aborted'), 'alice')).toMatchObject({ outcome: 'none', ending: 'aborted' })
})

it('accepts a game without moves', () => {
  const { pgn: _, ...game } = api('win', 'timeout')
  expect(toGame(game, 'alice').pgn).toBe('')
})
