/** Everything the coach, openings and practice screens work from: all games, reviews and progress. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { study } from '../coach/mistakes'
import { getDays, getExercises, getRecentGames, getReviews, saveProgress, type Day, type Exercise, type Game, type Player, type Review } from '../database/database'
import { Pool, workerCount } from '../engine/pool'
import { makeCards } from '../practice/exercises'
import { dayOf, progressOf } from '../practice/progress'
import { replayGame } from '../review/replay'
import { ENGINE, reviewGame } from '../review/reviewGame'

interface Saved {
  owner: string
  games: Game[]
  reviews: Review[]
  exercises: Exercise[]
  days: Day[]
}

export type Study = NonNullable<ReturnType<typeof useStudy>>

/** @param total changes when games are added, so that they are read again. */
export function useStudy(player: Player | undefined, total: number, paused: boolean) {
  const owner = player?.username
  const [saved, setSaved] = useState<Saved>()
  const [batch, setBatch] = useState<{ games: Game[]; done: number; started: number }>()
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    if (!owner) return
    const [games, reviews, exercises, days] = await Promise.all([getRecentGames(owner, Infinity), getReviews(), getExercises(owner), getDays(owner)])
    setSaved({ owner, games, reviews: reviews.filter(({ engine }) => engine === ENGINE), exercises, days })
  }, [owner])

  // "paused" is here because a game you open is reviewed on its own screen.
  useEffect(() => {
    if (!paused) refresh().catch(console.error)
  }, [refresh, total, paused])

  useEffect(() => setBatch(undefined), [owner])

  // Reviews the batch one game at a time, and waits while a game is open.
  const running = Boolean(batch) && !paused
  const latest = useRef(batch)
  latest.current = batch
  useEffect(() => {
    if (!running) return
    const controller = new AbortController()
    const { signal } = controller
    const pool = new Pool(workerCount(1))
    const work = async () => {
      for (let at = latest.current!.done; at < latest.current!.games.length; at++) {
        const game = latest.current!.games[at]!
        const replay = replayGame(game)
        if (typeof replay !== 'string') await reviewGame(game.url, replay, pool, { signal })
        signal.throwIfAborted()
        setBatch((batch) => batch && { ...batch, done: at + 1 })
        await refresh()
      }
      setBatch(undefined)
    }
    work()
      .catch((error: unknown) => {
        if (signal.aborted) return
        console.error(error)
        setFailed(true)
        setBatch(undefined)
      })
      .finally(() => pool.dispose())
    return () => {
      controller.abort()
      pool.dispose()
    }
  }, [running, refresh])

  const studied = useMemo(() => saved && study(saved.games, saved.reviews), [saved])
  if (!player || !saved || !studied || saved.owner !== owner) return undefined

  const reviewed = new Set(saved.reviews.map(({ url }) => url))
  /** Games Stockfish has not read yet, newest first. */
  const unread = (games: Game[]) => games.filter((game) => !reviewed.has(game.url) && (game.rules === 'chess' || game.rules === 'chess960') && game.outcome !== 'none')

  return {
    ...saved,
    /** The username with the player's own capital letters. */
    name: player.displayName,
    ...studied,
    reviewed: studied.games,
    games: saved.games,
    cards: makeCards(studied.slips, saved.exercises),
    progress: progressOf(saved.days, Date.now()),
    unread,
    batch,
    failed,
    review(games: Game[]) {
      setFailed(false)
      if (games.length) setBatch({ games, done: 0, started: Date.now() })
    },
    stop: () => setBatch(undefined),
    refresh,
    async earn(points: number, exercise?: Exercise) {
      await saveProgress(saved.owner, dayOf(Date.now()), points, exercise)
      await refresh()
    },
  }
}
