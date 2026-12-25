/**
 * fnOS LAN-admin deployment contract.
 *
 * The normal standalone console stays loopback-only. This suite covers the
 * explicit opt-in used by the fnOS package: LAN-hosted console, request-Host
 * origin fence, remote login throttling, initial admin password, and the
 * separate LAN inference relay.
 *
 * Run: node scripts/fnos-lan-admin-test.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import {
  isLanAdminBindHost, isPrivateNetworkAddress, isTrustedLanAdminHost, structuralRejection,
} from '../src/trust.js'
import { createLoginThrottle } from '../packages/standalone/remote-admin.mjs'

const ADMIN = 'Install-Admin-Password-2026!'
const OTHER = 'Different-Admin-Password-2026!'
const model = 'mimo-v2.6-flash-free'
let calls = 0
const frame = value => `data: ${JSON.stringify(value)}\n\n`
const upstream = http.createServer((req, res) => {
  const chunks = []
  req.on('data', chunk => chunks.push(chunk))
  req.on('end', () => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ data: req.url === '/models' ? [] : [{ id: model }] }))
      return
    }
    calls += 1
    JSON.parse(Buffer.concat(chunks).toString() || '{}')
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    res.end(
      frame({ choices: [{ index: 0, delta: { content: 'LAN OK' } }] }) +
      frame({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } }) +
      'data: [DONE]\n\n',
    )
  })
})
await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
const upstreamUrl = `http://127.0.0.1:${upstream.address().port}`
process.env.OUR_FREE_MODEL_BASE = upstreamUrl
process.env.OUR_FREE_MODEL_KILO_BASE = upstreamUrl

const { startStandalone } = await import('../packages/standalone/service.mjs')
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ofm-fnos-lan-admin-'))
const dataDir = path.join(scratch, 'data')
const logs = []
let checks = 0
let failures = 0
let service
let cookie
let lanIp
let origin
let loopback
let forwardKey
let lanKey

const check = async (name, run) => {
  checks += 1
  try { await run(); console.log(`ok   ${name}`) }
  catch (error) { failures += 1; console.error(`FAIL ${name}: ${error.stack ?? error}`) }
}
const readSettings = () => JSON.parse(fs.readFileSync(service.keyFile, 'utf8'))
const request = async (base, route, { body, key, cookie: session, headers = {}, method } = {}) => {
  const response = await fetch(base + route, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: {
      connection: 'close',
      ...body === undefined ? {} : { 'content-type': 'application/json' },
      ...key ? { authorization: `Bearer ${key}` } : {},
      ...headers,
      ...session ? { cookie: session } : {},
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  const text = await response.text()
  let value
  try { value = JSON.parse(text) } catch { value = text }
  return { status: response.status, value, text, headers: response.headers }
}
const raw = ({ host = lanIp ?? '127.0.0.1', route = '/', method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({
    host: host ?? '127.0.0.1', port: service.port, path: route, method,
    headers: { connection: 'close', ...headers },
  }, response => {
    let text = ''
    response.setEncoding('utf8')
    response.on('data', chunk => { text += chunk })
    response.on('end', () => resolve({ status: response.statusCode, text, headers: response.headers }))
  })
  req.on('error', reject)
  if (body !== undefined) req.write(JSON.stringify(body))
  req.end()
})
const login = (base, key, extra = {}) => request(base, '/api/management/session', {
  body: { key },
  headers: { origin: base, 'sec-fetch-site': 'same-origin', ...extra },
})

for (const [name, entries] of Object.entries(os.networkInterfaces())) {
  for (const entry of entries ?? []) {
    if (lanIp === undefined && entry.family === 'IPv4' && !entry.internal && isPrivateNetworkAddress(entry.address)) lanIp = entry.address
  }
}

try {
  await check('trust helpers accept only RFC1918 / ULA targets and explicit names', () => {
    for (const address of ['10.1.2.3', '172.16.0.1', '172.31.255.254', '192.168.50.2', 'fd00::1', 'fe80::1']) {
      assert.equal(isPrivateNetworkAddress(address), true, address)
    }
    for (const address of ['8.8.8.8', '172.32.0.1', '127.0.0.1', '::1', 'example.com', '']) {
      assert.equal(isPrivateNetworkAddress(address), false, address)
    }
    assert.equal(isPrivateNetworkAddress('::ffff:192.168.1.9'), true)
    assert.equal(isLanAdminBindHost('0.0.0.0'), true)
    assert.equal(isLanAdminBindHost('192.168.1.8'), true)
    assert.equal(isLanAdminBindHost('127.0.0.1'), false)
    assert.equal(isLanAdminBindHost('0.0.0.0 '), true)
    assert.equal(isLanAdminBindHost('192.168.1.8:18900'), false)
    assert.equal(isTrustedLanAdminHost('192.168.1.8', []), true)
    assert.equal(isTrustedLanAdminHost('fnos.home', []), false)
    assert.equal(isTrustedLanAdminHost('fnos.home', ['fnos.home']), true)
    assert.equal(isTrustedLanAdminHost('fnos.home', ['https://fnos.home:18900']), true)
    assert.equal(isTrustedLanAdminHost('evil.home', ['fnos.home']), false)
  })

  await check('LAN admin host fence is opt-in and keeps the same-origin checks', () => {
    const req = (headers, remoteAddress = '192.168.1.20') => ({ headers, socket: { remoteAddress } })
    assert.equal(structuralRejection(req({ host: '192.168.1.8:18900' })), 403)
    assert.equal(structuralRejection(req({ host: '192.168.1.8:18900' }), { allowLanAdmin: true }), undefined)
    assert.equal(structuralRejection(req({ host: 'fnos.home:18900' }), { allowLanAdmin: true, trustedHosts: ['fnos.home'] }), undefined)
    assert.equal(structuralRejection(req({ host: 'evil.home:18900' }), { allowLanAdmin: true, trustedHosts: ['fnos.home'] }), 403)
    assert.equal(structuralRejection(req({ host: '192.168.1.8:18900', 'sec-fetch-site': 'cross-site' }), { allowLanAdmin: true }), 403)
    assert.equal(structuralRejection(req({ host: '192.168.1.8:18900', origin: 'http://evil.home:18900' }), { allowLanAdmin: true }), 403)
    assert.equal(structuralRejection(req({ host: '192.168.1.8:18900' }, '8.8.8.8'), { allowLanAdmin: true }), 403)
    assert.equal(structuralRejection(req({ host: '127.0.0.1:18900' }, '127.0.0.1')), undefined)
  })

  await check('login throttle blocks one peer, survives blocked checks, and resets on time/success', () => {
    let at = 1_000
    const throttle = createLoginThrottle({ maxFailures: 3, blockMs: 10_000, now: () => at })
    assert.equal(throttle.recordFailure('a'), 0)
    assert.equal(throttle.recordFailure('a'), 0)
    assert.equal(throttle.recordFailure('a'), 10_000)
    assert.equal(throttle.blockedFor('a'), 10_000)
    assert.equal(throttle.recordFailure('a'), 10_000)
    assert.equal(throttle.blockedFor('b'), 0)
    at += 20_000
    assert.equal(throttle.blockedFor('a'), 0)
    assert.equal(throttle.recordFailure('b'), 0)
    throttle.recordSuccess('b')
    assert.equal(throttle.blockedFor('b'), 0)
  })

  await check('a weak initial admin password is rejected without leaving a service lock', async () => {
    const bad = path.join(scratch, 'weak')
    await assert.rejects(startStandalone({
      dataDir: bad, host: '0.0.0.0', port: 0, refresh: false, allowLanAdmin: true,
      initialManagementKey: 'too-short', logger: { warn() {} },
    }), /initialManagementKey/)
    assert.equal(fs.existsSync(path.join(bad, 'service.lock')), false)
  })

  service = await startStandalone({
    dataDir, host: '0.0.0.0', port: 0, refresh: false, allowLanAdmin: true,
    initialManagementKey: ADMIN, trustedLanAdminHosts: ['fnos.test'],
    lanDefault: true, lanPort: 0, logger: { warn: message => logs.push(message), info() {} },
  })
  await service.ready
  await service.runtime.refreshCatalog({ probe: false })
  origin = `http://${lanIp ?? '127.0.0.1'}:${service.port}`
  loopback = `http://127.0.0.1:${service.port}`

  await check('startup applies the installer password and enables the relay by default', () => {
    const settings = readSettings()
    assert.equal(settings.managementKey, ADMIN)
    assert.notEqual(settings.forwardKey, ADMIN)
    assert.equal(settings.standaloneLanEnabled, true)
    assert.equal(service.lan.running, true)
    assert.match(service.url, new RegExp(`^http://(?:${lanIp ?? '127\\.0\\.0\\.1'}):${service.port}$`))
  })

  await check('LAN console loads, but every management API remains unauthenticated until sign-in', async () => {
    const page = await request(origin, '/')
    assert.equal(page.status, 200)
    assert.match(page.text, /福瑞免费API/)
    assert.match(page.text, /data-remote-admin="true"/)
    assert.equal((await request(origin, '/api/management/summary')).status, 401)
    assert.equal((await request(origin, '/api/management/key')).status, 401)
  })

  await check('Host and Origin fences still reject rebinding and cross-site calls', async () => {
    assert.equal((await raw({ headers: { host: 'evil.example:18900' } })).status, 403)
    assert.equal((await raw({ headers: { host: `fnos.test:${service.port}` } })).status, 200)
    assert.equal((await raw({ headers: {
      host: `${lanIp}:${service.port}`, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site',
    } })).status, 403)
  })

  await check('sign-in succeeds from the LAN and sets an HttpOnly SameSite=Strict cookie', async () => {
    cookie = undefined
    const invalid = await login(origin, 'wrong password')
    assert.equal(invalid.status, 401)
    const result = await login(origin, ADMIN)
    assert.equal(result.status, 200, result.text)
    const setCookie = result.headers.get('set-cookie') ?? ''
    assert.match(setCookie, /HttpOnly/i)
    assert.match(setCookie, /SameSite=Strict/i)
    cookie = setCookie.split(';')[0]
    assert.ok(cookie.startsWith('ofm_management_'))
  })

  await check('summary uses the browser-facing NAS address and exposes no key material', async () => {
    const summary = await request(origin, '/api/management/summary', { cookie })
    assert.equal(summary.status, 200, summary.text)
    assert.equal(summary.value.baseUrl, origin)
    assert.equal(summary.value.remoteAdmin, true)
    assert.equal(summary.value.lan.baseUrls[0], `http://${lanIp}:${service.lan.port}/v1`)
    assert.equal(summary.value.lan.addresses[0], lanIp)
    for (const secret of [readSettings().managementKey, readSettings().forwardKey, readSettings().standaloneLanKey]) {
      assert.ok(!summary.text.includes(secret))
    }
    forwardKey = readSettings().forwardKey
    lanKey = (await request(origin, '/api/management/lan/key', { cookie })).value.key
    assert.ok(lanKey && lanKey !== forwardKey)
  })

  await check('the LAN-admin port is management-only for LAN peers; loopback inference still works', async () => {
    assert.equal((await request(origin, '/v1/models', { key: forwardKey })).status, 404)
    assert.equal((await request(origin, '/health')).status, 404)
    const local = await request(loopback, '/v1/models', { key: forwardKey })
    assert.equal(local.status, 200, local.text)
    assert.ok(local.value.data.some(row => row.id === model))
  })

  await check('the LAN relay keeps its own key and cannot reach management', async () => {
    const relay = `http://${lanIp ?? '127.0.0.1'}:${service.lan.port}`
    assert.equal((await request(relay, '/v1/models', { key: lanKey })).status, 200)
    assert.equal((await request(relay, '/v1/models', { key: forwardKey })).status, 401)
    assert.equal((await request(relay, '/api/management/summary', { key: lanKey, cookie })).status, 404)
  })

  await check('OpenAI-style Chat Completions works through the LAN relay', async () => {
    const before = calls
    const relay = `http://${lanIp ?? '127.0.0.1'}:${service.lan.port}`
    const result = await request(relay, '/v1/chat/completions', {
      key: lanKey, body: { model, messages: [{ role: 'user', content: 'ping' }] },
    })
    assert.equal(result.status, 200, result.text)
    assert.equal(result.value.choices[0].message.content, 'LAN OK')
    assert.equal(calls, before + 1)
  })

  await check('remote admin can rotate the shared LAN key; old key fails immediately', async () => {
    const previous = lanKey
    const rotated = await request(origin, '/api/management/lan/key/rotate', { cookie, body: { confirm: true } })
    assert.equal(rotated.status, 200, rotated.text)
    lanKey = rotated.value.key
    const relay = `http://${lanIp ?? '127.0.0.1'}:${service.lan.port}`
    assert.equal((await request(relay, '/v1/models', { key: previous })).status, 401)
    assert.equal((await request(relay, '/v1/models', { key: lanKey })).status, 200)
    assert.equal(readSettings().standaloneLanKey, lanKey)
  })

  await check('the remote terminal helper is refused from the LAN', async () => {
    const result = await raw({
      route: '/api/management/login/terminal', method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'sec-fetch-site': 'same-origin' }, body: {},
    })
    assert.equal(result.status, 403)
  })

  await check('repeated bad remote sign-ins throttle the peer, while loopback sign-in stays available', async () => {
    let last
    for (let index = 0; index < 8; index++) last = await login(origin, `wrong-password-${index}`)
    assert.equal(last.status, 429, last.text)
    assert.match(last.text, /登录尝试次数过多|Too many sign-in attempts/)
    assert.equal((await login(origin, ADMIN)).status, 429)
    const local = await login(loopback, ADMIN)
    assert.equal(local.status, 200, local.text)
  })

  await check('a saved LAN-off choice is not overridden by the first-run default on restart', async () => {
    const off = await request(origin, '/api/management/settings', {
      cookie, body: { standaloneLanEnabled: false },
    })
    assert.equal(off.status, 200, off.text)
    assert.equal(off.value.lan.running, false)
    const oldKey = readSettings().standaloneLanKey
    await service.close()
    service = await startStandalone({
      dataDir, host: '0.0.0.0', port: 0, refresh: false, allowLanAdmin: true,
      initialManagementKey: OTHER, trustedLanAdminHosts: ['fnos.test'],
      lanDefault: true, lanPort: 0, logger: { warn: message => logs.push(message), info() {} },
    })
    await service.ready
    origin = `http://${lanIp ?? '127.0.0.1'}:${service.port}`
    loopback = `http://127.0.0.1:${service.port}`
    assert.equal(readSettings().managementKey, ADMIN)
    assert.equal(readSettings().standaloneLanEnabled, false)
    assert.equal(readSettings().standaloneLanKey, oldKey)
    assert.equal(service.lan.running, false)
    assert.equal((await login(origin, OTHER)).status, 401)
    assert.equal((await login(origin, ADMIN)).status, 200)
  })
} finally {
  if (service) await service.close()
  upstream.closeAllConnections()
  await new Promise(resolve => upstream.close(resolve))
  fs.rmSync(scratch, { recursive: true, force: true })
}
console.log(`fnos-lan-admin: ${checks - failures}/${checks} checks passed`)
if (failures > 0) process.exitCode = 1
