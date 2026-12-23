import { describe, expect, it } from 'vitest'
import { parseColumnLimits, parseLimit } from '../src/lib/columnLimits'

describe('column limits', () => {
  it('reads what was typed, treating anything unusable as no limit', () => {
    expect(['3', ' 12 ', '99'].map(parseLimit)).toEqual([3, 12, 99])
    expect(['', ' ', '0', '-2', '1.5', '100', 'many'].map(parseLimit)).toEqual(Array(7).fill(undefined))
  })
  it('keeps good saved limits and drops damaged ones', () => {
    expect(parseColumnLimits('{"todo":4,"in_progress":"3","in_review":0,"done":2,"other":5}')).toEqual({ todo: 4 })
    for (const raw of [null, 'bad json', 'null', '[]', '7']) expect(parseColumnLimits(raw)).toEqual({})
  })
})
