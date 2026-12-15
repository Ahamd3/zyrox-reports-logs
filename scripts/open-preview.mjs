#!/usr/bin/env node
/**
 * Wait until the API and the Vite dev server both answer, then open the page.
 *
 *   node scripts/open-preview.mjs           open the browser when ready
 *   node scripts/open-preview.mjs --check   only check, exit 0/1 (no browser)
 *
 * This is a readiness check, not a mock: it never serves a page itself. If the
 * API or the dev server is not up, it says so and exits non-zero instead of
 * showing you a static copy of the page.
 */
import { spawn } from 'node:child_process'

const API = process.env.ZYROX_API_URL ?? 'http://127.0.0.1:8000'
const WEB = process.env.ZYROX_WEB_URL ?? 'http://127.0.0.1:5173/reports'
const TIMEOUT_SECONDS = Number(process.env.ZYROX_WAIT_SECONDS ?? 180)
const checkOnly = process.argv.includes('--check')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function isUp(url) {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    return response.ok
  } catch {
    return false
  }
}

function openBrowser(url) {
  const command =
    process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open'
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
  spawn(command, args, { detached: true, stdio: 'ignore' }).unref()
}

const deadline = Date.now() + TIMEOUT_SECONDS * 1000
let apiUp = false
let webUp = false

process.stdout.write('Waiting for the API and the web server')
while (Date.now() < deadline) {
  apiUp = apiUp || (await isUp(`${API}/api/health`))
  webUp = webUp || (await isUp(WEB))
  if (apiUp && webUp) break
  process.stdout.write('.')
  await sleep(1500)
}
process.stdout.write('\n')

if (!apiUp || !webUp) {
  console.error(
    [
      '',
      apiUp ? '  API      ok      ' + API : '  API      NOT up  ' + API,
      webUp ? '  Web      ok      ' + WEB : '  Web      NOT up  ' + WEB,
      '',
      'Start the part that is missing, then run this again:',
      '  API:  backend/run-api.bat        (Windows)',
      '        ./backend/run-api.sh       (macOS / Linux)',
      '  Web:  cd frontend && npm install && npm run dev',
      '',
    ].join('\n'),
  )
  process.exit(1)
}

console.log(`  API  ok  ${API}`)
console.log(`  Web  ok  ${WEB}`)

if (checkOnly) process.exit(0)

console.log(`Opening ${WEB}`)
openBrowser(WEB)
