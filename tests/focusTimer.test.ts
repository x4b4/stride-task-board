import { expect, test } from 'vitest'
import { focusLengths, focusPlace, formatLeft, isRunning, newTimer, pause, start, timeLeft, parseFocusSession } from '../src/lib/focusTimer'

const min = 60_000

test('counts down by the clock, however rarely it is checked', () => {
  const timer = start(newTimer(25), 1000)
  expect(isRunning(timer, 1000)).toBe(true)
  expect(timeLeft(timer, 1000 + 10 * min)).toBe(15 * min)
  expect(timeLeft(timer, 1000 + 90 * min)).toBe(0)
  expect(isRunning(timer, 1000 + 25 * min)).toBe(false)
})

test('a pause keeps what is left', () => {
  const paused = pause(start(newTimer(15), 0), 5 * min)
  expect(isRunning(paused, 60 * min)).toBe(false)
  expect(timeLeft(paused, 60 * min)).toBe(10 * min)
  expect(timeLeft(start(paused, 60 * min), 61 * min)).toBe(9 * min)
})

test('one that ran out starts again in full', () => {
  const over = start(newTimer(15), 0)
  expect(timeLeft(start(over, 20 * min), 20 * min)).toBe(15 * min)
  expect(timeLeft(start(pause(over, 20 * min), 20 * min), 20 * min)).toBe(15 * min)
})

test('reads as minutes and seconds, with 0:00 only at the end', () => {
  expect([50 * min, 25 * min - 1, 61_000, 9_400, 1, 0].map(formatLeft)).toEqual(['50:00', '25:00', '1:01', '0:10', '0:01', '0:00'])
})

test('restores the same tab and workspace timer without losing elapsed time', () => {
  const session = { workspaceId: 'board-a', taskId: 'task-a', timer: start(newTimer(25), min) }
  const raw = JSON.stringify(session)
  expect(parseFocusSession(raw, 'board-a', 2 * min)).toEqual({ taskId: session.taskId, timer: session.timer })
  const resumed = parseFocusSession(raw, 'board-a', 3 * min)!
  expect(timeLeft(resumed.timer, 3 * min)).toBe(23 * min)
  expect(timeLeft(parseFocusSession(raw, 'board-a', 30 * min)!.timer, 30 * min)).toBe(0)
  const paused = { ...session, timer: pause(session.timer, 3 * min) }
  expect(timeLeft(parseFocusSession(JSON.stringify(paused), 'board-a', 100 * min)!.timer, 100 * min)).toBe(23 * min)
  expect(parseFocusSession(raw, 'board-b', 2 * min)).toBeNull()
})

test('ignores malformed or impossible saved timers', () => {
  const session = { workspaceId: 'board-a', taskId: 'task-a', timer: newTimer(25) }
  for (const timer of [null, {}, { ...session.timer, length: 8 },
    { ...session.timer, left: -1 }, { ...session.timer, left: 26 * min },
    { ...session.timer, left: '123' }, { ...session.timer, endsAt: 100 * min }]) {
    expect(parseFocusSession(JSON.stringify({ ...session, timer }), 'board-a', min)).toBeNull()
  }
  expect(parseFocusSession(JSON.stringify({ ...session, taskId: '' }), 'board-a', min)).toBeNull()
  for (const raw of [null, '', '{', '[]', '{}']) expect(parseFocusSession(raw, 'board-a', min)).toBeNull()
})

test('offers the time a task needs, unless it is too long for one sitting', () => {
  expect(focusLengths()).toEqual({ choices: [15, 25, 50], first: 25 })
  expect(focusLengths(45)).toEqual({ choices: [15, 25, 45, 50], first: 45 })
  expect(focusLengths(15)).toEqual({ choices: [15, 25, 50], first: 15 })
  expect(focusLengths(120).first).toBe(120)
  expect(focusLengths(121)).toEqual(focusLengths())
})

test('a timer set to a task’s own time survives a refresh, and an unreasonable one does not', () => {
  const saved = (minutes: number) => parseFocusSession(JSON.stringify({ workspaceId: 'a', taskId: 't', timer: newTimer(minutes) }), 'a', 0)
  expect(saved(45)?.timer.length).toBe(45 * min)
  expect([0, 0.5, 121].map(saved)).toEqual([null, null, null])
})

test('goes through the picked tasks in order, past any already finished', () => {
  const open = (id: string) => id !== 'b'
  expect(focusPlace(['a', 'b', 'c'], 'a', open)).toEqual({ at: 1, of: 3, next: 'c' })
  expect(focusPlace(['a', 'b', 'c'], 'c', open)).toEqual({ at: 3, of: 3, next: undefined })
  expect(focusPlace(['a'], 'a', open)).toBeNull()
  expect(focusPlace(['a', 'c'], 'z', open)).toBeNull()
})
