import { Loader2, X } from 'lucide-react'
import { useState } from 'react'

import { auditApi } from '../../api/client'
import type { AuditRow, EventRow } from '../../api/types'
import { dateTimeLabel, timeLabel } from '../../lib/format'
import { SeverityBadge } from '../ui'

function Shell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] animate-fade-in rounded-2xl border border-z-line/80 bg-[#000f2c] p-5 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]"
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-[86px] shrink-0 text-z-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-z-body">{children}</dd>
    </div>
  )
}

export function EventDetailModal({ event, onClose }: { event: EventRow; onClose: () => void }) {
  return (
    <Shell onClose={onClose}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <SeverityBadge severity={event.severity} />
          <span className="text-[13px] text-z-muted">{timeLabel(event.occurred_at)} UTC</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-lg text-z-body hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <h3 className="mt-4 text-[16px] font-semibold text-white">{event.message}</h3>
      <dl className="mt-4 space-y-2 text-[13px]">
        <Row label="Source">{event.source}</Row>
        <Row label="Device">{event.device || 'Not recorded'}</Row>
        <Row label="Category">{event.category || 'Not recorded'}</Row>
        <Row label="Occurred">{dateTimeLabel(event.occurred_at)} UTC</Row>
        <Row label="Event ID">#{event.id}</Row>
        <Row label="Details">{event.details || 'No extra detail recorded.'}</Row>
      </dl>
      <button type="button" onClick={onClose} className="btn-primary mt-6 w-full">
        Close
      </button>
    </Shell>
  )
}

export function ReviewModal({
  entry,
  onClose,
  onDecided,
}: {
  entry: AuditRow
  onClose: () => void
  onDecided: () => void
}) {
  const [reviewer, setReviewer] = useState('admin@zyrox.io')
  const [busy, setBusy] = useState<'approved' | 'denied' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function decide(result: 'approved' | 'denied') {
    setBusy(result)
    setError(null)
    try {
      await auditApi.decide(entry.id, result, reviewer.trim())
      onDecided()
      onClose()
    } catch {
      setError('Could not record the decision. Is the API running?')
      setBusy(null)
    }
  }

  return (
    <Shell onClose={onClose}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-[16px] font-semibold text-white">Review this change</h3>
          <p className="mt-1 text-[12px] text-z-muted">
            {entry.ticket ? `${entry.ticket} · ` : ''}
            {dateTimeLabel(entry.occurred_at)} UTC
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-lg text-z-body hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <dl className="mt-4 space-y-2 text-[13px]">
        <Row label="Actor">{`${entry.actor} (${entry.actor_role})`}</Row>
        <Row label="Action">{entry.action}</Row>
        <Row label="Target">{`${entry.target} · ${entry.target_type}`}</Row>
        <Row label="From IP">{entry.ip_address || '-'}</Row>
        <Row label="Details">{entry.details || 'No extra detail recorded.'}</Row>
      </dl>

      <label className="mt-4 block">
        <span className="mb-1 block text-[11.5px] uppercase tracking-wide text-z-muted">
          Reviewed by
        </span>
        <input
          value={reviewer}
          onChange={(event) => setReviewer(event.target.value)}
          className="field w-full px-3 text-[13px]"
        />
      </label>

      {error && <p className="mt-3 text-[11.5px] text-[#ff8691]">{error}</p>}

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={() => decide('denied')}
          disabled={busy !== null || reviewer.trim().length === 0}
          className="h-11 flex-1 rounded-[10px] border border-z-danger/60 bg-z-danger/15 text-[13.5px] font-semibold text-[#ff8691] transition-colors hover:bg-z-danger/25 disabled:opacity-60"
        >
          {busy === 'denied' ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Deny'}
        </button>
        <button
          type="button"
          onClick={() => decide('approved')}
          disabled={busy !== null || reviewer.trim().length === 0}
          className="btn-primary h-11 flex-1"
        >
          {busy === 'approved' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Approve'}
        </button>
      </div>
    </Shell>
  )
}
