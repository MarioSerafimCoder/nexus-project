import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { listenForGestureInterruption } from './motion.ts'

type Options = {
  enabled: boolean
  onStart: (slot: number) => void
  onDrop: (slot: number, x: number, y: number) => void
  onCancel: (slot: number) => void
}
type Gesture = { id: number; slot: number; x: number; y: number; moved: boolean; source: HTMLButtonElement; origin: { x: number; y: number } }
type Aim = { slot: number; origin: { x: number; y: number }; x: number; y: number }

// Aethra battlefield attacks share one active pointer, independently of hand drags.
export function useAttackDrag(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const gesture = useRef<Gesture | null>(null)
  const suppressedSource = useRef<HTMLButtonElement | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)

  function cancel(event?: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (!start || (event && start.id !== event.pointerId)) return
    gesture.current = null
    suppressedSource.current = start.source
    setAim(null)
    if (start.source.hasPointerCapture(start.id)) start.source.releasePointerCapture(start.id)
    if (start.moved) latest.current.onCancel(start.slot)
  }

  useEffect(() => { if (!options.enabled) cancel() }, [options.enabled])
  useEffect(() => listenForGestureInterruption(() => cancel()), [])
  useEffect(() => () => {
    const start = gesture.current
    gesture.current = null
    if (start?.source.hasPointerCapture(start.id)) start.source.releasePointerCapture(start.id)
  }, [])

  function bind(slot: number, ready: boolean) {
    return {
      'data-attack-drag': options.enabled && ready || undefined,
      'data-attack-dragging': ready && aim?.slot === slot || undefined,
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!latest.current.enabled || !ready || !event.isPrimary || event.button !== 0 || gesture.current) return
        suppressedSource.current = null
        const rect = event.currentTarget.getBoundingClientRect()
        gesture.current = { id: event.pointerId, slot, x: event.clientX, y: event.clientY, moved: false,
          source: event.currentTarget, origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } }
        event.currentTarget.setPointerCapture(event.pointerId)
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const start = gesture.current
        if (!start || start.id !== event.pointerId) return
        if (!latest.current.enabled) { cancel(event); return }
        if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) return
        if (!start.moved) { start.moved = true; latest.current.onStart(start.slot) }
        suppressedSource.current = start.source
        setAim({ slot: start.slot, origin: start.origin, x: event.clientX, y: event.clientY })
      },
      onPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const start = gesture.current
        if (!start || start.id !== event.pointerId) return
        gesture.current = null
        if (!start.moved) return
        suppressedSource.current = start.source
        setAim(null)
        if (latest.current.enabled) latest.current.onDrop(start.slot, event.clientX, event.clientY)
        else latest.current.onCancel(start.slot)
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    }
  }

  function suppressClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) return false
    if (gesture.current || suppressedSource.current === event.currentTarget) {
      event.preventDefault()
      event.stopPropagation()
      suppressedSource.current = null
      return true
    }
    return false
  }

  return { aim, bind, suppressClick }
}
