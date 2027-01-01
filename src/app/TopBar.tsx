import { PlayerForm } from './PlayerForm'
import { SCREENS, type Screen } from './route'
import { SettingsButton } from './SettingsDialog'
import type { Study } from './useStudy'

const NAMES: Record<Screen, string> = { games: 'Games', coach: 'Coach', openings: 'Openings', practice: 'Practice' }

interface Props {
  screen: Screen
  study?: Study
  onOpen: (username: string) => void
  onRestored: () => void
}

export function TopBar({ screen, study, onOpen, onRestored }: Props) {
  return (
    <header className="top">
      <a className="wordmark" href="#/">
        Rematch
      </a>
      <nav aria-label="Main">
        {SCREENS.map((id) => (
          <a key={id} href={id === 'games' ? '#/' : `#/${id}`} aria-current={id === screen ? 'page' : undefined}>
            {NAMES[id]}
          </a>
        ))}
      </nav>
      <div className="top-end">
        {study && (
          <span className="standing">
            Level {study.progress.level} {study.progress.title}
            {study.progress.streak > 0 && `, ${study.progress.streak}-day streak`}
          </span>
        )}
        <SettingsButton onRestored={onRestored} />
      </div>
      {screen === 'games' && <PlayerForm onOpen={onOpen} />}
    </header>
  )
}
