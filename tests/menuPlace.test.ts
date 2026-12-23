import { describe, expect, it } from 'vitest'
import { placeMenu } from '../src/lib/menuPlace'

const menu = { width: 200, height: 300 }
const screen = { width: 1000, height: 600 }

describe('placeMenu', () => {
  it('opens at the pointer when there is room', () => expect(placeMenu({ x: 100, y: 50 }, menu, screen)).toEqual({ left: 100, top: 50 }))
  it('flips left near the right edge', () => expect(placeMenu({ x: 950, y: 50 }, menu, screen)).toEqual({ left: 750, top: 50 }))
  it('slides up near the bottom', () => expect(placeMenu({ x: 100, y: 590 }, menu, screen)).toEqual({ left: 100, top: 292 }))
  it('stays on a screen smaller than itself', () => expect(placeMenu({ x: 150, y: 100 }, menu, { width: 180, height: 200 })).toEqual({ left: 8, top: 8 }))
})
