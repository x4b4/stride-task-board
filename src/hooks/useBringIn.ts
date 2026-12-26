import { useEffect, useRef, useState } from 'react'

const isBusy = () => !!document.querySelector('[role="dialog"]')
const isField = (el: EventTarget | null) => el instanceof Element && !!el.closest('input, textarea, select, [contenteditable]')

/** Takes text and files pasted or dropped anywhere on the board. True while something is held over it. */
export function useBringIn(onText: (text: string) => void, onFile: (file: File) => void): boolean {
  const [over, setOver] = useState(false)
  const take = useRef({ onText, onFile })
  useEffect(() => {
    take.current = { onText, onFile }
  })

  useEffect(() => {
    const receive = (data: DataTransfer | null, dropped: boolean) => {
      const file = data?.files[0]
      const text = data?.getData('text/plain') ?? ''
      // A dropped file can include its path as plain text; import the file, not its path.
      // Copied spreadsheet cells can come with a picture of themselves, so paste still prefers text.
      if (file && (dropped || !text.trim())) take.current.onFile(file)
      else if (text.trim()) take.current.onText(text)
      return !!text.trim() || !!file
    }
    const onPaste = (e: ClipboardEvent) => {
      if (!e.defaultPrevented && !isField(e.target) && !isBusy() && receive(e.clipboardData, false)) e.preventDefault()
    }

    // A link or some selected text dragged from the board itself isn't new.
    let own = false
    const onDragStart = () => (own = true)
    const onDragEnd = () => (own = false)
    const onDragOver = (e: DragEvent) => {
      const types = e.dataTransfer?.types ?? []
      const file = types.includes('Files')
      if (own || (!file && (!types.includes('text/plain') || isField(e.target)))) return setOver(false)
      // Even with a window open, or the browser would leave Stride to show the file.
      e.preventDefault()
      e.dataTransfer!.dropEffect = isBusy() ? 'none' : 'copy'
      setOver(!isBusy())
    }
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setOver(false)
    }
    const onDrop = (e: DragEvent) => {
      setOver(false)
      if (own || (!e.dataTransfer?.types.includes('Files') && isField(e.target))) return
      e.preventDefault()
      if (!isBusy()) receive(e.dataTransfer, true)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragstart', onDragStart)
    window.addEventListener('dragend', onDragEnd)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragstart', onDragStart)
      window.removeEventListener('dragend', onDragEnd)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [])
  return over
}
