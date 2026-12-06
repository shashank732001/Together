import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The pages are lazy-loaded, so without this the big Firebase file and the home-page code only start
// downloading after React has loaded and run. Preloading them from the HTML fetches everything at once.
const preloadPageChunks = () => ({
  name: 'preload-page-chunks',
  transformIndexHtml(html, { bundle }) {
    if (!bundle) return html // dev server: nothing to preload
    const files = Object.values(bundle).filter((c) => c.type === 'chunk' && ['firebase', 'App'].includes(c.name)).map((c) => c.fileName)
    console.assert(files.length === 2, 'expected the firebase and App chunks to preload')
    return html.replace('</head>', files.map((f) => `    <link rel="modulepreload" crossorigin href="/${f}">\n`).join('') + '  </head>')
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), preloadPageChunks()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries change rarely, so they get their own long-cached files; a site update only re-downloads our code.
        codeSplitting: {
          groups: [
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
})
