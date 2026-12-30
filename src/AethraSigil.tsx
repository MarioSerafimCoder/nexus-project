import type { ReactNode } from 'react'

type Props = { timbre?: string; className?: string }

const symbols: Record<string, ReactNode> = {
  'Térmico': <><path d="M16 4c2 6-3 8-1 12 1-3 4-4 5-7 4 5 6 9 4 14-2 5-6 7-9 7-6 0-10-4-10-10 0-5 4-9 7-12-1 5 0 7 2 9-1-6 4-9 2-13Z" /><path d="M16 19c3 4 5 6 3 9-2 3-6 3-8 0-2-3 1-6 5-9Z" /></>,
  'Cinético': <><path d="M27 18c-1 8-7 13-15 11C3 27 1 17 5 10 9 3 18 2 24 7c5 4 4 12-1 16-5 4-12 2-14-3-2-4 1-9 5-10 4-1 8 2 8 6 0 3-3 5-5 5-3 0-5-2-4-5" /></>,
  'Elétrico': <><path d="m19 3-13 16h10l-3 12 14-18H17l2-10Z" /><path d="m9 9-4 5m22 6-4 5" /></>,
  'Vibracional': <><circle cx="16" cy="16" r="3" /><circle cx="16" cy="16" r="8" /><circle cx="16" cy="16" r="13" /><path d="M2 16h4m20 0h4" /></>,
  'Luminoso': <><path d="m16 2 3 10 11 4-11 3-3 11-4-11-10-3 10-4 4-10Z" /><path d="m7 7 4 4m10 10 4 4M25 7l-4 4M11 21l-4 4" /></>,
}

export function AethraSigil({ timbre = 'Neutro', className = '' }: Props) {
  return <svg className={`aethra-sigil ${className}`} data-timbre={timbre} viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="18" r="17" fill="none" stroke="currentColor" strokeWidth=".65" opacity=".65" />
    <g transform="translate(2 2)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {symbols[timbre] ?? <><path d="m16 3 12 13-12 13L4 16 16 3Z" /><path d="m16 9 6 7-6 7-6-7 6-7Z" /></>}
    </g>
  </svg>
}
