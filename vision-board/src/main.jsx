import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// No router: one extra page, picked by path. vercel.json rewrites every path to index.html.
// Each page is its own file, so visitors only download the page they open.
const isChristmas = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/christmas'
const Page = lazy(() => (isChristmas ? import('./Christmas.jsx') : import('./App.jsx')))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<div className="min-h-screen bg-[#020617] flex items-center justify-center"><img src="/favicon.svg" alt="" width="56" height="56" className="w-14 h-14 rounded-2xl opacity-80 animate-pulse" /></div>}>
      <Page />
    </Suspense>
  </StrictMode>,
)
