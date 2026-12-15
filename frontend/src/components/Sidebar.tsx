import { Brain, FileText } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { ZyroxMark } from './icons'

/**
 * Preview shell only.
 *
 * This package contains exactly one page: Reports & Logs, so the sidebar lists
 * that entry and nothing else. Your app's sidebar owns every other entry.
 */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-z-line/40 bg-z-sidebar/95">
      <div className="px-4 pb-4 pt-5 text-center">
        <div className="flex justify-center">
          <ZyroxMark className="h-[62px] w-[62px]" />
        </div>
        <div className="mt-1 text-[29px] font-extrabold leading-none tracking-[0.14em] text-white">
          ZYROX
        </div>
        <div className="mt-2 text-[7.5px] font-medium leading-[1.5] tracking-[0.13em] text-z-body/70">
          ZERO YIELD REVOLUTIONARY OPERATIONS X
        </div>
      </div>

      <div className="mx-3 flex items-start gap-3 rounded-xl border border-z-line/70 bg-[#001336]/90 px-3 py-3 shadow-glow-soft">
        <span className="relative mt-0.5 shrink-0">
          <span className="absolute inset-0 rounded-full bg-z-purple/30 blur-md" />
          <Brain className="relative h-[34px] w-[34px] text-z-bluelight" strokeWidth={1.5} />
        </span>
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold leading-tight text-white">NetMind AI -</div>
          <div className="mt-1 text-[12px] leading-[1.35] text-z-body/85">
            AI-Powered Network Management
          </div>
        </div>
      </div>

      <nav className="mt-3 flex-1 space-y-[3px] overflow-y-auto px-3 pb-3">
        <NavLink
          to="/reports"
          onClick={onNavigate}
          className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}
        >
          {({ isActive }) => (
            <>
              <FileText
                className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-z-cyan' : 'text-z-body/80'}`}
                strokeWidth={1.7}
              />
              <span className="truncate">Reports &amp; Logs</span>
            </>
          )}
        </NavLink>
      </nav>

      <div className="mx-3 mb-4 rounded-xl border border-z-line/70 bg-gradient-to-b from-[#00214d] to-[#000c22] px-3 py-4 text-center shadow-glow-soft">
        <div className="text-[10.5px] font-bold uppercase leading-[1.7] tracking-[0.12em] text-[#8fdcff]">
          Think Smart.
          <br />
          Predict Ahead.
          <br />
          Operate Beyond.
        </div>
      </div>
    </aside>
  )
}
