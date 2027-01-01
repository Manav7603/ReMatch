import { IDBFactory } from 'fake-indexeddb'
import 'fake-indexeddb/auto'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Game } from './database'

let db: typeof import('./database')
beforeEach(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.resetModules()
  db = await import('./database')
})

const game = (owner: string, id: number): Game => ({
  owner, url: `game/${id}`, endedAt: id, color: 'white', outcome: 'won', ending: 'resigned', rating: 1500,
  opponent: 'Bob', opponentRating: 1500, timeControl: '180', timeClass: 'blitz', rated: true, rules: 'chess', pgn: '',
})

it('returns only that player’s games, newest first, up to the limit', async () => {
  await db.savePlayer('ann', {})
  await db.savePlayer('anna', {})
  await db.saveMonth('ann', '2026/01', 'complete', [game('ann', 1), game('ann', 3), game('ann', 2)])
  await db.saveMonth('anna', '2026/01', 'complete', [game('anna', 9)])
  expect((await db.getRecentGames('ann', 2)).map((g) => g.endedAt)).toEqual([3, 2])
  expect((await db.getRecentGames('ann', 1)).map((g) => g.endedAt)).toEqual([3])
  expect((await db.getRecentGames('ann', 50)).map((g) => g.endedAt)).toEqual([3, 2, 1])
  expect(await db.getRecentGames('nobody', 50)).toEqual([])
  expect(await db.countGames('ann')).toBe(3)
})

it('does not duplicate a game that is saved twice', async () => {
  await db.savePlayer('ann', {})
  await db.saveMonth('ann', '2026/01', 'partial', [game('ann', 1)])
  await db.saveMonth('ann', '2026/01', 'complete', [game('ann', 1), game('ann', 2)])
  expect(await db.countGames('ann')).toBe(2)
  expect((await db.getPlayer('ann'))?.saved).toEqual({ '2026/01': 'complete' })
})

it('saves neither the games nor the month if one game is broken', async () => {
  await db.savePlayer('ann', {})
  const broken = { ...game('ann', 2), url: undefined } as unknown as Game
  await expect(db.saveMonth('ann', '2026/01', 'complete', [game('ann', 1), broken])).rejects.toThrow()
  expect(await db.countGames('ann')).toBe(0)
  expect((await db.getPlayer('ann'))?.saved).toEqual({})
})

it('counts wins, losses and draws', async () => {
  await db.savePlayer('ann', {})
  await db.saveMonth('ann', '2026/01', 'complete', [
    game('ann', 1), game('ann', 2), { ...game('ann', 3), outcome: 'lost' }, { ...game('ann', 4), outcome: 'none' },
  ])
  expect(await db.countOutcomes('ann')).toEqual({ won: 2, lost: 1, drew: 0, none: 1 })
  expect(await db.getGame('ann', 'game/3')).toMatchObject({ outcome: 'lost' })
})

it('keeps games saved by the first version of the app', async () => {
  await new Promise<void>((resolve) => {
    const request = indexedDB.open('rematch', 1)
    request.onupgradeneeded = () => {
      const old = request.result
      old.createObjectStore('players', { keyPath: 'username' }).createIndex('lastOpenedAt', 'lastOpenedAt')
      const games = old.createObjectStore('games', { keyPath: ['owner', 'url'] })
      games.createIndex('byDate', ['owner', 'endedAt'])
      games.put(game('ann', 1))
    }
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  })
  expect(await db.countGames('ann')).toBe(1)
  expect((await db.countOutcomes('ann')).won).toBe(1)
})

it('remembers who was opened last, and keeps other details when updating', async () => {
  expect(await db.getLastOpenedPlayer()).toBeUndefined()
  await db.savePlayer('ann', { lastOpenedAt: 1, months: ['2026/01'] })
  await db.savePlayer('bob', { lastOpenedAt: 2 })
  await db.savePlayer('ann', { lastOpenedAt: 3 })
  expect(await db.getLastOpenedPlayer()).toMatchObject({ username: 'ann', months: ['2026/01'] })
})
