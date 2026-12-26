import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BOARD_NAME_KEY, columnLimitsKey, foldedColumnsKey, guardBoardPreferences, prefs, savedFiltersKey } from '../src/lib/storage'

const values = new Map<string, string>()
let full = false
vi.stubGlobal('localStorage', {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (full) throw new Error('QuotaExceededError')
    values.set(key, value)
  },
  removeItem: (key: string) => void values.delete(key),
})
beforeEach(() => {
  values.clear()
  full = false
})

describe('guarding board preferences for Undo', () => {
  const id = 'demo-guest'
  it('allows unchanged settings and unrelated preferences', () => {
    const guard = guardBoardPreferences(id)
    prefs.set('stride-theme', 'dark')
    prefs.set(columnLimitsKey('other-workspace'), '{}')
    expect(guard()).toBe(true)
  })
  it.each([BOARD_NAME_KEY, savedFiltersKey(id), columnLimitsKey(id), foldedColumnsKey(id)])('detects changes to %s', (key) => {
    const guard = guardBoardPreferences(id)
    values.set(key, 'new choice') // A write from another tab.
    expect(guard()).toBe(false)
  })
  it('also detects a new choice that could not be saved', () => {
    prefs.set(BOARD_NAME_KEY, 'Original')
    const guard = guardBoardPreferences(id)
    full = true
    prefs.set(BOARD_NAME_KEY, 'New name')
    expect(values.get(BOARD_NAME_KEY)).toBe('Original')
    expect(guard()).toBe(false)
  })
  it('detects an existing preference removed after the swap', () => {
    prefs.set(columnLimitsKey(id), '{"todo":5}')
    const guard = guardBoardPreferences(id)
    prefs.set(columnLimitsKey(id), null)
    expect(guard()).toBe(false)
  })
})
