import { BarChart3, FileText, Loader2 } from 'lucide-react'
import { useState } from 'react'

import { reportsApi, saveBlob } from '../../api/client'
import type { Frequency, ReportFile } from '../../api/types'
import { addDays, dateLabel, isoDay, weekStart } from '../../lib/format'

const REPORT_TYPES = ['Network Summary', 'Security Report', 'Performance Report', 'Audit Log']

const FREQUENCIES: [Frequency, string][] = [
  ['daily', 'Daily'],
  ['weekly', 'Weekly'],
  ['custom', 'Custom'],
]

/** The period a choice resolves to, computed the same way the backend validates it. */
export function resolvePeriod(
  frequency: Frequency,
  anchor: string,
  from: string,
  to: string,
): { start: string; end: string } {
  if (frequency === 'daily') return { start: anchor, end: anchor }
  if (frequency === 'weekly') {
    const start = weekStart(anchor)
    return { start, end: addDays(start, 6) }
  }
  return { start: from, end: to }
}

export function GenerateReportPanel({
  onGenerated,
}: {
  onGenerated?: (report: ReportFile) => void
}) {
  const today = isoDay(new Date())
  const [frequency, setFrequency] = useState<Frequency>('daily')
  const [anchor, setAnchor] = useState(today)
  const [from, setFrom] = useState(addDays(today, -6))
  const [to, setTo] = useState(today)
  const [reportType, setReportType] = useState(REPORT_TYPES[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const period = resolvePeriod(frequency, anchor, from, to)
  const invalid = frequency === 'custom' && (!from || !to || to < from)

  async function generate() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const report = await reportsApi.generate({
        frequency,
        report_type: reportType,
        period_start: period.start,
        period_end: period.end,
        requested_by: 'admin@zyrox.io',
      })
      const blob = await reportsApi.download(report.id)
      saveBlob(blob, report.filename)
      setNotice(`${report.filename} ready`)
      onGenerated?.(report)
    } catch {
      setError('Could not generate the PDF. Is the API running?')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel panel-pad flex flex-col">
      <div className="flex items-center gap-2.5">
        <BarChart3 className="h-[18px] w-[18px] text-z-bluelight" strokeWidth={2} />
        <h2 className="text-[15.5px] font-semibold text-z-ink">Generate Report</h2>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        {FREQUENCIES.map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2">
            <span
              className={`grid h-[15px] w-[15px] place-items-center rounded-full border transition-colors ${
                frequency === value
                  ? 'border-z-blue bg-z-blue shadow-[0_0_10px_rgba(30,144,255,0.6)]'
                  : 'border-z-line bg-[#00163d]'
              }`}
            >
              {frequency === value && <span className="h-[5px] w-[5px] rounded-full bg-white" />}
            </span>
            <input
              type="radio"
              name="frequency"
              className="sr-only"
              checked={frequency === value}
              onChange={() => setFrequency(value)}
            />
            <span className="text-[13px] text-z-ink">{label}</span>
          </label>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {frequency === 'custom' ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[11.5px] uppercase tracking-wide text-z-muted">From</span>
              <input
                type="date"
                value={from}
                max={to}
                onChange={(event) => setFrom(event.target.value)}
                className="select pr-2 text-[12.5px]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] uppercase tracking-wide text-z-muted">To</span>
              <input
                type="date"
                value={to}
                min={from}
                onChange={(event) => setTo(event.target.value)}
                className="select pr-2 text-[12.5px]"
              />
            </label>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <label htmlFor="period" className="w-[64px] shrink-0 text-[13px] text-z-ink">
              Period:
            </label>
            <input
              id="period"
              type="date"
              value={anchor}
              onChange={(event) => setAnchor(event.target.value)}
              className="select text-[12.5px]"
            />
          </div>
        )}

        <div className="flex items-center gap-3">
          <label htmlFor="report-type" className="w-[64px] shrink-0 text-[13px] text-z-ink">
            Type:
          </label>
          <select
            id="report-type"
            className="select"
            value={reportType}
            onChange={(event) => setReportType(event.target.value)}
          >
            {REPORT_TYPES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-3 text-[11.5px] leading-[1.5] text-z-muted">
        {invalid
          ? 'The end date has to be on or after the start date.'
          : `Covers ${dateLabel(period.start)}${
              period.end !== period.start ? ` - ${dateLabel(period.end)}` : ''
            }, built from that period's events and audit entries.`}
      </p>

      <button
        type="button"
        onClick={generate}
        disabled={busy || invalid}
        className="btn-primary mt-4 h-[46px] w-full text-[14.5px] disabled:opacity-60"
      >
        {busy ? (
          <Loader2 className="h-[18px] w-[18px] animate-spin" />
        ) : (
          <FileText className="h-[18px] w-[18px]" strokeWidth={2} />
        )}
        {busy ? 'Generating...' : 'Generate PDF'}
      </button>

      {notice && <p className="mt-3 text-[11.5px] text-z-success">{notice}</p>}
      {error && <p className="mt-3 text-[11.5px] text-[#ff8691]">{error}</p>}
    </section>
  )
}
