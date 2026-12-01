import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      preserveEntrySignatures: 'exports-only',
      input: {
        index: 'index.html',
        spreadsheet: 'src/importers/spreadsheet.ts',
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/katex') && !id.endsWith('.css')) {
            return 'katex'
          }
          if (id.includes('node_modules/xlsx')) {
            return 'xlsx'
          }
        },
      },
    },
  },
})
