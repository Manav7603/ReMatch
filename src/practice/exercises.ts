/** Turns the player's own mistakes into exercises, and decides when each comes back. */
import type { MySlip } from '../coach/mistakes'
import type { Exercise } from '../database/database'

const DAY = 86_400_000
/** Days until an exercise returns, after this many right answers in a row. */
const WAITS = [0, 1, 3, 7, 16, 35]
/** Right answers in a row that count as mastered. */
export const MASTERED = 4

export interface Card {
  slip: MySlip
  /** Empty if it has never been tried. */
  state?: Exercise
}

/** Mistakes worth practising: clear ones, in games that were not already lost. */
export const worthPractising = ({ mark, chance }: MySlip) => (mark === 'mistake' || mark === 'blunder') && chance >= 15

export const cardId = (url: string, ply: number) => `${url}#${ply}`

export function makeCards(slips: MySlip[], exercises: Exercise[]): Card[] {
  const states = new Map(exercises.map((state) => [cardId(state.url, state.ply), state]))
  return slips.filter(worthPractising).map((slip) => ({ slip, state: states.get(cardId(slip.game.url, slip.ply)) }))
}

/** What to practise now: first what is due again, then new mistakes, the costliest first. */
export function dueCards(cards: Card[], now: number): Card[] {
  const due = cards.filter(({ state }) => state && state.due <= now).sort((a, b) => a.state!.due - b.state!.due)
  const fresh = cards.filter(({ state }) => !state).sort((a, b) => b.slip.loss - a.slip.loss)
  return [...due, ...fresh]
}

/** The exercise after an answer. A wrong first try sends it back to the start. */
export function answered({ slip, state }: Card, right: boolean, now: number): Exercise {
  const box = right ? Math.min((state?.box ?? 0) + 1, WAITS.length - 1) : 0
  return {
    owner: slip.game.owner,
    url: slip.game.url,
    ply: slip.ply,
    box,
    // Wrong answers return tomorrow too, so today's session can end.
    due: now + Math.max(1, WAITS[box]!) * DAY,
    lastAt: now,
    right: (state?.right ?? 0) + (right ? 1 : 0),
    wrong: (state?.wrong ?? 0) + (right ? 0 : 1),
  }
}
