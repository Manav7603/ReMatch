import { describe, expect, it } from 'vitest'
import type { MySlip } from '../coach/mistakes'
import { answered, dueCards, makeCards } from './exercises'
import { dayOf, levelOf, progressOf, streak } from './progress'

const DAY = 86_400_000
const slip = (ply: number, details: Partial<MySlip> = {}) => ({ ply, mark: 'blunder', chance: 50, loss: ply, game: { owner: 'a', url: 'u' }, ...details }) as MySlip

describe('exercises', () => {
  it('skips small slips and games already lost', () => {
    expect(makeCards([slip(1), slip(2, { mark: 'inaccuracy' }), slip(3, { chance: 5 })], []).map((card) => card.slip.ply)).toEqual([1])
  })

  it('waits longer after each right answer, and starts again after a wrong one', () => {
    let state = answered({ slip: slip(1) }, true, 0)
    const waits = [state.due / DAY]
    for (let i = 0; i < 5; i++) {
      state = answered({ slip: slip(1), state }, true, 0)
      waits.push(state.due / DAY)
    }
    expect(waits).toEqual([1, 3, 7, 16, 35, 35])
    expect(answered({ slip: slip(1), state }, false, 0)).toMatchObject({ box: 0, due: DAY, right: 6, wrong: 1 })
  })

  it('brings back what is due before anything new', () => {
    const states = [answered({ slip: slip(1) }, true, 0), answered({ slip: slip(2) }, true, DAY)]
    const cards = makeCards([slip(1), slip(2), slip(3), slip(4)], states)
    expect(dueCards(cards, 1.5 * DAY).map((card) => card.slip.ply)).toEqual([1, 4, 3])
  })
})

describe('progress', () => {
  const day = (day: string, points = 50) => ({ owner: 'a', day, points })

  it('counts days in a row, and forgives a day that is not over', () => {
    const days = [day('2026-12-27'), day('2026-12-29'), day('2026-12-30'), day('2026-12-31')]
    expect(streak(days, '2026-12-31')).toBe(3)
    expect(streak(days, '2027-01-01')).toBe(3)
    expect(streak(days, '2027-01-02')).toBe(0)
    expect(streak([...days, day('2027-01-01', 40)], '2027-01-01')).toBe(3)
  })

  it('levels up', () => {
    expect(levelOf(0)).toEqual({ level: 1, title: 'Pawn', into: 0, size: 100 })
    expect(levelOf(99).level).toBe(1)
    expect(levelOf(1000)).toEqual({ level: 5, title: 'Knight', into: 0, size: 500 })
  })

  it('sums it all up', () => {
    const now = new Date(2026, 11, 30, 23, 59).getTime()
    expect(dayOf(now)).toBe('2026-12-30')
    expect(progressOf([day('2026-12-29', 70), day('2026-12-30', 20)], now)).toMatchObject({ total: 90, today: 20, streak: 1, level: 1 })
  })
})
