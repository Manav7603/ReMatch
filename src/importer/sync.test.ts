import { IDBFactory } from 'fake-indexeddb'
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** A pretend chess.com: how many games "ann" finished in each month. */
let site: Record<string, number>
let requests: string[]
let failOn: string | undefined
let sync: typeof import('./sync')
let db: typeof import('../database/database')

const games = (month: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    url: `${month}/${i}`, pgn: '', end_time: Date.parse(`${month.replace('/', '-')}-01`) / 1000 + i,
    time_control: '180', time_class: 'blitz', rated: true, rules: 'chess',
    white: { username: 'Ann', rating: 1500, result: 'win' }, black: { username: 'Bob', rating: 1500, result: 'resigned' },
  }))

beforeEach(async () => {
  requests = []
  failOn = undefined
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('/archives')) return Response.json({ archives: Object.keys(site).map((m) => `https://x/games/${m}`) })
    const month = url.slice(-7)
    requests.push(month)
    if (month === failOn) throw new TypeError('Failed to fetch')
    return Response.json({ games: games(month, site[month] ?? 0) })
  })
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 20) })
  vi.resetModules()
  db = await import('../database/database')
  sync = await import('./sync')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('gets a new player’s newest months first and stops after one batch', async () => {
  site = { '2026/09': 50, '2026/10': 200, '2026/11': 200, '2026/12': 10 }
  await sync.syncNewGames('ann')
  expect(requests).toEqual(['2026/12', '2026/11', '2026/10'])
  expect(await db.countGames('ann')).toBe(410)
  const player = await db.getPlayer('ann')
  expect(player).toMatchObject({ displayName: 'Ann', saved: { '2026/12': 'partial', '2026/11': 'complete' } })
  expect(sync.olderMonths(player!)).toEqual(['2026/09'])
})

it('later asks only for the unfinished month and newer ones', async () => {
  site = { '2026/11': 5, '2026/12': 2 }
  await sync.syncNewGames('ann')
  requests = []
  vi.setSystemTime(Date.UTC(2027, 1, 10))
  site = { '2026/11': 5, '2026/12': 4, '2027/01': 3, '2027/02': 1 }
  await sync.syncNewGames('ann')
  expect(requests).toEqual(['2027/02', '2027/01', '2026/12'])
  expect(await db.countGames('ann')).toBe(13)
})

it('fills the gap after an update was cut short', async () => {
  site = { '2026/11': 5 }
  await sync.syncNewGames('ann')
  site = { '2026/10': 1, '2026/11': 5, '2026/12': 4, '2027/01': 3 }
  failOn = '2026/12'
  vi.setSystemTime(Date.UTC(2027, 0, 10))
  await expect(sync.syncNewGames('ann')).rejects.toMatchObject({ problem: 'unreachable' })
  expect(await db.countGames('ann')).toBe(8)
  failOn = undefined
  requests = []
  await sync.syncNewGames('ann')
  expect(requests).toEqual(['2027/01', '2026/12'])
  expect(await db.countGames('ann')).toBe(12)
})

it('gets older games only when asked', async () => {
  site = { '2026/08': 1, '2026/09': 300, '2026/10': 300 }
  await sync.syncNewGames('ann')
  expect(requests).toEqual(['2026/10'])
  await sync.syncOlderGames('ann')
  expect(requests).toEqual(['2026/10', '2026/09'])
  await sync.syncOlderGames('ann')
  expect(sync.olderMonths((await db.getPlayer('ann'))!)).toEqual([])
})

it('does not save a month that arrives after cancelling', async () => {
  site = { '2026/10': 1, '2026/11': 1 }
  const controller = new AbortController()
  const run = sync.syncNewGames('ann', { signal: controller.signal, onSaved: () => controller.abort() })
  await expect(run).rejects.toMatchObject({ name: 'AbortError' })
  expect(await db.countGames('ann')).toBe(1)
})

it('calls a month finished two days after it ends', () => {
  expect(sync.isFinished('2026/12', Date.UTC(2027, 0, 2))).toBe(false)
  expect(sync.isFinished('2026/12', Date.UTC(2027, 0, 3))).toBe(true)
})
