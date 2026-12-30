import { useLayoutEffect, useRef } from 'react'
import type { Draw } from './game/draw-feedback.ts'

export function DrawMotion({ cards, onComplete }: { cards: Draw[]; onComplete: () => void }) {
  const layer = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = layer.current
    if (!root) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onComplete()
      return
    }

    let active = true
    const animations: Animation[] = []
    const targets: HTMLElement[] = []
    const flights: HTMLElement[] = []
    const order = { player: 0, opponent: 0 }

    for (const { side, index } of cards) {
      const deck = document.querySelector<HTMLElement>(`[data-draw-deck="${side}"]`)
      const target = document.querySelector<HTMLElement>(`[data-draw-hand="${side}-${index}"]`)
      if (!deck || !target) continue
      const from = deck.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      const width = target.offsetWidth
      const height = target.offsetHeight
      if (!width || !height) continue

      const flight = target.cloneNode(true) as HTMLElement
      flight.removeAttribute('data-draw-pending')
      flight.removeAttribute('data-draw-hand')
      flight.setAttribute('aria-hidden', 'true')
      flight.inert = true
      flight.classList.add('draw-flight')
      Object.assign(flight.style, { width: `${width}px`, height: `${height}px`, visibility: 'visible' })
      let back: HTMLSpanElement | null = null
      if (side === 'player') {
        back = document.createElement('span')
        back.className = 'draw-card-back'
        flight.appendChild(back)
      }
      root.appendChild(flight)
      flights.push(flight)
      targets.push(target)

      const x0 = from.left + from.width / 2
      const y0 = from.top + from.height / 2
      const x1 = to.left + to.width / 2
      const y1 = to.top + to.height / 2
      const midX = Math.max(width / 2 + 6, Math.min(innerWidth - width / 2 - 6, (x0 + x1) / 2))
      const midY = Math.max(height / 2 + 6, Math.min(innerHeight - height / 2 - 6, (y0 + y1) / 2 - 40))
      const computedTransform = getComputedStyle(target).transform
      const matrix = computedTransform === 'none' ? null : new DOMMatrixReadOnly(computedTransform)
      const angle = matrix ? Math.atan2(matrix.b, matrix.a) * 180 / Math.PI : 0
      const transform = (x: number, y: number, sx: number, sy: number, rotation: number) =>
        `translate(${x - width / 2}px, ${y - height / 2}px) rotate(${rotation}deg) scale(${sx}, ${sy})`
      const flipX = x0 + (midX - x0) * .8
      const flipY = y0 + (midY - y0) * .8
      const delay = order[side]++ * 105
      const timing = { duration: 430, delay, easing: 'cubic-bezier(.22,.7,.24,1)', fill: 'both' as const }
      const animation = flight.animate([
        { transform: transform(x0, y0, from.width / width, from.height / height, side === 'player' ? -12 : 12), opacity: .8 },
        ...(back ? [{ transform: transform(flipX, flipY, .04, .72, -7), opacity: 1, offset: .29 },
          { transform: transform(flipX, flipY, .04, .72, -7), opacity: 1, offset: .31 }] : []),
        { transform: transform(midX, midY, .82, .82, side === 'player' ? -5 : 5), opacity: 1, offset: .52 },
        { transform: transform(x1, y1, 1, 1, angle), opacity: 1 },
      ], timing)
      if (back) animations.push(back.animate([
        { opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0, offset: .31 }, { opacity: 0 },
      ], timing))
      animations.push(animation)
      void animation.finished.then(() => {
        if (!active) return
        target.style.visibility = 'visible'
        flight.remove()
      }).catch(() => {})
    }

    void Promise.all(animations.map((animation) => animation.finished)).then(() => {
      if (active) onComplete()
    }).catch(() => {})

    return () => {
      active = false
      animations.forEach((animation) => animation.cancel())
      flights.forEach((flight) => flight.remove())
      targets.forEach((target) => { target.style.visibility = '' })
    }
  }, [cards, onComplete])

  return <div className="draw-layer" ref={layer} aria-hidden="true" />
}
