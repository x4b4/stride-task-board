export interface Point {
  x: number
  y: number
}
interface Size {
  width: number
  height: number
}

const EDGE = 8

/** Where a menu opened at a point goes: beside the pointer, flipped left near the right edge, and always on screen. */
export function placeMenu({ x, y }: Point, menu: Size, screen: Size): { left: number; top: number } {
  const left = x + menu.width > screen.width - EDGE ? x - menu.width : x
  const top = Math.min(y, screen.height - EDGE - menu.height)
  return { left: Math.max(EDGE, left), top: Math.max(EDGE, top) }
}

/** One part of the task menu, opened by clicking it on a task. */
export type TaskPart = 'due' | 'priority' | 'people' | 'waiting'
