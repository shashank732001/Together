import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The pages are lazy-loaded, so without this the big Firebase file and the home-page code only start
// downloading after React has loaded and run. Preloading them from the HTML fetches everything at once.
const preloadPageChunks = () => ({
  name: 'preload-page-chunks',
  transformIndexHtml(html, { bundle }) {
    if (!bundle) return html // dev server: nothing to preload
    const chunk = (name) => Object.values(bundle).find((c) => c.type === 'chunk' && c.name === name)?.fileName
    const firebase = chunk('firebase'), app = chunk('App')
    console.assert(firebase && app, 'expected the firebase and App chunks to preload')
    // /christmas doesn't use the App chunk, so its preload is added by a script that checks the path first.
    const appPreload = `<script>if (location.pathname !== '/christmas') document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: '/${app}', crossOrigin: 'anonymous' }))</script>`
    return html.replace('</head>', `    <link rel="modulepreload" crossorigin href="/${firebase}">\n    ${appPreload}\n  </head>`)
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
