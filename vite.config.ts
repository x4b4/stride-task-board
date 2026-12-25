import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Writes sw.js with the names of the files a demo board needs to open offline. */
const offline = (): Plugin => ({
  name: 'stride-offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
    const built = Object.keys(bundle)
      .filter((file) => /\.(js|css)$|-latin-wght-.*\.woff2$/.test(file) && !file.includes('supabaseApi'))
      .sort()
    // Built names change with their contents. These don't, so what's in them counts towards the version.
    const fixed = ['favicon.svg', 'site.webmanifest']
    const files = [...built, ...fixed]
    const source = read('src/sw.js')
    const version = createHash('sha256').update([source, ...built, ...fixed.map((file) => read(`public/${file}`))].join()).digest('hex').slice(0, 12)
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: source.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', JSON.stringify(version)),
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
})
