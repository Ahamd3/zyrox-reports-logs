import type { SortingState } from '@tanstack/react-table'
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Download,
  FileText,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { auditApi, eventsApi, reportsApi, saveBlob } from '../api/client'
import type {
  AuditPage,
  AuditRow,
  AuditSummary,
  Delivery,
  EventPage,
  EventRow,
  EventSummary,
  MailStatus,
  ReportFile,
} from '../api/types'
import { AuditLogTable } from '../components/reports/AuditLogTable'
import { EventDetailModal, ReviewModal } from '../components/reports/DetailModals'
import { EventsTable } from '../components/reports/EventsTable'
import { GenerateReportPanel } from '../components/reports/GenerateReportPanel'
import { RecentReportsCard } from '../components/reports/RecentReportsCard'
import { ReportsPanel } from '../components/reports/ReportsPanel'
import { ScheduledReportsCard } from '../components/reports/ScheduledReportsCard'
import { dateLabel } from '../lib/format'
import { useAsync } from '../lib/useAsync'

const TABS = [
  { id: 'events', label: 'Events', icon: FileText },
  { id: 'audit', label: 'Audit Log', icon: ShieldCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
] as const

type TabId = (typeof TABS)[number]['id']

const PAGE_SIZE = 5

/** From/To date filter used by both the Events and Audit Log tabs. */
function DateRangeField({
  from,
  to,
  fallback,
  onChange,
}: {
  from: string
  to: string
  fallback: string
  onChange: (next: { from: string; to: string }) => void
}) {
  const [open, setOpen] = useState(false)
  const label =
    from || to
      ? `${from ? dateLabel(from) : 'Any'} - ${to ? dateLabel(to) : 'Any'}`
      : fallback

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="field w-full justify-between whitespace-nowrap sm:w-[268px]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CalendarDays className="h-[15px] w-[15px] shrink-0 text-z-bluelight" strokeWidth={1.9} />
          <span className="truncate text-[12.5px]">{label}</span>
        </span>
        <ChevronDown className="h-[15px] w-[15px] text-z-body/80" strokeWidth={2} />
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-30 w-[280px] animate-fade-in rounded-xl border border-z-line/80 bg-[#000f2c] p-3 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
          <div className="space-y-2">
            <label className="block text-[11.5px] uppercase tracking-wide text-z-muted">
              From
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => onChange({ from: event.target.value, to })}
                className="mt-1 w-full rounded-lg border border-z-line/70 bg-[#001a42] px-2 py-1.5 text-[12.5px] text-white outline-none focus:border-z-glow/70"
              />
            </label>
            <label className="block text-[11.5px] uppercase tracking-wide text-z-muted">
              To
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => onChange({ from, to: event.target.value })}
                className="mt-1 w-full rounded-lg border border-z-line/70 bg-[#001a42] px-2 py-1.5 text-[12.5px] text-white outline-none focus:border-z-glow/70"
              />
            </label>
          </div>
          <div className="mt-3 flex justify-between">
            <button
              type="button"
              onClick={() => onChange({ from: '', to: '' })}
              className="text-[12px] text-z-muted hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[12px] font-semibold text-z-bluelight hover:text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ReportsLogs() {
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<TabId>('events')

  // Events tab
  const [severity, setSeverity] = useState('all')
  const [source, setSource] = useState('all')
  const [eventSearch, setEventSearch] = useState(searchParams.get('search') ?? '')
  const [eventQuery, setEventQuery] = useState(eventSearch)
  const [eventDates, setEventDates] = useState({ from: '', to: '' })
  const [eventSort, setEventSort] = useState<SortingState>([{ id: 'occurred_at', desc: true }])
  const [eventPage, setEventPage] = useState(0)

  // Audit tab
  const [result, setResult] = useState('all')
  const [actor, setActor] = useState('all')
  const [auditSearch, setAuditSearch] = useState('')
  const [auditQuery, setAuditQuery] = useState('')
  const [auditDates, setAuditDates] = useState({ from: '', to: '' })
  const [auditSort, setAuditSort] = useState<SortingState>([{ id: 'occurred_at', desc: true }])
  const [auditPage, setAuditPage] = useState(0)

  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null)
  const [reviewing, setReviewing] = useState<AuditRow | null>(null)
  const [exporting, setExporting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  // Debounce both search boxes so typing does not fire a request per key.
  useEffect(() => {
    const handle = setTimeout(() => setEventQuery(eventSearch), 300)
    return () => clearTimeout(handle)
  }, [eventSearch])

  useEffect(() => {
    const handle = setTimeout(() => setAuditQuery(auditSearch), 300)
    return () => clearTimeout(handle)
  }, [auditSearch])

  useEffect(() => {
    if (!notice) return
    const handle = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(handle)
  }, [notice])

  const eventSortBy = eventSort[0]?.id ?? 'occurred_at'
  const eventSortDir = eventSort[0]?.desc === false ? 'asc' : 'desc'
  const auditSortBy = auditSort[0]?.id ?? 'occurred_at'
  const auditSortDir = auditSort[0]?.desc === false ? 'asc' : 'desc'

  const eventsState = useAsync<EventPage>(
    () =>
      eventsApi.list({
        severity,
        source,
        search: eventQuery,
        dateFrom: eventDates.from,
        dateTo: eventDates.to,
        sortBy: eventSortBy,
        sortDir: eventSortDir,
        page: eventPage + 1,
        pageSize: PAGE_SIZE,
      }),
    [severity, source, eventQuery, eventDates.from, eventDates.to, eventSortBy, eventSortDir, eventPage],
  )

  const auditState = useAsync<AuditPage>(
    () =>
      auditApi.list({
        result,
        actor,
        search: auditQuery,
        dateFrom: auditDates.from,
        dateTo: auditDates.to,
        sortBy: auditSortBy,
        sortDir: auditSortDir,
        page: auditPage + 1,
        pageSize: PAGE_SIZE,
      }),
    [result, actor, auditQuery, auditDates.from, auditDates.to, auditSortBy, auditSortDir, auditPage],
  )

  const summaryState = useAsync<EventSummary>(() => eventsApi.summary(), [])
  const auditSummaryState = useAsync<AuditSummary>(() => auditApi.summary(), [])
  const mailState = useAsync<MailStatus>(() => reportsApi.mailStatus(), [])
  const recentState = useAsync<ReportFile[]>(() => reportsApi.recent(30), [])
  const deliveryState = useAsync<Delivery[]>(() => reportsApi.deliveries(8), [])

  function reloadReports() {
    recentState.reload()
    deliveryState.reload()
  }

  function changeEventFilter(action: () => void) {
    action()
    setEventPage(0)
  }

  function changeAuditFilter(action: () => void) {
    action()
    setAuditPage(0)
  }

  async function exportCsv() {
    setExporting(true)
    try {
      if (tab === 'audit') {
        const blob = await auditApi.exportCsv({
          result,
          actor,
          search: auditQuery,
          dateFrom: auditDates.from,
          dateTo: auditDates.to,
          sortBy: auditSortBy,
          sortDir: auditSortDir,
        })
        saveBlob(blob, 'zyrox_audit_log.csv')
        setNotice('Audit log exported as CSV')
      } else {
        const blob = await eventsApi.exportCsv({
          severity,
          source,
          search: eventQuery,
          dateFrom: eventDates.from,
          dateTo: eventDates.to,
          sortBy: eventSortBy,
          sortDir: eventSortDir,
        })
        saveBlob(blob, `zyrox_events_${new Date().toISOString().slice(0, 10)}.csv`)
        setNotice('Events exported as CSV')
      }
    } catch {
      setNotice('Export failed. Is the API running?')
    } finally {
      setExporting(false)
    }
  }

  const auditSummary = auditSummaryState.data
  const recentReports = recentState.data ?? []

  return (
    <div className="space-y-4">
      {/* Tabs + filters */}
      <section className="panel overflow-visible">
        <div className="flex h-[54px] items-stretch overflow-x-auto border-b border-z-line/50 bg-[#000d26]/50">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={[
                  'relative flex shrink-0 items-center gap-2 px-3 text-[13.5px] transition-colors sm:gap-2.5 sm:px-6 sm:text-[14.5px]',
                  active
                    ? 'border-b-2 border-z-cyan bg-active-grad font-semibold text-white shadow-[0_0_24px_rgba(30,144,255,0.25)]'
                    : 'border-b-2 border-transparent text-z-body hover:bg-white/[0.03] hover:text-white',
                ].join(' ')}
              >
                <Icon
                  className={`h-[16px] w-[16px] sm:h-[17px] sm:w-[17px] ${active ? 'text-z-cyan' : 'text-z-body/85'}`}
                  strokeWidth={2}
                />
                {label}
              </button>
            )
          })}
        </div>

        {tab !== 'reports' && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-3">
            <DateRangeField
              from={tab === 'events' ? eventDates.from : auditDates.from}
              to={tab === 'events' ? eventDates.to : auditDates.to}
              fallback={
                tab === 'events' ? (summaryState.data?.window_label ?? 'All dates') : 'All dates'
              }
              onChange={(next) =>
                tab === 'events'
                  ? changeEventFilter(() => setEventDates(next))
                  : changeAuditFilter(() => setAuditDates(next))
              }
            />

            {tab === 'events' ? (
              <>
                <select
                  aria-label="Filter by severity"
                  value={severity}
                  onChange={(event) => changeEventFilter(() => setSeverity(event.target.value))}
                  className="select w-[128px] shrink-0"
                >
                  <option value="all">Severity</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>

                <select
                  aria-label="Filter by source"
                  value={source}
                  onChange={(event) => changeEventFilter(() => setSource(event.target.value))}
                  className="select w-[150px] shrink-0"
                >
                  <option value="all">Source</option>
                  {summaryState.data?.sources.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <div className="field min-w-[180px] flex-1">
                  <Search className="h-[15px] w-[15px] shrink-0 text-z-muted" strokeWidth={2} />
                  <input
                    value={eventSearch}
                    onChange={(event) => changeEventFilter(() => setEventSearch(event.target.value))}
                    placeholder="Search events..."
                    aria-label="Search events"
                    className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-z-muted"
                  />
                  {eventSearch && (
                    <button
                      type="button"
                      onClick={() => changeEventFilter(() => setEventSearch(''))}
                      aria-label="Clear search"
                    >
                      <X className="h-[14px] w-[14px] text-z-muted hover:text-white" />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <select
                  aria-label="Filter by approval"
                  value={result}
                  onChange={(event) => changeAuditFilter(() => setResult(event.target.value))}
                  className="select w-[136px] shrink-0"
                >
                  <option value="all">Approval</option>
                  <option value="approved">Approved</option>
                  <option value="denied">Denied</option>
                  <option value="pending">Pending</option>
                </select>

                <select
                  aria-label="Filter by actor"
                  value={actor}
                  onChange={(event) => changeAuditFilter(() => setActor(event.target.value))}
                  className="select w-[160px] shrink-0"
                >
                  <option value="all">Actor</option>
                  {auditSummary?.actors.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <div className="field min-w-[180px] flex-1">
                  <Search className="h-[15px] w-[15px] shrink-0 text-z-muted" strokeWidth={2} />
                  <input
                    value={auditSearch}
                    onChange={(event) => changeAuditFilter(() => setAuditSearch(event.target.value))}
                    placeholder="Search actions, targets, tickets..."
                    aria-label="Search audit log"
                    className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-z-muted"
                  />
                  {auditSearch && (
                    <button
                      type="button"
                      onClick={() => changeAuditFilter(() => setAuditSearch(''))}
                      aria-label="Clear search"
                    >
                      <X className="h-[14px] w-[14px] text-z-muted hover:text-white" />
                    </button>
                  )}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={exportCsv}
              disabled={exporting}
              className="btn-primary shrink-0 px-4 sm:px-6"
            >
              {exporting ? (
                <Loader2 className="h-[16px] w-[16px] animate-spin" />
              ) : (
                <Download className="h-[16px] w-[16px]" strokeWidth={2.2} />
              )}
              Export CSV
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          {tab === 'reports' ? (
            <>
              <ReportsPanel
                reports={recentReports}
                deliveries={deliveryState.data ?? []}
                loading={recentState.loading}
                onRefresh={reloadReports}
              />
              <ScheduledReportsCard mailStatus={mailState.data} onRan={reloadReports} />
            </>
          ) : (
            <section className="panel flex min-w-0 flex-col overflow-hidden">
              {tab === 'audit' && auditSummary && (
                <div className="flex flex-wrap items-center gap-2 border-b border-z-line/40 px-4 py-2.5">
                  <span className="text-[11.5px] uppercase tracking-wide text-z-muted">
                    Approval status
                  </span>
                  <span className="badge border-z-success/60 bg-z-success/10 text-z-success">
                    {auditSummary.approved} approved
                  </span>
                  <span className="badge border-z-danger/60 bg-z-danger/10 text-[#ff8691]">
                    {auditSummary.denied} denied
                  </span>
                  <span className="badge border-z-warning/60 bg-z-warning/10 text-[#fff292]">
                    {auditSummary.pending} pending
                  </span>
                  <span className="text-[11.5px] text-z-muted">
                    {auditSummary.total} entries from {auditSummary.actors.length} people
                  </span>
                </div>
              )}

              {tab === 'events' ? (
                <EventsTable
                  data={eventsState.data}
                  loading={eventsState.loading}
                  error={eventsState.error}
                  sorting={eventSort}
                  onSortingChange={(next) => changeEventFilter(() => setEventSort(next))}
                  pageIndex={eventPage}
                  onPageChange={setEventPage}
                  onSelect={setSelectedEvent}
                />
              ) : (
                <AuditLogTable
                  data={auditState.data}
                  loading={auditState.loading}
                  error={auditState.error}
                  sorting={auditSort}
                  onSortingChange={(next) => changeAuditFilter(() => setAuditSort(next))}
                  pageIndex={auditPage}
                  onPageChange={setAuditPage}
                  onReview={setReviewing}
                />
              )}
            </section>
          )}
        </div>

        <div className="space-y-4">
          <GenerateReportPanel onGenerated={reloadReports} />
        </div>
      </div>

      {tab !== 'reports' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ScheduledReportsCard mailStatus={mailState.data} onRan={reloadReports} />
          <RecentReportsCard
            reports={recentReports.slice(0, 4)}
            loading={recentState.loading}
            onViewAll={() => setTab('reports')}
          />
        </div>
      )}

      {notice && (
        <div className="fixed bottom-5 right-5 z-40 animate-fade-in rounded-lg border border-z-success/40 bg-[#01251a] px-4 py-2.5 text-[12.5px] text-z-success shadow-lg">
          {notice}
        </div>
      )}

      {selectedEvent && (
        <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}

      {reviewing && (
        <ReviewModal
          entry={reviewing}
          onClose={() => setReviewing(null)}
          onDecided={() => {
            auditState.reload()
            auditSummaryState.reload()
            setNotice('Decision recorded')
          }}
        />
      )}
    </div>
  )
}
