import { useLayoutEffect, useRef } from 'react'

export function TargetGuide({ sourceSelector, targetSelectors }: { sourceSelector: string; targetSelectors: string[] }) {
  const guide = useRef<SVGSVGElement>(null)
  const targets = targetSelectors.join(',')

  useLayoutEffect(() => {
    const svg = guide.current
    const line = svg?.querySelector('line')
    const reticle = svg?.querySelector('g')
    if (!svg || !line || !reticle || !targets) return

    function aim(x: number, y: number) {
      const source = document.querySelector(sourceSelector)?.getBoundingClientRect()
      if (!source || !svg || !line || !reticle) return
      const target = Array.from(document.querySelectorAll(targets)).map((element) => element.getBoundingClientRect())
        .find((rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
      const endX = target ? target.left + target.width / 2 : x
      const endY = target ? target.top + target.height / 2 : y
      line.setAttribute('x1', String(source.left + source.width / 2))
      line.setAttribute('y1', String(source.top + source.height / 2))
      line.setAttribute('x2', String(endX))
      line.setAttribute('y2', String(endY))
      reticle.setAttribute('transform', `translate(${endX} ${endY})`)
      reticle.style.display = target ? '' : 'none'
      svg.style.visibility = 'visible'
    }
    const move = (event: PointerEvent) => aim(event.clientX, event.clientY)
    const hide = () => { svg.style.visibility = 'hidden' }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerleave', hide)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerleave', hide)
      window.removeEventListener('resize', hide)
    }
  }, [sourceSelector, targets])

  return <svg ref={guide} className="target-guide" aria-hidden="true">
    <line />
    <g><circle r="18" /><path d="M-25 0h12 M13 0h12 M0-25v12 M0 13v12" /></g>
  </svg>
}
