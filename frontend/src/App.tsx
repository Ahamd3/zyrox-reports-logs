import { Navigate, Route, Routes } from 'react-router-dom'

import { AppShell } from './components/AppShell'
import ReportsLogs from './pages/ReportsLogs'

/**
 * Preview routing only. The page itself does not own a route: in your app you
 * mount <ReportsLogs /> on whatever path your router already uses.
 */
export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/reports" replace />} />
        <Route path="/reports" element={<ReportsLogs />} />
        <Route path="*" element={<Navigate to="/reports" replace />} />
      </Route>
    </Routes>
  )
}
