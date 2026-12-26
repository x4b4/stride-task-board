import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { buildManifest } from './build/manifest.ts'

/** Writes sw.js with the names of the files a demo board needs to open offline. */
const offline = (): Plugin => {
  let configured = false
  return {
    name: 'stride-offline',
    apply: 'build',
    configResolved(config) {
      configured = Boolean(config.env.VITE_SUPABASE_URL && config.env.VITE_SUPABASE_ANON_KEY)
    },
    generateBundle(_, bundle) {
      const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
      const built = Object.keys(bundle)
        .filter((file) => /\.(js|css)$|-latin-wght-.*\.woff2$/.test(file) && !file.includes('supabaseApi'))
        .sort()
      // Built names change with their contents. These don't, so what's in them counts towards the version.
      // Only a demo build installs the worker which intercepts share POSTs. A hosted
      // board must not advertise a target that could send a shared note to its server.
      const manifestText = buildManifest(read('public/site.webmanifest'), configured)
      this.emitFile({ type: 'asset', fileName: 'site.webmanifest', source: manifestText })
      const fixed = ['favicon.svg', 'site.webmanifest']
      const files = [...built, ...fixed]
      const source = read('src/sw.js')
      const version = createHash('sha256').update([source, ...built, read('public/favicon.svg'), manifestText].join()).digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', JSON.stringify(version)),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
})
