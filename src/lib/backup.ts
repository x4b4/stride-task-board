import { toast } from 'sonner'
import { todayISO } from './dates'

/** Saves the whole demo board to the person's downloads. */
export async function downloadBackup() {
  const { exportDemo } = await import('./demoApi')
  const url = URL.createObjectURL(new Blob([exportDemo()], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `stride-backup-${todayISO()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  toast.success('Backup saved', { description: 'It’s in your downloads.' })
}
