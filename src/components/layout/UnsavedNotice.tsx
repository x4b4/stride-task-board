import { downloadBackup } from '../../lib/backup'
import { useUnsaved } from '../../lib/saving'
import { Button } from '../ui/Button'

/** Says so when the browser can't keep the demo board, and offers the one way to keep it. */
export function UnsavedNotice() {
  if (!useUnsaved()) return null
  return (
    <div role="alert" className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-xl bg-danger-soft py-2 pr-2 pl-4 text-[13.5px] text-danger sm:mx-6">
      This browser isn’t saving your changes.
      <Button size="sm" onClick={() => void downloadBackup()}>
        Save a backup
      </Button>
    </div>
  )
}
