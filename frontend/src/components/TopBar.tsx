import { Bell, ChevronDown, Menu, Search, ShieldAlert, User, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

const NOTIFICATIONS = [
  { title: 'High severity event', detail: 'Suspicious activity detected - 192.168.1.45', time: '2 min ago' },
  { title: 'Report ready', detail: 'Network_Summary_2026-12-15.pdf', time: '1 hour ago' },
  { title: 'Pending approval', detail: 'VLAN change on Gi1/0/12 awaits review', time: '3 hours ago' },
]

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const [query, setQuery] = useState('')
  const [bellOpen, setBellOpen] = useState(false)
  const navigate = useNavigate()

  function submit(event: FormEvent) {
    event.preventDefault()
    navigate(query.trim() ? `/reports?search=${encodeURIComponent(query.trim())}` : '/reports')
  }

  return (
    <header className="relative flex h-16 shrink-0 items-center justify-between gap-3 px-3 sm:h-20 sm:gap-6 sm:px-5">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60%_140%_at_75%_-30%,rgba(30,144,255,0.22),transparent_65%)]" />
        <div className="topbar-map absolute inset-y-0 right-0 w-[62%]" />
      </div>

      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-z-body hover:text-white lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <form onSubmit={submit} className="relative z-10 min-w-0 flex-1 sm:max-w-[560px]">
        <div className="flex h-11 items-center gap-3 rounded-full border border-z-line/70 bg-[#04142e]/85 px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] focus-within:border-z-glow/60">
          <Search className="h-[17px] w-[17px] shrink-0 text-z-muted" strokeWidth={2} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search anything..."
            aria-label="Search anything"
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-white outline-none placeholder:text-z-muted/90"
          />
          <button type="submit" aria-label="Search events" className="shrink-0 text-z-muted hover:text-white">
            <ChevronDown className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </form>

      <div className="relative z-10 flex items-center gap-2 sm:gap-4">
        <div className="relative">
          <button
            type="button"
            onClick={() => setBellOpen((open) => !open)}
            aria-label="Notifications"
            className="relative grid h-10 w-10 place-items-center rounded-full text-z-body transition-colors hover:text-white"
          >
            <Bell className="h-[21px] w-[21px]" strokeWidth={1.8} />
            <span className="absolute right-1 top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-z-danger px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#02122c]">
              3
            </span>
          </button>
          {bellOpen && (
            <div className="absolute right-0 top-12 z-30 w-[290px] animate-fade-in overflow-hidden rounded-xl border border-z-line/80 bg-[#000f2c] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] sm:w-[320px]">
              <div className="flex items-center justify-between border-b border-z-line/60 px-4 py-2.5">
                <span className="text-[12px] font-semibold uppercase tracking-wide text-z-muted">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={() => setBellOpen(false)}
                  aria-label="Close notifications"
                  className="text-z-muted hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="divide-y divide-white/5">
                {NOTIFICATIONS.map((item) => (
                  <li key={item.title} className="flex gap-3 px-4 py-3 hover:bg-white/[0.03]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-z-warning" />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-white">{item.title}</div>
                      <div className="truncate text-[12px] text-z-body/85">{item.detail}</div>
                      <div className="mt-0.5 text-[11px] text-z-muted">{item.time}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 sm:pr-2">
          <span className="grid h-[36px] w-[36px] place-items-center rounded-full bg-gradient-to-br from-z-blue to-z-purple p-[2px] sm:h-[42px] sm:w-[42px]">
            <span className="grid h-full w-full place-items-center rounded-full bg-[#071a38]">
              <User className="h-[19px] w-[19px] text-z-bluelight" strokeWidth={1.8} />
            </span>
          </span>
          <span className="hidden text-[13.5px] font-semibold text-white sm:inline">
            Admin - Network Engineer
          </span>
          <ChevronDown className="hidden h-4 w-4 text-z-body/80 sm:inline" strokeWidth={2} />
        </div>
      </div>
    </header>
  )
}
