/**
 * Entry of the bench app (`index.html`): the shell around the benches. One bench exists so far,
 * the simulation bench; the others are named in the navigation so that the steps can be seen
 * from the start, and marked as not begun.
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app.css'
import { SimBench } from './SimBench'

const steps = [
  ['仿真台', '先有一个能动起来的机器人'],
  ['采集台', '做示范，攒数据'],
  ['训练台', '让模型从数据里学'],
  ['评测台', '看它学得怎么样'],
  ['部署台', '把模型放到板子上'],
]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <header className="app-header">
      <span className="app-brand">RoboOH-Lab</span>
      <nav aria-label="四步流程">
        <ol className="app-nav">
          {steps.map(([name, what], k) => (
            <li key={name} className={k === 0 ? 'is-here' : 'is-locked'} title={what}>
              {k + 1} {name}
            </li>
          ))}
        </ol>
      </nav>
    </header>
    <SimBench />
    <footer className="app-footer">
      仿真在浏览器里实时运行；画面里正在发生的事，点「看内部」可以一直看到它的数字和代码。
    </footer>
  </StrictMode>,
)
