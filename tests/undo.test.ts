import { describe, expect, it } from 'vitest'
import { undoStack } from '../src/lib/undo'

describe('undoStack', () => {
  it('goes back one change at a time, newest first', () => {
    const stack = undoStack()
    const log: string[] = []
    for (const name of ['a', 'b']) stack.add(name, () => (log.push(name), 'undone'))
    expect(stack.undoLast()?.entry.title).toBe('b')
    expect(stack.undoLast()?.entry.title).toBe('a')
    expect(stack.undoLast()).toBeUndefined()
    expect(log).toEqual(['b', 'a'])
  })

  it('undoes each change once, from the message or the shortcut', () => {
    const stack = undoStack()
    let runs = 0
    const entry = stack.add('a', () => (runs++, 'undone'))
    expect(entry.run()).toBe('undone')
    expect(entry.run()).toBe('gone')
    expect(stack.undoLast()).toBeUndefined()
    expect(runs).toBe(1)
  })

  it('skips tasks that are gone, but stops at one that changed since', () => {
    const stack = undoStack()
    stack.add('old', () => 'undone')
    stack.add('changed', () => 'changed')
    stack.add('gone', () => 'gone')
    expect(stack.undoLast()).toMatchObject({ entry: { title: 'changed' }, result: 'changed' })
    expect(stack.size).toBe(1)
  })

  it('clears old actions including any retained toast callback', () => {
    const stack = undoStack()
    const old = stack.add('Old board', () => 'undone')
    expect(stack.clear()).toEqual([old])
    expect(old.run()).toBe('gone')
    const replacement = stack.add('Replacement', () => 'undone')
    expect(stack.undoLast()?.entry).toBe(replacement)
    expect(stack.undoLast()).toBeUndefined()
  })

  it('forgets failed changes and the oldest past the limit', () => {
    const stack = undoStack(2)
    stack.add('a', () => 'undone')
    stack.add('b', () => 'undone')
    const c = stack.add('c', () => 'undone')
    expect(stack.size).toBe(2)
    c.forget()
    expect(stack.undoLast()?.entry.title).toBe('b')
    expect(stack.undoLast()).toBeUndefined()
  })
})
