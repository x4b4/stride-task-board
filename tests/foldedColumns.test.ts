import { describe, expect, it } from 'vitest'
import { parseFoldedColumns } from '../src/lib/foldedColumns'

describe('folded columns', () => {
  it('keeps the columns it knows and ignores damaged preferences', () => {
    expect(parseFoldedColumns('["done","todo","done","other",3]')).toEqual(['todo', 'done'])
    for (const raw of [null, 'bad json', 'null', '{}', '7']) expect(parseFoldedColumns(raw)).toEqual([])
  })
})
