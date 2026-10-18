import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Nạp Tailwind (cấu hình ở tailwind.config.ts) trước App
import './styles/index.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
