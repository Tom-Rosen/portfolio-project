import { readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

// One HTML entry per world, and per project page in Plain, so each page loads only its own code.
const plain = readdirSync('plain', { recursive: true }).filter((f) => f.endsWith('index.html')).map((f) => `plain/${f}`)

export default defineConfig({
  build: {
    rollupOptions: {
      input: ['index.html', ...plain, 'tranquil/index.html', 'groovy/index.html'],
    },
  },
})
