import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Backup } from './Backup'
import { BOARDS, changeSettings, LOOKS, useSettings } from './settings'

/** Opens the settings from any screen. */
export function SettingsButton({ onRestored }: { onRestored?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="plain" onClick={() => setOpen(true)}>
        Settings
      </button>
      {open && <SettingsDialog onClose={() => setOpen(false)}>{onRestored && <Backup onRestored={onRestored} />}</SettingsDialog>}
    </>
  )
}

function SettingsDialog({ onClose, children }: { onClose: () => void; children?: ReactNode }) {
  const settings = useSettings()
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="settings" onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <div>
        <header>
          <h2>Settings</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </header>

        <fieldset>
          <legend>Look</legend>
          <div className="looks">
            {LOOKS.map(([id, name, about]) => (
              <label key={id} className="look" data-look={id}>
                <input type="radio" name="look" checked={settings.look === id} onChange={() => changeSettings({ look: id })} />
                <b>{name}</b>
                <small>{about}</small>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Board</legend>
          <div className="boards">
            {BOARDS.map(([id, name, light, dark]) => (
              <label key={id}>
                <input type="radio" name="board" checked={settings.board === id} onChange={() => changeSettings({ board: id })} />
                <span className="swatch" style={{ background: `repeating-conic-gradient(${dark} 0 25%, ${light} 0 50%) 0 0 / 50% 50%` }} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={settings.sounds} onChange={(event) => changeSettings({ sounds: event.target.checked })} />
          Move sounds
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.arrows} onChange={(event) => changeSettings({ arrows: event.target.checked })} />
          Arrow for the best move
        </label>
        {children}
      </div>
    </dialog>
  )
}
