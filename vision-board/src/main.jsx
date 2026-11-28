import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Christmas from './Christmas.jsx'

// No router: one extra page, picked by path. vercel.json rewrites every path to index.html.
const Page = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/christmas' ? Christmas : App

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
