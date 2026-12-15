import { CheckCircle2, Download, FileText, Mail, XCircle } from 'lucide-react'
import { useState } from 'react'

import { reportsApi, saveBlob } from '../../api/client'
import type { Delivery, ReportFile } from '../../api/types'
import { dateLabel, dateTimeLabel, fileSize } from '../../lib/format'
import { PdfFileIcon } from '../icons'
import { PanelHeader } from '../ui'

const STATUS_STYLES: Record<string, string> = {
  outbox: 'border-z-info/50 bg-z-info/10 text-[#7fd8ff]',
  sent: 'border-z-success/50 bg-z-success/10 text-z-success',
  failed: 'border-z-danger/50 bg-z-danger/10 text-[#ff8691]',
}

const STATUS_LABELS: Record<string, string> = {
  outbox: 'Local outbox',
  sent: 'Sent',
  failed: 'Failed',
}

/** The Reports tab: every generated file, plus the delivery log behind it. */
export function ReportsPanel({
  reports,
  deliveries,
  loading,
  onRefresh,
}: {
  reports: ReportFile[]
  deliveries: Delivery[]
  loading: boolean
  onRefresh?: () => void
}) {
  const [busyId, setBusyId] = useState<number | null>(null)

  async function download(report: ReportFile) {
    setBusyId(report.id)
    try {
      const blob = await reportsApi.download(report.id)
      saveBlob(blob, report.filename)
    } finally {
      setBusyId(null)
    }
  }

  const byId = new Map(reports.map((report) => [report.id, report]))

  return (
    <div className="space-y-4">
      <section className="panel flex flex-col overflow-hidden">
        <PanelHeader
          icon={<FileText className="h-[18px] w-[18px]" strokeWidth={2} />}
          title="Generated Reports"
          action={
            <button
              type="button"
              onClick={onRefresh}
              className="text-[12.5px] font-medium text-z-bluelight hover:text-white"
            >
              Refresh
            </button>
          }
        />

        {loading && reports.length === 0 && (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-[38px] animate-pulse rounded bg-white/[0.04]" />
            ))}
          </div>
        )}

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-z-line/50 bg-white/[0.02]">
                {['Report', 'Type', 'Period', 'Size', 'Generated', 'Action'].map((label) => (
                  <th key={label} className="h-[52px] px-4 pl-6 text-[13.5px] font-semibold text-white">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr
                  key={report.id}
                  className="h-[48px] border-b border-white/[0.04] last:border-0 odd:bg-white/[0.012] hover:bg-white/[0.035]"
                >
                  <td className="px-4 pl-6">
                    <span className="flex items-center gap-2.5 text-[13px] text-[#dbe7fb]">
                      <PdfFileIcon className="h-[16px] w-[13px]" />
                      <span className="max-w-[240px] truncate" title={report.filename}>
                        {report.filename}
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 text-[13px] text-z-body">{report.report_type}</td>
                  <td className="whitespace-nowrap px-4 text-[13px] text-z-body">{report.period_label}</td>
                  <td className="px-4 text-[12.5px] text-z-muted">{fileSize(report.size_bytes)}</td>
                  <td className="px-4 text-[12.5px] text-z-muted">{dateTimeLabel(report.generated_at)}</td>
                  <td className="px-4">
                    <button
                      type="button"
                      onClick={() => download(report)}
                      disabled={busyId === report.id}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-z-bluelight hover:text-white"
                    >
                      Download
                      <Download className="h-[13px] w-[13px]" strokeWidth={2.2} />
                    </button>
                  </td>
                </tr>
              ))}
              {reports.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[13px] text-z-muted">
                    No reports generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <PanelHeader
          icon={<Mail className="h-[18px] w-[18px]" strokeWidth={2} />}
          title="Recent deliveries"
        />
        <ul className="divide-y divide-white/[0.05]">
          {deliveries.map((delivery) => {
            const report = byId.get(delivery.report_file_id)
            return (
              <li key={delivery.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                {delivery.status === 'failed' ? (
                  <XCircle className="h-4 w-4 shrink-0 text-z-danger" strokeWidth={2} />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-z-success" strokeWidth={2} />
                )}
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#dbe7fb]">
                  {report ? report.filename : `report #${delivery.report_file_id}`}
                </span>
                <span className="truncate text-[12px] text-z-muted">{delivery.recipients}</span>
                <span
                  className={`badge h-[22px] border text-[11px] ${
                    STATUS_STYLES[delivery.status] ?? STATUS_STYLES.outbox
                  }`}
                  title={delivery.error || delivery.detail}
                >
                  {STATUS_LABELS[delivery.status] ?? delivery.status}
                </span>
                <span className="shrink-0 text-[11.5px] text-z-muted">
                  {dateLabel(delivery.created_at)}
                </span>
              </li>
            )
          })}
          {deliveries.length === 0 && (
            <li className="px-4 py-6 text-center text-[12.5px] text-z-muted">
              Nothing delivered yet. Use "Send now" on a schedule, or wait for the scheduler.
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}
