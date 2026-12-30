import { useLayoutEffect, useRef } from 'react'
import { cardText, getCard } from './game/cards.ts'
import type { Draw } from './game/draw-feedback.ts'

function transform(x: number, y: number, width: number, height: number, sx: number, sy: number, angle: number) {
  return `translate(${x - width / 2}px, ${y - height / 2}px) rotate(${angle}deg) scale(${sx}, ${sy})`
}

export function DrawMotion({ cards, hand, onComplete }: { cards: Draw[]; hand: string[]; onComplete: () => void }) {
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
    const opening = cards.some((card) => card.side === 'player') && cards.some((card) => card.side === 'opponent')

    for (const { side, index } of cards) {
      const deck = document.querySelector<HTMLElement>(`[data-draw-deck="${side}"]`)
      const target = document.querySelector<HTMLElement>(`[data-draw-hand="${side}-${index}"]`)
      if (!deck || !target) continue
      const from = deck.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      const targetWidth = target.offsetWidth
      const targetHeight = target.offsetHeight
      if (!targetWidth || !targetHeight) continue

      const showcase = side === 'player' && !opening && Boolean(hand[index])
      const width = showcase ? Math.min(250, Math.max(142, innerWidth * .48), (innerHeight - 28) / 1.42, innerWidth - 24) : targetWidth
      const height = showcase ? width * 1.42 : targetHeight
      const flight = target.cloneNode(true) as HTMLElement
      flight.removeAttribute('data-draw-pending')
      flight.removeAttribute('data-draw-hand')
      flight.setAttribute('aria-hidden', 'true')
      flight.inert = true
      flight.classList.add('draw-flight')
      if (showcase) flight.classList.add('draw-showcase')
      Object.assign(flight.style, { width: `${width}px`, height: `${height}px`, visibility: 'visible' })
      let back: HTMLSpanElement | null = null
      if (side === 'player') {
        back = document.createElement('span')
        back.className = 'draw-card-back'
        flight.appendChild(back)
      }
      let reading: HTMLSpanElement | null = null
      if (showcase) {
        const copy = flight.querySelector('.hand-copy')
        if (copy) {
          reading = document.createElement('span')
          reading.className = 'draw-reading'
          reading.textContent = cardText(getCard(hand[index]!))
          copy.querySelector('strong')?.after(reading)
        }
      }
      root.appendChild(flight)
      flights.push(flight)
      targets.push(target)

      const x0 = from.left + from.width / 2
      const y0 = from.top + from.height / 2
      const x1 = to.left + to.width / 2
      const y1 = to.top + to.height / 2
      const computedTransform = getComputedStyle(target).transform
      const matrix = computedTransform === 'none' ? null : new DOMMatrixReadOnly(computedTransform)
      const angle = matrix ? Math.atan2(matrix.b, matrix.a) * 180 / Math.PI : 0
      const t = (x: number, y: number, sx: number, sy: number, rotation: number) => transform(x, y, width, height, sx, sy, rotation)
      const start = t(x0, y0, from.width / width, from.height / height, side === 'player' ? -12 : 12)
      const finish = t(x1, y1, targetWidth / width, targetHeight / height, angle)
      const number = order[side]++
      const duration = showcase ? 1120 : 440
      const delay = number * (showcase ? 1120 : 100)
      const timing = { duration, delay, easing: 'linear', fill: 'both' as const }
      let frames: Keyframe[]
      if (showcase) {
        const hx = innerWidth - width / 2 - Math.max(10, Math.min(30, innerWidth * .025))
        const hy = Math.max(height / 2 + 10, Math.min(innerHeight - height / 2 - 10, innerHeight * .43))
        const fx = x0 + (hx - x0) * .45
        const fy = y0 + (hy - y0) * .45 - 12
        frames = [
          { transform: start, opacity: .9, easing: 'cubic-bezier(.15,.65,.25,1)' },
          { transform: t(fx, fy, .025, .57, -7), offset: .12 },
          { transform: t(fx, fy, .025, .57, -7), offset: .14, easing: 'cubic-bezier(.16,.75,.22,1)' },
          { transform: t(hx, hy, 1, 1, 0), offset: .34 },
          { transform: t(hx, hy, 1, 1, 0), offset: .70, easing: 'cubic-bezier(.18,.72,.24,1)' },
          { transform: t(hx + (x1 - hx) * .55, hy + (y1 - hy) * .55 - 18, .55 + .45 * targetWidth / width, .55 + .45 * targetHeight / height, angle * .55), offset: .84 },
          { transform: finish },
        ]
      } else {
        const mx = Math.max(width / 2 + 5, Math.min(innerWidth - width / 2 - 5, (x0 + x1) / 2))
        const my = Math.max(height / 2 + 5, Math.min(innerHeight - height / 2 - 5, (y0 + y1) / 2 - 30))
        frames = [
          { transform: start, opacity: .85, easing: 'cubic-bezier(.2,.7,.25,1)' },
          ...(back ? [
            { transform: t(x0 + (mx - x0) * .8, y0 + (my - y0) * .8, .04, .72, -7), offset: .26 },
            { transform: t(x0 + (mx - x0) * .8, y0 + (my - y0) * .8, .04, .72, -7), offset: .28 },
          ] : []),
          { transform: t(mx, my, .85, .85, side === 'player' ? -5 : 5), offset: .53, easing: 'cubic-bezier(.18,.72,.24,1)' },
          { transform: finish },
        ]
      }
      const animation = flight.animate(frames, timing)
      if (back) {
        const flip = showcase ? .13 : .27
        animations.push(back.animate([{ opacity: 1 }, { opacity: 1, offset: flip }, { opacity: 0, offset: flip + .01 }, { opacity: 0 }], timing))
      }
      if (reading) {
        const readingHeight = `${reading.scrollHeight}px`
        animations.push(reading.animate([
          { height: '0px', opacity: 0 }, { height: '0px', opacity: 0, offset: .16 },
          { height: readingHeight, opacity: 1, offset: .34 }, { height: readingHeight, opacity: 1, offset: .70 },
          { height: '0px', opacity: 0, offset: .93 }, { height: '0px', opacity: 0 },
        ], timing))
      }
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
  }, [cards, hand, onComplete])

  return <div className="draw-layer" ref={layer} aria-hidden="true" />
}
