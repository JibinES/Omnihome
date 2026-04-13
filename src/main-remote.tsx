import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import RemoteControl from './pages/RemoteControl'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RemoteControl />
  </StrictMode>,
)
