/** Points, levels and streaks. */
import type { Day } from '../database/database'

/** Points that make a day count for the streak: five right first time. */
export const GOAL = 50
export const POINTS = { first: 10, later: 4, lesson: 20 }

const TITLES: [number, string][] = [
  [30, 'King'],
  [20, 'Queen'],
  [14, 'Rook'],
  [9, 'Bishop'],
  [5, 'Knight'],
  [1, 'Pawn'],
]

/** The day in the player's own time zone, such as "2026-12-30". */
export function dayOf(time: number | Date): string {
  const date = new Date(time)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Counted from noon, so that a clock change never skips or repeats a day. */
function dayBefore(day: string): string {
  const date = new Date(`${day}T12:00`)
  date.setDate(date.getDate() - 1)
  return dayOf(date)
}

/** Days in a row that reached the goal. Today only adds to it, and never breaks it. */
export function streak(days: Day[], today: string): number {
  const reached = new Set(days.filter(({ points }) => points >= GOAL).map(({ day }) => day))
  let day = reached.has(today) ? today : dayBefore(today)
  let count = 0
  while (reached.has(day)) {
    count++
    day = dayBefore(day)
  }
  return count
}

/** Points needed in total to reach a level: 0, 100, 300, 600, 1,000... */
const pointsFor = (level: number) => 50 * level * (level - 1)

export function levelOf(points: number) {
  let level = 1
  while (points >= pointsFor(level + 1)) level++
  const title = TITLES.find(([from]) => level >= from)![1]
  return { level, title, into: points - pointsFor(level), size: pointsFor(level + 1) - pointsFor(level) }
}

export function progressOf(days: Day[], now: number) {
  const today = dayOf(now)
  const total = days.reduce((sum, { points }) => sum + points, 0)
  return { ...levelOf(total), total, streak: streak(days, today), today: days.find(({ day }) => day === today)?.points ?? 0 }
}
