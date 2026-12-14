/**
 * Entry of the workbench app (`index.html`). One bench exists so far, the simulation bench; the
 * other four are named in its top bar so that the steps can be seen from the start, and marked
 * as not begun.
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app.css'
import { SimBench } from './SimBench'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SimBench />
  </StrictMode>,
)
