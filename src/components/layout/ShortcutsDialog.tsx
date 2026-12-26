import { X } from 'lucide-react'
import { MOD } from '../../lib/platform'
import { IconButton, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'

const GROUPS: { title: string; rows: [string, string[]][] }[] = [
  {
    title: 'Anywhere',
    rows: [
      ['Open the command menu', [MOD, 'K']],
      ['New task', ['C']],
      ['Add tasks you copied', [MOD, 'V']],
      ['Undo the last change', [MOD, 'Z']],
      ['Search', ['/']],
      ['Next view: board, list, calendar', ['V']],
      ['Show or hide the sidebar', ['S']],
      ['Show this help', ['?']],
      ['Close what’s open', ['Esc']],
    ],
  },
  {
    title: 'On a card',
    rows: [
      ['Go to another card', ['←', '↑', '↓', '→']],
      ['Open it', ['Enter']],
      ['Change it (or right-click)', ['M']],
      ['Rename it, on the board or list', ['R']],
      ['Focus on it', ['F']],
      ['Select it, on the board', ['X']],
      ['Pick up or drop it', ['Space']],
      ['Move it once picked up', ['←', '↑', '↓', '→']],
    ],
  },
  {
    title: 'Selecting several',
    rows: [
      ['Tick or untick a task', ['Space']],
      ['Move between list selections', ['↑', '↓']],
      ['Select a list range', ['Shift', 'Space']],
      ['Stop selecting', ['Esc']],
    ],
  },
  { title: 'Catching up', rows: [['Pick what to do with the task', ['1', '–', '6']]] },
  { title: 'While writing', rows: [['Save a task or comment', [MOD, 'Enter']]] },
]

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} label="Keyboard shortcuts" className="max-w-[440px]">
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[18px] font-bold">Keyboard shortcuts</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        {GROUPS.map((g) => (
          <section key={g.title} className="mt-4">
            <h3 className="text-[12.5px] font-semibold text-ink-3">{g.title}</h3>
            <dl className="mt-1 divide-y divide-line">
              {g.rows.map(([label, keys]) => (
                <div key={label} className="flex h-9 items-center justify-between text-[13.5px]">
                  <dt>{label}</dt>
                  <dd className="flex gap-1 text-ink-2">
                    {keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  )
}
