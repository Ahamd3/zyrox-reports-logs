/** Shapes returned by the FastAPI backend (see backend/app/schemas.py). */

export type Severity = 'high' | 'medium' | 'low'
export type AuditResult = 'approved' | 'denied' | 'pending'
export type Frequency = 'daily' | 'weekly' | 'custom'
export type Cadence = 'daily' | 'weekly' | 'monthly'

export interface EventRow {
  id: number
  occurred_at: string
  severity: Severity
  source: string
  device: string
  category: string
  message: string
  details: string
}

export interface EventPage {
  items: EventRow[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface EventSummary {
  total: number
  high: number
  medium: number
  low: number
  sources: string[]
  devices: string[]
  window_label: string
}

export interface AuditRow {
  id: number
  occurred_at: string
  actor: string
  actor_role: string
  action: string
  target: string
  target_type: string
  result: AuditResult
  approved_by: string
  approved_at: string | null
  ticket: string
  ip_address: string
  details: string
}

export interface AuditPage {
  items: AuditRow[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface AuditSummary {
  total: number
  approved: number
  denied: number
  pending: number
  actors: string[]
}

export interface ReportFile {
  id: number
  filename: string
  report_type: string
  frequency: string
  period_start: string
  period_end: string
  period_label: string
  generated_at: string
  size_bytes: number
  status: string
  delivered_to: string
}

export interface ScheduledReport {
  id: number
  name: string
  report_type: string
  cadence: Cadence
  hour: number
  minute: number
  weekday: number
  recipients: string
  is_active: boolean
  last_run_at: string | null
  next_run_at: string | null
}

export interface Delivery {
  id: number
  scheduled_report_id: number | null
  report_file_id: number
  transport: string
  recipients: string
  status: 'sent' | 'outbox' | 'failed'
  detail: string
  error: string
  created_at: string
}

export interface RunResult {
  report: ReportFile
  delivery: Delivery
}

export interface MailStatus {
  transport: string
  from_address: string
  outbox_dir: string
  ready_for_real_mail: boolean
  note: string
}
