/**
 * A line of text over the viewport while a scene loads, and the message a failed load
 * leaves there — with its own "retry", for when the engine could not draw anything for the
 * page to draw over.
 */

export class StatusOverlay {
  private readonly element: HTMLDivElement
  private readonly text: HTMLSpanElement
  private readonly retry: HTMLButtonElement
  private onRetry: (() => void) | null = null

  constructor(viewport: HTMLElement) {
    this.element = document.createElement('div')
    this.element.className = 'RoboSim-sim-status'
    this.element.hidden = true
    this.text = document.createElement('span')
    this.text.className = 'RoboSim-sim-status-text'
    this.retry = document.createElement('button')
    this.retry.type = 'button'
    this.retry.className = 'RoboSim-sim-retry'
    this.retry.textContent = '重试'
    this.retry.hidden = true
    this.retry.addEventListener('click', () => this.onRetry?.())
    this.element.append(this.text, this.retry)
    viewport.append(this.element)
  }

  /** What the retry button asks for: the host re-runs the last load. */
  setRetry(action: () => void): void {
    this.onRetry = action
  }

  show(message: string): void {
    this.text.textContent = message
    this.element.classList.remove('is-failed')
    this.retry.hidden = true
    this.element.hidden = false
  }

  failed(title: string, reason: string): void {
    this.text.textContent = `${title}。${reason}`
    this.element.classList.add('is-failed')
    this.retry.hidden = this.onRetry === null
    this.element.hidden = false
  }

  hide(): void {
    this.element.hidden = true
  }
}
