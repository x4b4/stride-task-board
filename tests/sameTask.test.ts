import { describe, expect, it } from 'vitest'
import { sameTitles, titleKey } from '../src/lib/sameTask'
import type { Status, Task } from '../src/lib/types'

const task = (id: string, title: string, status: Status): Task => ({
  id, user_id: 'u', title, description: null, status, priority: 'normal', due_date: null, position: 1,
  created_at: '', updated_at: '', assignee_ids: [], label_ids: [], comment_count: 0,
})

describe('tasks already on the board', () => {
  it('ignores capitals, accents, spacing and punctuation, but not words', () => {
    expect(titleKey('  Book the  Café! ')).toBe(titleKey('book the cafe'))
    expect(titleKey('Follow-up call')).toBe(titleKey('Follow up call'))
    expect(titleKey('Call Sam 1')).not.toBe(titleKey('Call Sam 2'))
    expect(titleKey('予約する')).toBe('予約する')
  })
  it('keeps meaningful code punctuation and symbols distinct', () => {
    const find = sameTitles([
      task('a', 'Run C# tests', 'todo'),
      task('b', 'Review 5%', 'todo'),
      task('c', 'Update Node.js', 'todo'),
      task('d', 'Check x!=y', 'todo'),
    ])
    expect(find('run c++ tests', 'todo')).toBeUndefined()
    expect(find('run c tests', 'todo')).toBeUndefined()
    expect(find('review 5', 'todo')).toBeUndefined()
    expect(find('update node js', 'todo')).toBeUndefined()
    expect(find('check x=y', 'todo')).toBeUndefined()
    expect(find('RUN C# TESTS!', 'todo')?.id).toBe('a')
    expect(find('Update Node.js.', 'todo')?.id).toBe('c')
  })
  it('preserves meaningful combining marks outside Latin text', () => {
    const find = sameTitles([task('a', 'काम', 'todo'), task('b', 'ภาษาไทย', 'todo')])
    expect(find('कम', 'todo')).toBeUndefined()
    expect(find('काम!', 'todo')?.id).toBe('a')
    expect(titleKey('ก่า')).not.toBe(titleKey('กา'))
    expect(titleKey('Book the Cafe\u0301!')).toBe('book the cafe')
  })
  it('never matches titles with no letters or numbers', () => {
    expect(sameTitles([task('a', '🎉', 'todo')])('🔥', 'todo')).toBeUndefined()
    expect(sameTitles([task('a', '???', 'todo')])('', 'todo')).toBeUndefined()
  })
  it('counts a finished task only for one that is finished too', () => {
    const find = sameTitles([task('a', 'Water plants', 'done')])
    expect(find('Water plants', 'todo')).toBeUndefined()
    expect(find('water plants', 'done')?.id).toBe('a')
  })
  it('prefers the unfinished one', () => {
    const find = sameTitles([task('a', 'Water plants', 'done'), task('b', 'Water plants', 'in_review')])
    expect(find('Water plants', 'todo')?.id).toBe('b')
    expect(find('Water plants', 'done')?.id).toBe('b')
  })
})
