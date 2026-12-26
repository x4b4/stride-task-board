import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildManifest } from '../build/manifest'

const source = readFileSync(new URL('../public/site.webmanifest', import.meta.url), 'utf8')

describe('install manifest', () => {
  it('only advertises POST sharing in a demo build with a worker', () => {
    expect(JSON.parse(source)).not.toHaveProperty('share_target')
    const demo = JSON.parse(buildManifest(source, false))
    expect(demo.share_target).toEqual({
      action: 'share', method: 'POST', enctype: 'multipart/form-data',
      params: { title: 'title', text: 'text', url: 'url' },
    })
    const hosted = JSON.parse(buildManifest(JSON.stringify(demo), true))
    expect(hosted).not.toHaveProperty('share_target')
    expect(hosted.shortcuts).toEqual(demo.shortcuts)
    expect(hosted.icons).toEqual(demo.icons)
  })
})
