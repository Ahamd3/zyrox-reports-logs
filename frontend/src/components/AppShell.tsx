import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import '../styles/shell.css'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

/**
 * Preview shell only: sidebar + top bar + scroll area.
 * Your app already has this, so nothing here needs merging.
 */
export function AppShell() {
  const [drawer, setDrawer] = useState(false)

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="animate-fade-in bg-z-sidebar shadow-[24px_0_60px_-30px_rgba(0,0,0,0.9)]">
            <Sidebar onNavigate={() => setDrawer(false)} />
          </div>
          <button
            type="button"
            aria-label="Close menu"
            className="h-full flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawer(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setDrawer(true)} />
        <main className="min-h-0 flex-1 overflow-y-auto px-3 pb-5 pt-2 sm:px-4 sm:pt-3">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
