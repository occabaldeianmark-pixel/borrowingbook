import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// LOCAL DEVELOPMENT
// Put this whole project folder inside XAMPP's htdocs, for example:
//   C:\xampp\htdocs\librolink
// While "npm run dev" runs, any request to /api/... is forwarded to
//   http://localhost/<project-folder>/api/...
// so React always uses the same relative path: fetch('/api/books.php').
// The folder name is detected automatically.
const projectFolder = path.basename(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
)

export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    proxy: {
      '/api': {
        target: process.env.API_TARGET || 'http://localhost',
        changeOrigin: true,
        rewrite: (p) => `/${projectFolder}${p}`,
      },
    },
  },
})
