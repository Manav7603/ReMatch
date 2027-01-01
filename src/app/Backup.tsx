import { useRef, useState } from 'react'
import { BackupError, packBackup, unpackBackup } from '../database/backup'
import { mergeEverything, readEverything } from '../database/database'
import { dayOf } from '../practice/progress'
import { gamesText } from './format'

/** Saves everything to a file, or brings it back, here or on another device. */
export function Backup({ onRestored }: { onRestored: () => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  const save = async () => {
    setMessage('Packing…')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await packBackup(await readEverything()))
    link.download = `rematch-${dayOf(Date.now())}.backup`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    setMessage('Backup saved to your downloads.')
  }
  const restore = async (file: File) => {
    setMessage('Restoring…')
    const data = await unpackBackup(file)
    await mergeEverything(data)
    setMessage(`Restored ${gamesText(data.games.length)} and ${data.reviews.length.toLocaleString()} reviews.`)
    onRestored()
  }
  const run = (task: Promise<void>) => {
    task.catch((error: unknown) => {
      if (!(error instanceof BackupError)) console.error(error)
      setMessage(error instanceof BackupError ? error.message : 'That didn’t work. Your saved games are unchanged.')
    })
  }

  return (
    <fieldset>
      <legend>Your data</legend>
      <p>Games, reviews and progress live in this browser. A backup file moves them to another device, or keeps them safe.</p>
      <div className="task-actions">
        <button type="button" onClick={() => run(save())}>
          Save a backup
        </button>
        <button type="button" onClick={() => picker.current?.click()}>
          Restore a backup
        </button>
      </div>
      <input
        ref={picker}
        type="file"
        accept=".backup"
        hidden
        aria-label="Backup file"
        onChange={(event) => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (file) run(restore(file))
        }}
      />
      <p role="status">{message}</p>
    </fieldset>
  )
}
