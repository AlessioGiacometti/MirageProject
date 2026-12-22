import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles.css'
import App from './App.tsx'
import { loadSite } from './data/site'

// si aspettano i contenuti, ma non più di 3 secondi: poi si parte e si aggiornano da soli
await Promise.race([loadSite().catch(() => {}), new Promise((go) => setTimeout(go, 3000))])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || undefined}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
