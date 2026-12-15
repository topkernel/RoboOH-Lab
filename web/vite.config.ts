import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Two entry pages: the bench app, and the Sim Host it embeds in an iframe. Both are built into
// dist/, which the backend serves (single port); in development Vite proxies the backend's
// routes so the app talks to 127.0.0.1:8000 as if it were same-origin. The built-in scene
// bundles are the exception: `pnpm sim:builtins` writes them into public/sim, and from there
// they are served as static files, so the viewport also runs with no backend at all.
//
// No base is set: in development the site is at the root. The production build (`build` in
// package.json) passes `--base ./`, so that everything in dist/ is addressed relative to the page
// and the site opens under whatever path a host puts it at.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: { app: 'index.html', 'sim-host': 'sim-host.html' },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
      // A regexp key: a plain '/sim' would also catch this project's own /sim-host.html.
      '^/sim/': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
        // A bundle that is here is served from here; only what is not goes on to the backend.
        bypass: (request) => {
          const path = request.url?.split('?')[0] ?? ''
          return existsSync(join(__dirname, 'public', path)) ? request.url : undefined
        },
      },
      '/ws': { target: 'ws://127.0.0.1:8000', ws: true, changeOrigin: false },
    },
  },
})
