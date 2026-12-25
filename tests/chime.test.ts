import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** A stand-in for the browser's audio. `heard` holds the clock time of each note that will still sound. */
class FakeAudio {
  static last: FakeAudio
  static locked = false
  state = 'suspended'
  currentTime = 5
  destination = {}
  notes: { at: number; on: boolean; onended: (() => void) | null }[] = []
  constructor() { FakeAudio.last = this }
  resume() {
    if (FakeAudio.locked) return new Promise<void>(() => {})
    this.state = 'running'
    return Promise.resolve()
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  createGain() {
    return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }
  }
  createOscillator() {
    const note = { at: 0, on: true, onended: null, frequency: { value: 0 }, connect: (to: unknown) => to, stop() {}, start: (at: number) => { note.at = at }, disconnect: () => { note.on = false } }
    this.notes.push(note)
    return note
  }
  get heard() { return this.notes.filter((n) => n.on).map((n) => Math.round((n.at - this.currentTime) * 10) / 10) }
}
const settle = () => new Promise((done) => setImmediate(done))

let page: EventTarget
let chimeAt: typeof import('../src/lib/chime').chimeAt
beforeEach(async () => {
  vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] })
  vi.resetModules()
  page = new EventTarget()
  FakeAudio.locked = false
  vi.stubGlobal('AudioContext', FakeAudio)
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', page)
  ;({ chimeAt } = await import('../src/lib/chime'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('books the chime for when the timer ends, and rests afterwards', async () => {
  chimeAt(Date.now() + 60_000)
  await settle()
  expect(FakeAudio.last.heard).toEqual([60, 60.2, 61.1, 61.3])
  FakeAudio.last.notes.at(-1)!.onended!()
  expect(FakeAudio.last.state).toBe('suspended')
})

test('cancelling silences it, even before the audio is ready', async () => {
  const stop = chimeAt(Date.now() + 60_000)
  await settle()
  stop()
  expect(FakeAudio.last.heard).toEqual([])
  chimeAt(Date.now() + 60_000)()
  await settle()
  expect(FakeAudio.last.heard).toEqual([])
})

test('books again by the clock after the computer slept, without ringing twice', async () => {
  chimeAt(Date.now() + 60_000)
  await settle()
  vi.setSystemTime(Date.now() + 40_000)
  page.dispatchEvent(new Event('visibilitychange'))
  await settle()
  expect(FakeAudio.last.heard).toEqual([20, 20.2, 21.1, 21.3])
})

test('after a reload it waits for the first key or click', async () => {
  FakeAudio.locked = true
  chimeAt(Date.now() + 60_000)
  await settle()
  expect(FakeAudio.last.heard).toEqual([])
  FakeAudio.locked = false
  vi.setSystemTime(Date.now() + 10_000)
  page.dispatchEvent(new Event('keydown'))
  await settle()
  expect(FakeAudio.last.heard).toEqual([50, 50.2, 51.1, 51.3])
})

test('a timer that already ended, or a browser without audio, is left alone', () => {
  expect(() => chimeAt(Date.now() - 1)()).not.toThrow()
  vi.stubGlobal('AudioContext', undefined)
  expect(() => chimeAt(Date.now() + 1000)()).not.toThrow()
})
