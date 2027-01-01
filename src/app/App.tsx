import type { ReactNode } from 'react'
import { Coach } from './Coach'
import { Lesson } from './Lesson'
import { Library } from './Library'
import { Opening, Openings } from './Openings'
import { Practice } from './Practice'
import { Review } from './Review'
import { useRoute } from './route'
import { TopBar } from './TopBar'
import { useLibrary } from './useLibrary'
import { useStudy } from './useStudy'
import { Welcome } from './Welcome'

export function App() {
  const { game, screen: route, hash } = useRoute()
  const { ready, library, ...rest } = useLibrary()
  const { screen, opening, kind } = route
  // An open game needs Stockfish to itself, so other reviews wait.
  const study = useStudy(library?.player, library?.total ?? 0, Boolean(game))

  if (game) return <Review key={hash} {...game} />
  if (!ready) {
    // Shown only if this takes a while: an old tab can hold up a database upgrade.
    return <p className="waiting">Opening your games. If this doesn’t finish, close any other Rematch tabs.</p>
  }

  const status = (
    <div className="status">
      <p role="status">{rest.activity}</p>
      {rest.problem && (
        <p className="problem" role="alert">
          {rest.problem}
        </p>
      )}
    </div>
  )
  if (!library) return <Welcome onOpen={rest.open} status={status} />

  let page: ReactNode
  if (screen === 'games') page = <Library library={library} status={status} {...rest} />
  else if (!study) page = <p className="waiting">Reading your games…</p>
  else if (screen === 'coach') page = <Coach study={study} />
  else if (screen === 'practice') page = <Practice key={hash} study={study} kind={kind} />
  else if (!opening) page = <Openings study={study} />
  else if (opening.lesson) page = <Lesson key={hash} study={study} {...opening} />
  else page = <Opening study={study} {...opening} />

  return (
    <>
      <TopBar screen={screen} study={study} onOpen={rest.open} onRestored={rest.reload} />
      {page}
    </>
  )
}
