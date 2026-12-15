/** Formatting helpers shared by the page. */

// Timestamps are stored and served in UTC so log times match the source system.
// Drop `timeZone` here to render the visitor's local time instead.
export function timeLabel(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  })
}

export function dateTimeLabel(iso: string | null): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${dateLabel(iso)} ${timeLabel(iso)}`
}

export function dateLabel(iso: string): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function relativeTime(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const delta = Math.round((Date.now() - date.getTime()) / 1000)
  if (delta < -60) {
    // A schedule's next run is in the future: read it forwards.
    const ahead = Math.round(-delta / 60)
    if (ahead < 60) return `in ${ahead} min`
    const aheadHours = Math.round(ahead / 60)
    if (aheadHours < 24) return `in ${aheadHours} hour${aheadHours === 1 ? '' : 's'}`
    const aheadDays = Math.round(aheadHours / 24)
    return `in ${aheadDays} day${aheadDays === 1 ? '' : 's'}`
  }
  const seconds = Math.max(0, delta)
  if (seconds < 60) return `${seconds} sec ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

export function fileSize(bytes: number): string {
  if (!bytes) return '0 KB'
  const kb = bytes / 1024
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`
}

/** Compact page list for pagination: 1 2 3 ... 12 */
export function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const head = [1, 2, 3].filter((page) => page <= total)
  const tail = [total - 1, total].filter((page) => page > 3)
  const pages = new Set<number>([...head, ...tail, current - 1, current, current + 1])
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b)
  const output: (number | 'gap')[] = []
  sorted.forEach((page, index) => {
    if (index > 0 && page - (sorted[index - 1] as number) > 1) output.push('gap')
    output.push(page)
  })
  return output
}

/** `2026-12-15` for a Date, in UTC. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return isoDay(date)
}

/** Monday of the week containing `iso`. */
export function weekStart(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  const shift = (date.getUTCDay() + 6) % 7
  return addDays(iso, -shift)
}

export function cadenceLabel(cadence: string, hour: number, minute: number, weekday: number): string {
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  if (cadence === 'daily') return `Daily at ${time}`
  if (cadence === 'weekly') {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    return `Weekly on ${days[weekday] ?? 'Mon'}, ${time}`
  }
  return `Monthly on the 1st, ${time}`
}
