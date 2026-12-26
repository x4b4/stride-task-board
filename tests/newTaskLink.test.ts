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

  it('recognizes a webpage shared as a title and URL on separate lines', () => {
    const link = 'https://example.com/a?b=1&c=2#map'
    expect(shared({ text: 'Best hikes\r\n\r\n' + link })).toEqual({ title: 'Best hikes', description: link })
    expect(shared({ text: 'Milk\nEggs\n' + link })).toEqual({ list: 'Milk\nEggs\n' + link })
    expect(shared({ text: '- Milk\n' + link })).toEqual({ list: '- Milk\n' + link })
    expect(shared({ text: 'https://example.com\n' + link })).toEqual({ list: 'https://example.com\n' + link })
  })

  it('strips only the trailing copy of the shared URL, retaining other text', () => {
    const link = 'https://example.com/hike'
    expect(shared({ title: 'Hikes', text: link + '-map ' + link, url: link })).toEqual({ title: 'Hikes', description: link + '-map\n' + link })
    expect(shared({ title: 'Hikes', text: 'Before ' + link + ' after', url: link })).toEqual({ title: 'Hikes', description: 'Before ' + link + ' after\n' + link })
  })

  it('keeps the complete source URL inside the note limit', () => {
    const url = 'https://example.com/hike?day=3#trail'
    for (const parts of [
      { title: 'Hikes', text: 'description '.repeat(600), url },
      { text: 'description '.repeat(600) + url },
      { title: 'long title '.repeat(600), text: 'Details', url },
    ]) {
      const result = shared(parts)
      expect(result.title!.length).toBeLessThanOrEqual(200)
      expect(result.description!.length).toBeLessThanOrEqual(4950)
      expect(result.description).toMatch(/description|long title/)
      expect(result.description?.endsWith(url)).toBe(true)
    }
  })

  it('fits what a task can hold', () => {
    const long = shared({ text: 'word '.repeat(4000) })
    expect(long.title!.length).toBeLessThanOrEqual(200)
    expect(long.description!.length).toBeLessThanOrEqual(4950)
    expect(shared({ text: 'x'.repeat(199) + '😀' }).title).toBe('x'.repeat(199))
    expect(shared({ text: `${'x'.repeat(250)} https://example.com` }).description).toBe(`${'x'.repeat(250)}\nhttps://example.com`)
  })
})
