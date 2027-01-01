import { describe, expect, it } from 'vitest'
import { clockText, gamesText, monthText, timeControlText, verdictText } from './format'

describe('timeControlText', () => {
  it.each([
    ['60', '1 min'],
    ['180', '3 min'],
    ['180+2', '3+2'],
    ['90+1', '1.5+1'],
    ['30', '30 sec'],
    ['20+1', '20s+1'],
    ['1/86400', '1 day'],
    ['1/259200', '3 days'],
    ['-', '-'],
  ])('shows %s as %s', (input, output) => expect(timeControlText(input)).toBe(output))
})

it('shows clocks like a chess clock', () => {
  expect([178.7, 60, 9.44, 3725, 0].map(clockText)).toEqual(['2:58', '1:00', '9.4', '1:02:05', '0.0'])
})

it('says who is better', () => {
  const names = { white: 'Ann', black: 'Bob' }
  const say = (value: number) => verdictText({ type: 'pawns', value }, names)
  expect([0.3, 1, -3, 9].map(say)).toEqual([
    'The game is even', 'Ann is slightly better', 'Bob is clearly better', 'Ann is winning',
  ])
  expect(verdictText({ type: 'mate', moves: -2 }, names)).toBe('Bob can force checkmate')
})

it('names the right month in every time zone', () => {
  expect(monthText('2026/11')).toContain('2026')
  expect(monthText('2026/11')).toBe(new Date(2026, 10, 15).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))
})

it('counts one game and many', () => {
  expect([gamesText(1), gamesText(0), gamesText(2)]).toEqual(['1 game', '0 games', '2 games'])
})
