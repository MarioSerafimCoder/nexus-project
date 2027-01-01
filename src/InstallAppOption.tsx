import { useState } from 'react'

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export default function InstallAppOption() {
  const [installed] = useState(isStandalone)
  const [showHelp, setShowHelp] = useState(false)
  return <div className="as-install-option">
    <button type="button" className="as-quiet" disabled={installed} aria-expanded={showHelp}
      aria-controls="aethra-install-help" onClick={() => setShowHelp(open => !open)}>
      {installed ? 'App instalado' : 'Adicionar à Tela de Início no iPhone'}
    </button>
    {showHelp && <p id="aethra-install-help">No Safari, toque em Compartilhar → Adicionar à Tela de Início → Adicionar.</p>}
  </div>
}
