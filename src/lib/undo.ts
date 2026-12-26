/**
 * - `undone`: put back.
 * - `told`: put back, and a message already says so.
 * - `gone`: the task no longer exists.
 * - `changed`: it was changed again since, so putting it back would lose that.
 */
export type UndoResult = 'undone' | 'told' | 'gone' | 'changed'

export interface UndoEntry {
  /** What was changed, usually the task's title. */
  title: string
  /** The message that offers this same undo, if there is one. */
  toast?: string | number
  /** Undoes it. Works once, from the message or the shortcut. */
  run: () => UndoResult
  forget: () => void
}

/** The changes made on this visit, so the last one can be taken back. */
export function undoStack(limit = 50) {
  let entries: UndoEntry[] = []
  return {
    add(title: string, undo: () => UndoResult): UndoEntry {
      const entry: UndoEntry = {
        title,
        run: () => {
          if (!entries.includes(entry)) return 'gone'
          entry.forget()
          return undo()
        },
        forget: () => {
          entries = entries.filter((e) => e !== entry)
        },
      }
      entries = [...entries, entry].slice(-limit)
      return entry
    },
    /** Undoes the newest change that still can be. Undefined when there is none. */
    undoLast(): { entry: UndoEntry; result: UndoResult } | undefined {
      for (let entry = entries.at(-1); entry; entry = entries.at(-1)) {
        const result = entry.run()
        if (result !== 'gone') return { entry, result }
      }
    },
    /** A replacement board must not inherit actions targeting the previous one. */
    clear(): UndoEntry[] {
      const old = entries
      entries = []
      return old
    },
    get size() {
      return entries.length
    },
  }
}
