#!/usr/bin/env node
/**
 * Print this machine's LAN IPv4 address so a launcher can show the phone URL.
 *
 *   node scripts/lan-url.mjs          -> 192.168.1.23
 *   node scripts/lan-url.mjs --url    -> http://192.168.1.23:5173
 *   node scripts/lan-url.mjs --json   -> {"ip":"...","url":"...","interface":"Wi-Fi"}
 *
 * Exit code 1 when no private IPv4 was found (no Wi-Fi, or a network that hides it),
 * so the caller can fall back to asking the user for `ipconfig`.
 */
import os from 'node:os'

const args = new Set(process.argv.slice(2))
const wantUrl = args.has('--url')
const wantJson = args.has('--json')
const port = Number(process.env.ZYROX_WEB_PORT ?? 5173)

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false
  const [a, b] = parts
  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  return false
}

// Real adapters first; virtual ones (WSL, Docker, VirtualBox, Hyper-V) only as a last resort.
const VIRTUAL = /vethernet|hyper-v|virtualbox|vmware|docker|wsl|br-|veth|tap|tun|loopback|npcap/i
const PHYSICAL = /wi-?fi|wlan|wireless|ethernet|eth\d|en\d/i

function score(name, ip) {
  let s = 0
  if (ip.startsWith('192.168.')) s += 30
  else if (ip.startsWith('10.')) s += 20
  else s += 10
  if (PHYSICAL.test(name)) s += 5
  if (VIRTUAL.test(name)) s -= 50
  return s
}

const found = []
for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
  for (const address of addresses ?? []) {
    if (address.family !== 'IPv4' || address.internal) continue
    if (!isPrivateIPv4(address.address)) continue
    found.push({ name, ip: address.address, score: score(name, address.address) })
  }
}

found.sort((a, b) => b.score - a.score)
const best = found[0]

if (!best) {
  console.error('No LAN IPv4 address found. Connect to Wi-Fi, then run: ipconfig')
  process.exit(1)
}

const url = `http://${best.ip}:${port}`
if (wantJson) {
  console.log(JSON.stringify({ ip: best.ip, url, interface: best.name, port }))
} else if (wantUrl) {
  console.log(url)
} else {
  console.log(best.ip)
}
