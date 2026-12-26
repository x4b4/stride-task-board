import { createContext, useContext } from 'react'

export interface Renaming {
  id: string
  /** The list row, when a task shows in several groups. */
  row?: string
  /** `byKey` when Enter or Escape ended it, so focus can go back to the task. */
  onDone: (byKey: boolean) => void
}

/** The task whose title is being typed over, in place. */
export const RenamingTask = createContext<Renaming | null>(null)

export function useRenaming(id: string, row?: string) {
  const renaming = useContext(RenamingTask)
  return renaming?.id === id && renaming.row === row ? renaming : null
}
