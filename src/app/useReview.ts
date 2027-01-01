import { useEffect, useMemo, useState } from 'react'
import type { Evaluation } from '../database/database'
import { Pool, workerCount } from '../engine/pool'
import { judge } from '../review/judge'
import type { Replay } from '../review/replay'
import { reviewGame, savedReview } from '../review/reviewGame'

/** The full review of a game: from the database at once, or worked out move by move. */
export function useReview(url: string, replay: Replay) {
  const [evaluations, setEvaluations] = useState<(Evaluation | undefined)[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let pool: Pool | undefined
    const work = async () => {
      const saved = await savedReview(url, replay)
      if (signal.aborted) return
      if (saved) return setEvaluations(saved)
      pool = new Pool(workerCount(1))
      const onProgress = (found: (Evaluation | undefined)[]) => !signal.aborted && setEvaluations(found)
      await reviewGame(url, replay, pool, { signal, onProgress })
    }
    work()
      .catch((error: unknown) => {
        if (signal.aborted) return
        console.error(error)
        setFailed(true)
      })
      .finally(() => pool?.dispose())
    return () => {
      controller.abort()
      pool?.dispose()
    }
  }, [url, replay])

  const judged = useMemo(() => judge(replay.positions, evaluations), [replay, evaluations])
  const count = evaluations.filter(Boolean).length
  return { evaluations, judged, failed, progress: count / replay.positions.length }
}
