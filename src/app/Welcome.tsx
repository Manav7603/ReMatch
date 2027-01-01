import type { ReactNode } from 'react'
import { Knight } from './Knight'
import { PlayerForm } from './PlayerForm'

export function Welcome({ onOpen, status }: { onOpen: (username: string) => void; status: ReactNode }) {
  return (
    <main className="welcome">
      <Knight className="mine" />
      <Knight className="theirs" />
      <h1>Rematch</h1>
      <div className="bill">
        <p>Bring back every game you’ve played on chess.com and go through it again with Stockfish beside you.</p>
        <PlayerForm onOpen={onOpen} autoFocus />
        {status}
        <p className="small">Free, with no account. Your games stay in this browser.</p>
      </div>
    </main>
  )
}
