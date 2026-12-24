import { expect, test } from 'vitest'
import { formatLeft, isRunning, newTimer, pause, start, timeLeft } from '../src/lib/focusTimer'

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
