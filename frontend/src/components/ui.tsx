import type { ReactNode } from 'react'

import type { AuditResult } from '../api/types'
import { SeverityIcon } from './icons'

export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        'relative inline-flex h-[24px] w-[46px] shrink-0 items-center rounded-full transition-colors',
        checked
          ? 'bg-z-success shadow-[0_0_14px_rgba(34,224,122,0.45)]'
          : 'bg-white/10 ring-1 ring-inset ring-white/10',
        disabled ? 'cursor-progress opacity-70' : 'cursor-pointer',
      ].join(' ')}
    >
      <span
        className={[
          'inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[24px]' : 'translate-x-[3px]',
        ].join(' ')}
      />
    </button>
  )
}

export function SeverityBadge({ severity }: { severity: 'high' | 'medium' | 'low' }) {
  const styles: Record<string, string> = {
    high: 'border-z-danger bg-z-danger/25 text-[#ff8691]',
    medium: 'border-z-warning bg-z-warning/25 text-[#fff292]',
    low: 'border-z-info bg-z-info/20 text-[#7fd8ff]',
  }
  const names: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' }
  return (
    <span className={`badge ${styles[severity] ?? styles.low}`}>
      <SeverityIcon severity={severity} />
      {names[severity] ?? 'Low'}
    </span>
  )
}

export function ResultBadge({ result }: { result: AuditResult }) {
  const styles: Record<AuditResult, string> = {
    approved: 'border-z-success/70 bg-z-success/15 text-z-success',
    denied: 'border-z-danger/70 bg-z-danger/15 text-[#ff8691]',
    pending: 'border-z-warning/70 bg-z-warning/15 text-[#fff292]',
  }
  const labels: Record<AuditResult, string> = {
    approved: 'Approved',
    denied: 'Denied',
    pending: 'Pending',
  }
  return (
    <span className={`badge ${styles[result]}`}>
      <span className="ml-1 h-1.5 w-1.5 rounded-full bg-current" />
      {labels[result]}
    </span>
  )
}

export function PanelHeader({
  icon,
  title,
  action,
}: {
  icon: ReactNode
  title: string
  action?: ReactNode
}) {
  return (
    <div className="flex h-[52px] items-center justify-between border-b border-z-line/50 px-4">
      <div className="flex items-center gap-2.5">
        <span className="text-z-bluelight">{icon}</span>
        <h2 className="text-[15.5px] font-semibold text-z-ink">{title}</h2>
      </div>
      {action}
    </div>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-[10px] border border-z-danger/40 bg-z-danger/10 px-3 py-2 text-[12.5px] text-[#ffb3bf]">
      <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-z-danger" />
      <span>
        {message} <span className="text-z-muted">Is the API running on port 8000?</span>
      </span>
    </div>
  )
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-[38px] animate-pulse rounded-md bg-white/[0.04]"
          style={{ animationDelay: `${index * 60}ms` }}
        />
      ))}
    </div>
  )
}

/** Small pill used for the "local outbox" notice. */
export function Notice({ tone, children }: { tone: 'info' | 'ok' | 'warn'; children: ReactNode }) {
  const tones = {
    info: 'border-z-line/70 bg-[#001a42]/60 text-z-body',
    ok: 'border-z-success/40 bg-z-success/10 text-z-success',
    warn: 'border-z-warning/40 bg-z-warning/10 text-[#fff292]',
  }
  return (
    <div className={`rounded-[10px] border px-3 py-2 text-[11.5px] leading-[1.5] ${tones[tone]}`}>
      {children}
    </div>
  )
}
