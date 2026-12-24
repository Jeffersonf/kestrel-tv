import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { themeService } from './services/themeService'

themeService.apply()
window
  .matchMedia('(prefers-color-scheme: light)')
  .addEventListener('change', () => themeService.apply())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
