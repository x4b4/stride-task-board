import { describe, expect, it } from 'vitest'
import { isNewTaskHash, readNewTask } from '../src/lib/newTaskLink'

const shared = (parts: Record<string, string>) => readNewTask(`#new?${new URLSearchParams(parts)}`)

describe('a new task from the address', () => {
  it('leaves other addresses alone', () => {
    expect(['#new', '#new?title=a'].every(isNewTaskHash)).toBe(true)
    expect(['', '#news', '#task=1', '#add=x'].some(isNewTaskHash)).toBe(false)
    expect(readNewTask('#new')).toEqual({ title: '', description: '' })
  })

  it('makes one task of a page, wherever the app put its link', () => {
    const page = { title: 'Best hikes', description: 'https://example.com/a?b=1&c=2' }
    expect(shared({ title: 'Best hikes', url: page.description })).toEqual(page)
    expect(shared({ title: 'Best hikes', text: page.description })).toEqual(page)
    expect(shared({ text: `Best hikes ${page.description}` })).toEqual(page)
    expect(shared({ title: 'Best hikes', text: `Best hikes ${page.description}` })).toEqual(page)
    expect(shared({ url: page.description })).toEqual({ title: page.description, description: '' })
    expect(shared({ title: 'Best hikes', text: 'Ask Mia first' }).description).toBe('Ask Mia first')
  })

  it('offers several lines as a list, and keeps a titled note whole', () => {
    expect(shared({ text: 'Milk\r\nEggs' })).toEqual({ list: 'Milk\nEggs' })
    expect(shared({ title: 'Shopping', text: 'Milk\nEggs' })).toEqual({ title: 'Shopping', description: 'Milk\nEggs' })
  })

  it('fits what a task can hold', () => {
    const long = shared({ text: 'word '.repeat(4000) })
    expect(long.title!.length).toBeLessThanOrEqual(200)
    expect(long.description!.length).toBeLessThanOrEqual(4950)
    expect(shared({ text: `${'x'.repeat(250)} https://example.com` }).description).toBe(`${'x'.repeat(250)}\nhttps://example.com`)
  })
})
