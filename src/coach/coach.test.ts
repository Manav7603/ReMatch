import { describe, expect, it } from 'vitest'
import type { Game, Review } from '../database/database'
import { byKind, study } from './mistakes'
import { certainty, groupGames, lossEndings, standOuts } from './record'

const game = (details: Partial<Game>, index = 0): Game => ({
  owner: 'a', url: `https://www.chess.com/game/live/${index}`, endedAt: new Date(2026, 0, 5, 9).getTime() + index * 7_200_000 * 12, color: 'white', outcome: 'won',
  ending: 'resigned', rating: 1500, opponent: 'b', opponentRating: 1500, timeControl: '180', timeClass: 'blitz', rated: true, rules: 'chess', pgn: '', ...details,
})
const find = (games: Game[], label: string) => groupGames(games).find((group) => group.label === label)

describe('groupGames', () => {
  it('compares the score with what the ratings predict', () => {
    const games = [game({}, 0), game({ outcome: 'drew' }, 1), game({ outcome: 'lost', opponentRating: 1900 }, 2), game({ outcome: 'none' }, 3)]
    const white = find(games, 'as White')!
    expect(white).toMatchObject({ games: 3, won: 1, drew: 1, lost: 1, score: 50 })
    expect(white.expected).toBeCloseTo((50 + 50 + 9.09) / 3, 1)
  })

  it('notices games played right after a loss', () => {
    const start = new Date(2026, 0, 5, 9).getTime()
    const games = [game({ outcome: 'lost', endedAt: start }), game({ endedAt: start + 60_000 }, 1), game({ endedAt: start + 9_000_000 }, 2)]
    expect(find(games, 'right after a loss')?.games).toBe(1)
    expect(find(games, 'right after a win')).toBeUndefined()
  })

  it('leaves daily games out of the time of day', () => {
    expect(groupGames([game({ timeClass: 'daily' })]).map((group) => group.topic)).toEqual(['color', 'pace'])
  })

  it('reports only what is unlikely to be luck', () => {
    const many = Array.from({ length: 60 }, (_, i) => game({ color: i % 2 ? 'white' : 'black', outcome: i % 2 ? 'won' : i % 4 ? 'won' : 'lost' }, i))
    expect(standOuts(groupGames(many)).map((group) => group.label)).toContain('as White')
    expect(standOuts(groupGames(many)).map((group) => group.label)).not.toContain('as Black')
    expect(standOuts(groupGames(many.slice(0, 19)))).toEqual([])
    expect(certainty({ score: 60, expected: 50, games: 25 } as never)).toBeCloseTo(1)
  })
})

it('counts how losses end', () => {
  const games = ['timeout', 'resigned', 'timeout'].map((ending, i) => game({ outcome: 'lost', ending }, i))
  expect(lossEndings([...games, game({ ending: 'checkmated' }, 9)])).toEqual([{ ending: 'timeout', count: 2 }, { ending: 'resigned', count: 1 }])
})

it('gathers the player’s slips and compares them with their opponents', () => {
  const none = { moves: 0, loss: 0 }
  const side = (moves: number, loss: number) => ({ opening: { moves, loss }, middlegame: none, endgame: none, hurried: none })
  const slip = (color: 'white' | 'black', kind: string, loss: number, mark = 'blunder') => ({ ply: 1, color, kind, loss, mark })
  const review = (index: number, slips: object[]) =>
    ({ url: game({}, index).url, engine: '', evaluations: [], findings: { accuracy: { white: 80, black: 90 }, slips, tally: { white: side(10, 40), black: side(10, 20) } } }) as unknown as Review
  const games = [game({}, 1), game({ color: 'black' }, 2), game({}, 3)]
  const result = study(games, [review(1, [slip('white', 'left-piece', 30), slip('black', 'tactic', 30)]), review(2, [slip('black', 'left-piece', 20), slip('black', 'opening', 6, 'inaccuracy')])])
  expect(result.games.map(({ accuracy }) => accuracy)).toEqual([80, 90])
  expect(result.parts[0]).toEqual({ bucket: 'opening', moves: 20, mine: 3, theirs: 3 })
  expect(byKind(result.slips)).toMatchObject([{ kind: 'left-piece', count: 2, cost: 50 }])
})
