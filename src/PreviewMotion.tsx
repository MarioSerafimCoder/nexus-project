import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { TargetGuide } from './TargetGuide.tsx'
import { isReducedMotion as reducedMotion, listenForGestureInterruption } from './motion.ts'
import './preview-motion.css'

type Drop = (x: number, y: number) => boolean
type Props = {
  sourceSelector: string
  label: string
  playable: boolean
  onConfirm: (keyboard: boolean) => void
  onClose: () => void
  onDrop?: Drop
  dropAnyDirection?: boolean
  protectActivePointer?: boolean
  showClose?: boolean
  onDragChange?: (active: boolean) => void
  targetSelectors?: string[]
  children: ReactNode
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function angleOf(element: HTMLElement) {
  const transform = getComputedStyle(element).transform
  if (transform === 'none') return 0
  const matrix = new DOMMatrixReadOnly(transform)
  return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI
}

function sourceTransform(source: HTMLElement | null, destination: DOMRect) {
  if (!source) return 'translate3d(0, 20px, 0) scale(.94)'
  const rect = source.getBoundingClientRect()
  if (!rect.width || !rect.height) return 'translate3d(0, 20px, 0) scale(.94)'
  const x = rect.left + rect.width / 2 - destination.left - destination.width / 2
  const y = rect.top + rect.height / 2 - destination.top - destination.height / 2
  return `translate3d(${x}px, ${y}px, 0) rotate(${angleOf(source)}deg) scale(${rect.width / destination.width}, ${rect.height / destination.height})`
}

export function PreviewMotion({ sourceSelector, label, playable, onConfirm, onClose, onDrop, dropAnyDirection, protectActivePointer = false, showClose = false, onDragChange, targetSelectors, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLButtonElement>(null)
  const animation = useRef<Animation | null>(null)
  const gesture = useRef<{ x: number; y: number; id: number; base: DOMRect; transform: string; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const closing = useRef(false)
  const [dragging, setDragging] = useState(false)
  const findSource = () => document.querySelector<HTMLElement>(sourceSelector)

  useEffect(() => {
    if (!protectActivePointer) return
    return listenForGestureInterruption(() => {
      const start = gesture.current
      const button = card.current
      if (!start || !button) return
      gesture.current = null
      suppressClick.current = true
      setDragging(false)
      onDragChange?.(false)
      if (button.hasPointerCapture(start.id)) button.releasePointerCapture(start.id)
      button.style.transform = ''
      button.style.removeProperty('--drag-shadow')
    })
  }, [protectActivePointer, onDragChange])

  useLayoutEffect(() => {
    const modal = dialog.current
    const button = card.current
    if (!modal || !button) return
    if (!modal.open) modal.showModal()
    if (!reducedMotion()) {
      const start = sourceTransform(findSource(), button.getBoundingClientRect())
      const enter = button.animate([
        { transform: start, opacity: .88 },
        { transform: 'translate3d(0, -2px, 0) scale(1)', opacity: 1, offset: .82 },
        { transform: 'none', opacity: 1 },
      ], { duration: 560, easing: 'cubic-bezier(.32,.12,.24,1)', fill: 'both' })
      animation.current = enter
      void enter.finished.then(() => {
        if (animation.current !== enter) return
        enter.cancel()
        animation.current = null
      }).catch(() => {})
    }
    return () => {
      animation.current?.cancel()
      animation.current = null
      if (modal.open) modal.close()
    }
  }, [sourceSelector])

  function stopAtCurrent() {
    const button = card.current
    if (!button) return
    const current = getComputedStyle(button).transform
    animation.current?.cancel()
    animation.current = null
    button.style.transform = current === 'none' ? '' : current
  }

  function dismiss() {
    if (closing.current) return
    closing.current = true
    onDragChange?.(false)
    const button = card.current
    const modal = dialog.current
    if (!button || !modal || reducedMotion()) {
      modal?.close()
      findSource()?.focus({ preventScroll: true })
      onClose()
      return
    }
    stopAtCurrent()
    const current = getComputedStyle(button).transform
    const previous = button.style.transform
    button.style.transform = ''
    const destination = button.getBoundingClientRect()
    button.style.transform = previous
    modal.classList.add('motion-closing')
    const exit = button.animate([
      { transform: current === 'none' ? 'none' : current, opacity: 1 },
      { transform: sourceTransform(findSource(), destination), opacity: .7 },
    ], { duration: 440, easing: 'cubic-bezier(.35,0,.25,1)', fill: 'both' })
    animation.current = exit
    void exit.finished.then(() => {
      modal.close()
      findSource()?.focus({ preventScroll: true })
      onClose()
    }).catch(() => {})
  }

  function settle() {
    const button = card.current
    if (!button) return
    const current = getComputedStyle(button).transform
    button.style.transform = ''
    button.style.removeProperty('--drag-shadow')
    animation.current?.cancel()
    if (reducedMotion()) return
    animation.current = button.animate([
      { transform: current === 'none' ? 'none' : current }, { transform: 'none' },
    ], { duration: 360, easing: 'cubic-bezier(.22,.65,.25,1)' })
    void animation.current.finished.catch(() => {})
  }

  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || closing.current) return
    if (protectActivePointer && gesture.current) return
    stopAtCurrent()
    const transform = event.currentTarget.style.transform
    gesture.current = {
      x: event.clientX, y: event.clientY, id: event.pointerId,
      base: event.currentTarget.getBoundingClientRect(), transform, moved: false,
    }
    suppressClick.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    const distance = Math.hypot(dx, dy)
    if (distance < 8 && !start.moved) return
    if (!start.moved) { start.moved = true; setDragging(true); onDragChange?.(true) }
    suppressClick.current = true
    const scale = 1 - Math.min(.12, distance / 1000)
    const rotation = clamp(dx * .025 + dy * .009, -5, 5)
    const radians = Math.abs(rotation) * Math.PI / 180
    const halfW = (start.base.width * Math.cos(radians) + start.base.height * Math.sin(radians)) * scale / 2
    const halfH = (start.base.height * Math.cos(radians) + start.base.width * Math.sin(radians)) * scale / 2
    const centerX = start.base.left + start.base.width / 2
    const centerY = start.base.top + start.base.height / 2
    const x = clamp(centerX + dx, halfW + 6, window.innerWidth - halfW - 6) - centerX
    const y = clamp(centerY + dy, halfH + 6, window.innerHeight - halfH - 6) - centerY
    event.currentTarget.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rotation}deg) scale(${scale}) ${start.transform}`
    event.currentTarget.style.setProperty('--drag-shadow', String(Math.min(1, distance / 160)))
  }

  function pointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (protectActivePointer && (!start || start.id !== event.pointerId)) return
    gesture.current = null
    setDragging(false)
    onDragChange?.(false)
    if (!start || start.id !== event.pointerId || !start.moved) return
    const dy = event.clientY - start.y
    if ((dy < -35 || dropAnyDirection) && playable && onDrop?.(event.clientX, event.clientY)) return
    if (dy > 68 || dy < -35 || Math.abs(event.clientX - start.x) > 75) dismiss()
    else settle()
  }

  function pointerCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    if (protectActivePointer && gesture.current?.id !== event.pointerId) return
    gesture.current = null
    suppressClick.current = true
    setDragging(false)
    onDragChange?.(false)
    settle()
  }

  return (
    <dialog ref={dialog} className="card-preview-layer motion-preview" aria-label={label}
      onCancel={(event) => { event.preventDefault(); dismiss() }}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss() }}>
      <button type="button" ref={card} className={`card-preview ${playable ? 'playable' : 'blocked'}${dragging ? ' dragging' : ''}`}
        aria-label={label} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
        onPointerCancel={pointerCancel}
        onLostPointerCapture={protectActivePointer ? pointerCancel : undefined}
        onClick={(event) => {
          if (event.detail === 0 || !suppressClick.current) {
            if (playable) onConfirm(event.detail === 0)
            else dismiss()
          }
          suppressClick.current = false
        }}>
        {children}
      </button>
      {showClose && <button type="button" className="motion-preview-close" onClick={dismiss}><span aria-hidden="true">×</span> Fechar</button>}
      {dragging && targetSelectors?.length ? <TargetGuide sourceSelector={sourceSelector} targetSelectors={targetSelectors} /> : null}
    </dialog>
  )
}

type HandDragOptions = {
  enabled: boolean
  protectActivePointer?: boolean
  onTap: () => void
  onDrop?: Drop
  onDragChange?: (active: boolean) => void
}

// Bind these handlers to a hand card to support both tapping and dragging it.
export function useHandCardDrag({ enabled, protectActivePointer = false, onTap, onDrop, onDragChange }: HandDragOptions) {
  const gesture = useRef<{ x: number; y: number; id: number; source: HTMLButtonElement; rect: DOMRect; angle: number;
    moved: boolean; canScrollHorizontally: boolean } | null>(null)
  const ghost = useRef<{ layer: HTMLDivElement; card: HTMLElement; animation: Animation | null; source: HTMLButtonElement; visibility: string } | null>(null)
  const suppressClick = useRef(false)
  const stopListening = useRef<(() => void) | null>(null)

  function clearGhost() {
    const current = ghost.current
    if (!current) return
    current.animation?.cancel()
    current.layer.remove()
    current.source.style.visibility = current.visibility
    ghost.current = null
  }

  function clearGesture() {
    gesture.current = null
    stopListening.current?.()
    stopListening.current = null
  }

  useEffect(() => () => {
    stopListening.current?.()
    const current = ghost.current
    if (!current) return
    current.animation?.cancel()
    current.layer.remove()
    current.source.style.visibility = current.visibility
    ghost.current = null
  }, [])

  function returnGhost() {
    const current = ghost.current
    if (!current) return
    if (reducedMotion()) { clearGhost(); return }
    const transform = getComputedStyle(current.card).transform
    const angle = angleOf(current.source)
    const animation = current.card.animate([
      { transform }, { transform: `rotate(${angle}deg) scale(1)` },
    ], { duration: 380, easing: 'cubic-bezier(.22,.65,.25,1)', fill: 'both' })
    current.animation = animation
    void animation.finished.then(() => { if (ghost.current === current) clearGhost() }).catch(() => {})
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return
    if (protectActivePointer && gesture.current) return
    clearGhost()
    suppressClick.current = false
    const source = event.currentTarget
    const hand = source.parentElement
    const canScrollHorizontally = event.pointerType === 'touch' && Boolean(hand && hand.scrollWidth > hand.clientWidth) &&
      getComputedStyle(source).touchAction === 'pan-x'
    gesture.current = {
      x: event.clientX, y: event.clientY, id: event.pointerId, source,
      rect: source.getBoundingClientRect(), angle: angleOf(source), moved: false, canScrollHorizontally,
    }
    if (enabled) source.setPointerCapture(event.pointerId)
    if (enabled && protectActivePointer) {
      stopListening.current?.()
      stopListening.current = listenForGestureInterruption(() => {
        const start = gesture.current
        if (!start) return
        clearGesture()
        suppressClick.current = true
        if (start.source.hasPointerCapture(start.id)) start.source.releasePointerCapture(start.id)
        if (start.moved) onDragChange?.(false)
        clearGhost()
      })
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    const distance = Math.hypot(dx, dy)
    if (!start.moved && distance < 10) return
    suppressClick.current = true
    if (!enabled) return
    if (!start.moved) {
      // The browser can deliver a move before committing to a native scroll.
      if (start.canScrollHorizontally && Math.abs(dx) >= Math.abs(dy)) return
      start.moved = true
      onDragChange?.(true)
      const layer = document.createElement('div')
      layer.className = 'in-match hand-drag-layer'
      layer.setAttribute('aria-hidden', 'true')
      const card = start.source.cloneNode(true) as HTMLElement
      card.classList.add('hand-drag-ghost')
      card.removeAttribute('data-draw-hand')
      card.removeAttribute('data-hand-drag')
      card.inert = true
      const width = start.source.offsetWidth
      const height = start.source.offsetHeight
      Object.assign(card.style, {
        left: `${start.rect.left + start.rect.width / 2 - width / 2}px`,
        top: `${start.rect.top + start.rect.height / 2 - height / 2}px`,
        width: `${width}px`, height: `${height}px`,
      })
      layer.appendChild(card)
      document.body.appendChild(layer)
      ghost.current = { layer, card, animation: null, source: start.source, visibility: start.source.style.visibility }
      start.source.style.visibility = 'hidden'
    }
    const current = ghost.current
    if (!current) return
    const scale = 1 - Math.min(.12, distance / 1000)
    const angle = clamp(start.angle + dx * .025 + dy * .009, -7, 7)
    const radians = Math.abs(angle) * Math.PI / 180
    const halfW = (start.source.offsetWidth * Math.cos(radians) + start.source.offsetHeight * Math.sin(radians)) * scale / 2
    const halfH = (start.source.offsetHeight * Math.cos(radians) + start.source.offsetWidth * Math.sin(radians)) * scale / 2
    const centerX = start.rect.left + start.rect.width / 2
    const centerY = start.rect.top + start.rect.height / 2
    const x = clamp(centerX + dx, halfW + 5, window.innerWidth - halfW - 5) - centerX
    const y = clamp(centerY + dy, halfH + 5, window.innerHeight - halfH - 5) - centerY
    current.card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg) scale(${scale})`
  }

  function onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (protectActivePointer && (!start || start.id !== event.pointerId)) return
    clearGesture()
    if (!start || start.id !== event.pointerId || !start.moved) return
    onDragChange?.(false)
    suppressClick.current = true
    if (enabled && onDrop?.(event.clientX, event.clientY)) clearGhost()
    else returnGhost()
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    if (protectActivePointer && gesture.current?.id !== event.pointerId) return
    clearGesture()
    onDragChange?.(false)
    suppressClick.current = true
    returnGhost()
  }

  return {
    'data-hand-drag': enabled || undefined,
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel,
    onLostPointerCapture: protectActivePointer ? onPointerCancel : undefined,
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0 || !suppressClick.current) onTap()
      suppressClick.current = false
    },
  }
}
