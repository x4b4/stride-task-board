export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

export const isArrowKey = (key: string): key is ArrowKey => /^Arrow(Up|Down|Left|Right)$/.test(key)

const smallest = (from: number[], by: (i: number) => number) => from.reduce((best, i) => (best < 0 || by(i) < by(best) ? i : best), -1)

/**
 * The task an arrow key goes to, or -1. It works from where tasks are on screen,
 * so the board, list and calendar all behave the way they look.
 */
export function nextTask(boxes: Box[], from: number, key: ArrowKey): number {
  const here = boxes[from]
  const others = boxes.map((_, i) => i).filter((i) => i !== from)
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const sameColumn = others.filter((i) => boxes[i].left < here.right && boxes[i].right > here.left)
    return key === 'ArrowDown'
      ? smallest(sameColumn.filter((i) => boxes[i].top >= here.bottom), (i) => boxes[i].top)
      : smallest(sameColumn.filter((i) => boxes[i].bottom <= here.top), (i) => -boxes[i].bottom)
  }
  const distance = (i: number) => (key === 'ArrowRight' ? boxes[i].left - here.right : here.left - boxes[i].right)
  const beside = others.filter((i) => distance(i) >= 0)
  const nearest = Math.min(...beside.map(distance))
  // The closest column that has a task, then the closest height in it.
  return smallest(beside.filter((i) => distance(i) < nearest + 1), (i) => Math.abs(boxes[i].top - here.top))
}
