import { CalendarDays, ChevronDown, Loader2, Mail, Send } from 'lucide-react'
import { useState } from 'react'

import { schedulesApi } from '../../api/client'
import type { Delivery, MailStatus, ScheduledReport } from '../../api/types'
import { cadenceLabel, relativeTime } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { Notice, PanelHeader, Toggle } from '../ui'

export function ScheduledReportsCard({
  mailStatus,
  onRan,
}: {
  mailStatus: MailStatus | null
  onRan?: () => void
}) {
  const { data, error, loading, reload } = useAsync(() => schedulesApi.list(), [])
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [sendingId, setSendingId] = useState<number | null>(null)
  const [last, setLast] = useState<{ name: string; delivery: Delivery } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  async function toggle(report: ScheduledReport, next: boolean) {
    setPendingId(report.id)
    try {
      await schedulesApi.update(report.id, { is_active: next })
      reload()
    } finally {
      setPendingId(null)
    }
  }

  async function sendNow(report: ScheduledReport) {
    setSendingId(report.id)
    setFailed(null)
    setLast(null)
    try {
      const result = await schedulesApi.runNow(report.id)
      setLast({ name: report.name, delivery: result.delivery })
      onRan?.()
    } catch {
      setFailed(`Could not send ${report.name}. Is the API running?`)
    } finally {
      setSendingId(null)
    }
  }

  return (
    <section className="panel flex flex-col overflow-hidden">
      <PanelHeader
        icon={<CalendarDays className="h-[18px] w-[18px]" strokeWidth={2} />}
        title="Scheduled Reports"
        action={
          <button
            type="button"
            onClick={reload}
            className="flex items-center gap-1 text-[12.5px] font-medium text-z-bluelight hover:text-white"
          >
            Refresh
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        }
      />

      {error && <p className="px-4 py-3 text-[12px] text-[#ff8691]">Could not load schedules.</p>}
      {loading && !data && (
        <div className="space-y-2 p-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-[34px] animate-pulse rounded bg-white/[0.04]" />
          ))}
        </div>
      )}

      <ul className="divide-y divide-white/[0.05]">
        {data?.map((report) => (
          <li key={report.id} className="px-4 py-2.5">
            <div className="flex items-center gap-3">
              <Mail className="h-[17px] w-[17px] shrink-0 text-z-bluelight/80" strokeWidth={1.7} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] text-white">{report.name}</div>
                <div className="truncate text-[11.5px] text-z-muted">
                  {cadenceLabel(report.cadence, report.hour, report.minute, report.weekday)}
                  {report.next_run_at ? ` - next ${relativeTime(report.next_run_at)}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => sendNow(report)}
                disabled={sendingId === report.id}
                className="btn-ghost hidden sm:inline-flex"
                title="Generate and deliver this report now"
              >
                {sendingId === report.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Send now
              </button>
              <Toggle
                label={`${report.name} enabled`}
                checked={report.is_active}
                disabled={pendingId === report.id}
                onChange={(next) => toggle(report, next)}
              />
            </div>
            <div className="mt-1.5 sm:hidden">
              <button
                type="button"
                onClick={() => sendNow(report)}
                disabled={sendingId === report.id}
                className="btn-ghost h-7 text-[11.5px]"
              >
                {sendingId === report.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Send className="h-3 w-3" />
                )}
                Send now
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-auto space-y-2 border-t border-z-line/40 px-4 py-3">
        {last && (
          <Notice tone={last.delivery.status === 'failed' ? 'warn' : 'ok'}>
            {last.name}:{' '}
            {last.delivery.status === 'outbox' ? 'saved to the local outbox' : last.delivery.status}
            {last.delivery.detail ? ` - ${last.delivery.detail.split('/').pop()}` : ''}
            {last.delivery.error ? ` (${last.delivery.error})` : ''}
          </Notice>
        )}
        {failed && <Notice tone="warn">{failed}</Notice>}
        {mailStatus && !mailStatus.ready_for_real_mail && <Notice tone="info">{mailStatus.note}</Notice>}
      </div>
    </section>
  )
}
