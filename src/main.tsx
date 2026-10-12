import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// CSS chung phải import TRƯỚC App để CSS của từng component được ghi đè lên nó
import './styles/index.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
