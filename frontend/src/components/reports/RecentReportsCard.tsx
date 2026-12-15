import { ArrowRight, Download, FileText } from 'lucide-react'
import { useState } from 'react'

import { reportsApi, saveBlob } from '../../api/client'
import type { ReportFile } from '../../api/types'
import { relativeTime } from '../../lib/format'
import { PdfFileIcon } from '../icons'
import { PanelHeader } from '../ui'

export function RecentReportsCard({
  reports,
  loading,
  onViewAll,
}: {
  reports: ReportFile[]
  loading?: boolean
  onViewAll?: () => void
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

  return (
    <section className="panel flex flex-col overflow-hidden">
      <PanelHeader
        icon={<FileText className="h-[18px] w-[18px]" strokeWidth={2} />}
        title="Recent Reports"
        action={
          <button
            type="button"
            onClick={onViewAll}
            className="flex items-center gap-1.5 text-[12.5px] font-medium text-z-cyan hover:text-white"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        }
      />

      {loading && reports.length === 0 && (
        <div className="space-y-2 p-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-[34px] animate-pulse rounded bg-white/[0.04]" />
          ))}
        </div>
      )}

      <ul className="divide-y divide-white/[0.05]">
        {reports.map((report) => (
          <li key={report.id} className="flex h-[48px] items-center gap-3 px-4">
            <PdfFileIcon />
            <span className="min-w-0 flex-1 truncate text-[13px] text-[#e6eefb]" title={report.filename}>
              {report.filename}
            </span>
            <span className="shrink-0 text-[12px] text-z-muted">
              {relativeTime(report.generated_at)}
            </span>
            <button
              type="button"
              onClick={() => download(report)}
              disabled={busyId === report.id}
              aria-label={`Download ${report.filename}`}
              className="grid h-[30px] w-[34px] shrink-0 place-items-center rounded-[8px] border border-z-purple/45 bg-z-purple/15 text-z-purplelight transition-colors hover:border-z-purple hover:bg-z-purple/25 hover:text-white disabled:opacity-60"
            >
              <Download className="h-[15px] w-[15px]" strokeWidth={2} />
            </button>
          </li>
        ))}
        {reports.length === 0 && !loading && (
          <li className="px-4 py-6 text-center text-[12.5px] text-z-muted">No reports yet.</li>
        )}
      </ul>
    </section>
  )
}
