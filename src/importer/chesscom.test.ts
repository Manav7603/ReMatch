import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchGames, fetchMonths, normaliseUsername } from './chesscom'

const fetchMock = vi.fn<typeof fetch>()
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe('normaliseUsername', () => {
  it('ignores case and surrounding spaces', () => {
    expect(normaliseUsername('  Hikaru ')).toBe('hikaru')
  })
  it.each(['', '   ', 'two words', '../clubs', 'a/b', 'name?x=1'])('rejects %j', (input) => {
    expect(() => normaliseUsername(input)).toThrow(expect.objectContaining({ problem: 'bad-username' }))
  })
})

describe('fetching', () => {
  it('returns the months in date order', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ archives: ['https://api.chess.com/pub/player/a/games/2026/02', 'https://api.chess.com/pub/player/a/games/2025/11'] }),
    )
    expect(await fetchMonths('a')).toEqual(['2025/11', '2026/02'])
  })

  it('says when a player does not exist, without retrying', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 404))
    await expect(fetchMonths('nobody')).rejects.toMatchObject({ problem: 'not-found' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('waits and tries again when chess.com is busy', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 429)).mockResolvedValueOnce(json({ games: [] }))
    const games = fetchGames('a', '2026/02')
    await vi.advanceTimersByTimeAsync(1_999)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(await games).toEqual([])
  })

  it('gives up after three busy replies', async () => {
    fetchMock.mockImplementation(async () => json({}, 429))
    const result = expect(fetchGames('a', '2026/02')).rejects.toMatchObject({ problem: 'busy' })
    await vi.runAllTimersAsync()
    await result
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('reports a lost connection', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(fetchMonths('a')).rejects.toMatchObject({ problem: 'unreachable' })
  })

  it('stops while waiting to retry when cancelled', async () => {
    fetchMock.mockImplementation(async () => json({}, 429))
    const controller = new AbortController()
    const result = expect(fetchGames('a', '2026/02', controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(500)
    controller.abort()
    await result
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
