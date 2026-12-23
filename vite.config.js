import { defineConfig } from 'vite'

// One HTML entry per world so each page loads only its own code.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        plain: 'plain/index.html',
        tranquil: 'tranquil/index.html',
        groovy: 'groovy/index.html',
      },
    },
  },
})
