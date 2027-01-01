import { useState } from 'react'

interface Props {
  onOpen: (username: string) => void
  autoFocus?: boolean
}

export function PlayerForm({ onOpen, autoFocus }: Props) {
  const [username, setUsername] = useState('')
  return (
    <form
      className="player-form"
      onSubmit={(event) => {
        event.preventDefault()
        onOpen(username)
      }}
    >
      <label htmlFor="username">chess.com username</label>
      <input
        id="username"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        required
      />
      <button type="submit" className="primary">
        Get games
      </button>
    </form>
  )
}
