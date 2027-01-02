export function isReducedMotion(): boolean {
  return document.documentElement.dataset.reducedMotion === 'true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function listenForGestureInterruption(cancel: () => void): () => void {
  const orientation = window.matchMedia('(orientation: portrait)')
  function onVisibilityChange() {
    if (document.hidden) cancel()
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', cancel)
  window.addEventListener('blur', cancel)
  orientation.addEventListener('change', cancel)
  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', cancel)
    window.removeEventListener('blur', cancel)
    orientation.removeEventListener('change', cancel)
  }
}
