/** The state behind the game list: who is open, their games, and what is being fetched. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { countGames, countOutcomes, getLastOpenedPlayer, getPlayer, getRecentGames, savePlayer, type Game, type Outcome, type Player } from '../database/database'
import { normaliseUsername } from '../importer/chesscom'
import { syncNewGames, syncOlderGames, type SyncOptions } from '../importer/sync'
import { monthText, problemText } from './format'

const PAGE_SIZE = 50

interface Library {
  player: Player
  /** The games on screen: the newest ones, up to the number asked for. */
  games: Game[]
  /** How many games are saved in total. */
  total: number
  record: Record<Outcome, number>
}

export function useLibrary() {
  /** False until we know whether a player was open last time. */
  const [ready, setReady] = useState(false)
  const [library, setLibrary] = useState<Library>()
  /** What is being fetched, in words. Undefined when nothing is. */
  const [activity, setActivity] = useState<string>()
  const [problem, setProblem] = useState<string>()

  /** How many games to show, and for whom: a different player starts from the top. */
  const page = useRef({ username: '', limit: PAGE_SIZE })
  const work = useRef<AbortController>(undefined)

  const show = useCallback(async (username: string, signal?: AbortSignal) => {
    const player = await getPlayer(username)
    if (!player || signal?.aborted) return
    if (page.current.username !== username) page.current = { username, limit: PAGE_SIZE }
    const [games, total, record] = await Promise.all([
      getRecentGames(username, page.current.limit),
      countGames(username),
      countOutcomes(username),
    ])
    if (!signal?.aborted) setLibrary({ player, games, total, record })
  }, [])

  /** Runs one import at a time: starting another cancels the one before. */
  const run = useCallback(
    async (username: string, task: (options: SyncOptions & { signal: AbortSignal }) => Promise<void>) => {
      work.current?.abort()
      const controller = new AbortController()
      work.current = controller
      const { signal } = controller
      setProblem(undefined)
      setActivity('Contacting chess.com…')
      try {
        await task({
          signal,
          onMonth: (month) => setActivity(`Getting ${monthText(month)}…`),
          onSaved: () => show(username, signal),
        })
        await show(username, signal)
      } catch (error) {
        if (!signal.aborted) setProblem(problemText(error, username))
      } finally {
        if (!signal.aborted) setActivity(undefined)
      }
    },
    [show],
  )

  const open = useCallback(
    async (input: string) => {
      let username: string
      try {
        username = normaliseUsername(input)
      } catch (error) {
        setProblem(problemText(error, input))
        return
      }
      await run(username, async (options) => {
        // Saved games appear at once, even offline. New ones follow.
        if (await getPlayer(username)) {
          options.signal.throwIfAborted()
          await savePlayer(username, { lastOpenedAt: Date.now() })
          await show(username, options.signal)
        }
        await syncNewGames(username, options)
      })
    },
    [run, show],
  )

  useEffect(() => {
    let left = false
    getLastOpenedPlayer()
      .then((player) => {
        if (!left && player) return void open(player.username)
      })
      .catch((error: unknown) => {
        if (!left) setProblem(problemText(error, ''))
      })
      .finally(() => {
        if (!left) setReady(true)
      })
    return () => {
      left = true
      work.current?.abort()
    }
  }, [open])

  const username = library?.player.username
  return {
    ready,
    library,
    activity,
    problem,
    open,
    /** Reads the saved games again, after a backup was restored. */
    reload: () => void (username ? show(username) : location.reload()),
    showMore: () => {
      if (!username) return
      page.current.limit += PAGE_SIZE
      void show(username)
    },
    getOlder: () => {
      if (!username) return
      page.current.limit += PAGE_SIZE
      void run(username, (options) => syncOlderGames(username, options))
    },
  }
}
