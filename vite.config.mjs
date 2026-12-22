import { defineConfig } from 'vite'
import { cpSync } from 'node:fs'
import { basename } from 'node:path'

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 750, copyPublicDir: false },
  plugins: [{
    name: 'flight-assets',
    apply: 'build',
    writeBundle({ dir }) {
      // Finder metadata and other hidden files must stay out of the published asset tree.
      cpSync('public', dir, { recursive: true, filter: source => !basename(source).startsWith('.') })
    }
  }]
})
