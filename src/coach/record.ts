/** Results across all games: where the player does better or worse than their rating says. */
import type { Game } from '../database/database'
import { openingOf } from '../openings/names'

export interface Group {
  topic: 'color' | 'pace' | 'time' | 'weekday' | 'mood' | 'opening'
  /** "as White", "in the evening", "right after a loss": fits after "You score 45%". */
  label: string
  /** Set for openings, so the coach can link to the lesson. */
  opening?: { family: string; color: Game['color'] }
  games: number
  won: number
  drew: number
  lost: number
  /** Points per game, out of 100. */
  score: number
  /** What the ratings of both players predict, out of 100. */
  expected: number
}

const HOUR = 3_600_000
/** Fewer games than this say nothing. */
export const ENOUGH = 20

/** The share of points a player should take from this opponent, from 0 to 1. */
export const expectedScore = ({ rating, opponentRating }: Game) => 1 / (1 + 10 ** ((opponentRating - rating) / 400))

export function groupGames(games: Game[]): Group[] {
  const played = games.filter((game) => game.outcome !== 'none').sort((a, b) => a.endedAt - b.endedAt)
  const groups = new Map<string, Group>()
  const add = (game: Game, topic: Group['topic'], label: string, opening?: Group['opening']) => {
    const key = `${topic}/${label}`
    let group = groups.get(key)
    if (!group) groups.set(key, (group = { topic, label, opening, games: 0, won: 0, drew: 0, lost: 0, score: 0, expected: 0 }))
    group.games++
    group[game.outcome as 'won' | 'drew' | 'lost']++
    group.expected += expectedScore(game)
  }

  played.forEach((game, index) => {
    const white = game.color === 'white'
    add(game, 'color', white ? 'as White' : 'as Black')
    add(game, 'pace', game.timeClass === 'daily' ? 'in daily games' : `in ${game.timeClass}`)
    const family = openingOf(game)?.family
    if (family) add(game, 'opening', `in the ${family} as ${white ? 'White' : 'Black'}`, { family, color: game.color })
    // Daily games are played over days, so the hour they end says nothing.
    if (game.timeClass === 'daily') return
    const date = new Date(game.endedAt)
    add(game, 'time', ['at night', 'in the morning', 'in the afternoon', 'in the evening'][Math.floor(date.getHours() / 6)]!)
    add(game, 'weekday', `on ${date.toLocaleDateString('en', { weekday: 'long' })}s`)
    const last = played[index - 1]
    if (last && last.timeClass !== 'daily' && game.endedAt - last.endedAt < HOUR) {
      if (last.outcome === 'lost') add(game, 'mood', 'right after a loss')
      if (last.outcome === 'won') add(game, 'mood', 'right after a win')
    }
  })
  return [...groups.values()].map((group) => ({
    ...group,
    score: ((group.won + group.drew / 2) / group.games) * 100,
    expected: (group.expected / group.games) * 100,
  }))
}

/**
 * How sure we can be that a group is not just luck, as a number of standard
 * errors. We look at dozens of groups, so the coach asks for 2.5, not the usual 2.
 */
export function certainty({ score, expected, games }: Group): number {
  return (score - expected) / (50 / Math.sqrt(games))
}

export function standOuts(groups: Group[]): Group[] {
  return groups
    .filter((group) => group.games >= ENOUGH && Math.abs(certainty(group)) >= 2.5)
    .sort((a, b) => Math.abs(certainty(b)) - Math.abs(certainty(a)))
}

/** How the player's losses end, most common first. */
export function lossEndings(games: Game[]): { ending: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const { outcome, ending } of games) if (outcome === 'lost') counts.set(ending, (counts.get(ending) ?? 0) + 1)
  return [...counts].map(([ending, count]) => ({ ending, count })).sort((a, b) => b.count - a.count)
}
