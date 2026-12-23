import { describe, expect, it } from 'vitest'
import { isArrowKey, nextTask, type Box } from '../src/lib/nextTask'

const box = (column: number, top: number, height = 80): Box => ({ left: column * 300, right: column * 300 + 260, top, bottom: top + height })

describe('nextTask', () => {
  // To Do has three tasks, In Progress two, In Review none and Done one.
  const board = [box(0, 0), box(0, 90, 120), box(0, 220), box(1, 0, 200), box(1, 210), box(3, 0)]

  it('goes up and down within a column and stops at the ends', () => {
    expect(nextTask(board, 0, 'ArrowDown')).toBe(1)
    expect(nextTask(board, 2, 'ArrowUp')).toBe(1)
    expect(nextTask(board, 0, 'ArrowUp')).toBe(-1)
    expect(nextTask(board, 2, 'ArrowDown')).toBe(-1)
  })

  it('goes to the closest height in the next column that has a task', () => {
    expect(nextTask(board, 2, 'ArrowRight')).toBe(4)
    expect(nextTask(board, 4, 'ArrowRight')).toBe(5)
    expect(nextTask(board, 5, 'ArrowLeft')).toBe(3)
    expect(nextTask(board, 0, 'ArrowLeft')).toBe(-1)
    expect(nextTask(board, 5, 'ArrowRight')).toBe(-1)
  })

  it('crosses groups in a list, where rows touch', () => {
    const list = [box(0, 0, 48), box(0, 48, 48), box(0, 160, 48)]
    expect(nextTask(list, 1, 'ArrowDown')).toBe(2)
    expect(nextTask(list, 2, 'ArrowUp')).toBe(1)
    expect(nextTask(list, 1, 'ArrowRight')).toBe(-1)
  })

  it('only knows arrow keys', () => {
    expect(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'a'].map(isArrowKey)).toEqual([true, true, true, true, false, false])
  })
})
