import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Placeholder until the bench app is built (see shared/protocol.ts for what it will say).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <h1>RoboOH-Lab</h1>
  </StrictMode>,
)
