import axios from 'axios'

import type {
  AuditPage,
  AuditResult,
  AuditRow,
  AuditSummary,
  Delivery,
  EventPage,
  EventRow,
  EventSummary,
  MailStatus,
  ReportFile,
  RunResult,
  ScheduledReport,
} from './types'
import { resolveApiUrl } from './resolveApiUrl'

// VITE_API_URL wins when set; otherwise the host the page was opened from, so a
// phone on the Wi-Fi calls the laptop's API instead of its own 127.0.0.1.
export const API_URL = resolveApiUrl(import.meta.env.VITE_API_URL, window.location)

export const api = axios.create({ baseURL: API_URL, timeout: 20000 })

export interface EventQuery {
  severity?: string
  source?: string
  search?: string
  dateFrom?: string
  dateTo?: string
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

/** Drop empty filters so the URL stays readable in the browser network tab. */
function clean<T extends Record<string, unknown>>(params: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'all') continue
    out[key] = value
  }
  return out
}

function eventParams(query: EventQuery) {
  return clean({
    severity: query.severity,
    source: query.source,
    search: query.search?.trim() || undefined,
    date_from: query.dateFrom || undefined,
    date_to: query.dateTo || undefined,
    sort_by: query.sortBy,
    sort_dir: query.sortDir,
    page: query.page,
    page_size: query.pageSize,
  })
}

export const eventsApi = {
  async list(query: EventQuery = {}): Promise<EventPage> {
    const { data } = await api.get<EventPage>('/api/events', { params: eventParams(query) })
    return data
  },
  async summary(): Promise<EventSummary> {
    const { data } = await api.get<EventSummary>('/api/events/summary')
    return data
  },
  async detail(id: number): Promise<EventRow> {
    const { data } = await api.get<EventRow>(`/api/events/${id}`)
    return data
  },
  async exportCsv(query: EventQuery = {}): Promise<Blob> {
    const { data } = await api.get<Blob>('/api/events/export.csv', {
      params: eventParams({ ...query, page: undefined, pageSize: undefined }),
      responseType: 'blob',
    })
    return data
  },
}

export interface AuditQuery {
  result?: string
  actor?: string
  search?: string
  dateFrom?: string
  dateTo?: string
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

function auditParams(query: AuditQuery) {
  return clean({
    result: query.result,
    actor: query.actor,
    search: query.search?.trim() || undefined,
    date_from: query.dateFrom || undefined,
    date_to: query.dateTo || undefined,
    sort_by: query.sortBy,
    sort_dir: query.sortDir,
    page: query.page,
    page_size: query.pageSize,
  })
}

export const auditApi = {
  async list(query: AuditQuery = {}): Promise<AuditPage> {
    const { data } = await api.get<AuditPage>('/api/audit', { params: auditParams(query) })
    return data
  },
  async summary(): Promise<AuditSummary> {
    const { data } = await api.get<AuditSummary>('/api/audit/summary')
    return data
  },
  async decide(id: number, result: Exclude<AuditResult, 'pending'>, approvedBy: string): Promise<AuditRow> {
    const { data } = await api.post<AuditRow>(`/api/audit/${id}/decision`, {
      result,
      approved_by: approvedBy,
    })
    return data
  },
  async exportCsv(query: AuditQuery = {}): Promise<Blob> {
    const { data } = await api.get<Blob>('/api/audit/export.csv', {
      params: auditParams({ ...query, page: undefined, pageSize: undefined }),
      responseType: 'blob',
    })
    return data
  },
}

export const reportsApi = {
  async recent(limit = 20): Promise<ReportFile[]> {
    const { data } = await api.get<ReportFile[]>('/api/reports/recent', { params: { limit } })
    return data
  },
  async generate(payload: {
    frequency: 'daily' | 'weekly' | 'custom'
    report_type: string
    period_start: string
    period_end: string
    requested_by?: string
  }): Promise<ReportFile> {
    const { data } = await api.post<ReportFile>('/api/reports/generate', payload)
    return data
  },
  async download(id: number): Promise<Blob> {
    const { data } = await api.get<Blob>(`/api/reports/${id}/download`, { responseType: 'blob' })
    return data
  },
  async mailStatus(): Promise<MailStatus> {
    const { data } = await api.get<MailStatus>('/api/reports/mail-status')
    return data
  },
  async deliveries(limit = 8): Promise<Delivery[]> {
    const { data } = await api.get<Delivery[]>('/api/reports/deliveries', { params: { limit } })
    return data
  },
}

export const schedulesApi = {
  async list(): Promise<ScheduledReport[]> {
    const { data } = await api.get<ScheduledReport[]>('/api/reports/scheduled')
    return data
  },
  async update(
    id: number,
    payload: Partial<{ is_active: boolean; recipients: string; cadence: string; hour: number; minute: number }>,
  ): Promise<ScheduledReport> {
    const { data } = await api.patch<ScheduledReport>(`/api/reports/scheduled/${id}`, payload)
    return data
  },
  async runNow(id: number): Promise<RunResult> {
    const { data } = await api.post<RunResult>(`/api/reports/scheduled/${id}/run`, {})
    return data
  },
}

/** Save an Axios blob as a real file in the browser. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
