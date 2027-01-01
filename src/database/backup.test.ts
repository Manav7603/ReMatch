import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { packBackup, unpackBackup } from './backup'
import { getDays, getExercises, getGame, getPlayer, mergeEverything, readEverything, saveProgress, type Everything } from './database'

const url = 'https://www.chess.com/game/live/1'
const data = {
  players: [{ username: 'a', displayName: 'A', months: ['2026/10', '2026/11'], saved: { '2026/11': 'complete' }, lastOpenedAt: 5 }],
  games: [{ owner: 'a', url, endedAt: 1, outcome: 'won', pgn: '1. e4' }],
  reviews: [{ url, engine: 'x', evaluations: [], findings: { slips: [] } }],
  exercises: [{ owner: 'a', url, ply: 3, box: 2, due: 9, lastAt: 7, right: 2, wrong: 0 }],
  days: [{ owner: 'a', day: '2026-12-29', points: 60 }],
} as unknown as Everything

it('brings everything back, and keeps the better progress', async () => {
  await mergeEverything(await unpackBackup(await packBackup(data)))
  expect(await readEverything()).toEqual(data)
  await saveProgress('a', '2026-12-29', 30, { ...data.exercises[0]!, box: 3, lastAt: 8 })
  await saveProgress('ab', '2026-12-29', 10)
  await mergeEverything(data)
  expect(await getDays('a')).toEqual([{ owner: 'a', day: '2026-12-29', points: 90 }])
  expect((await getExercises('a'))[0]?.box).toBe(3)
  expect((await getPlayer('a'))?.saved).toEqual({ '2026/11': 'complete' })
  expect((await getGame('a', url))?.pgn).toBe('1. e4')
})

it('refuses other files', async () => {
  await expect(unpackBackup(new Blob(['hello']))).rejects.toThrow('isn’t a Rematch backup')
  await expect(unpackBackup(await packBackup({ ...data, days: undefined } as never))).rejects.toThrow('damaged')
  const evil = { ...data, games: [{ ...data.games[0]!, url: 'javascript:alert(1)' }] }
  await expect(unpackBackup(await packBackup(evil))).rejects.toThrow('damaged')
})
