// Slowmail Worker: checks postcards and puts postcards and sealed letters on IPFS.
// It never receives a letter key or readable letter text.
import { verifyMessage } from 'ethers'
import { cardProblem, lineProblem } from '../src/lib/checks'
import { cidOf, isOurCid } from '../src/lib/cid'
import { isEnvelope } from '../src/lib/crypto'

export interface Env {
  STORE: KVNamespace
  AI?: { run(model: string, input: unknown): Promise<any> }
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> }
  PINATA_JWT?: string
  ALLOWED_ORIGINS: string
  CURATOR: string
}
interface KVNamespace {
  get(k: string): Promise<string | null>
  put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>
  list(o: { prefix: string; limit?: number }): Promise<{ keys: { name: string }[] }>
}

const MAX = 90_000
class Bad extends Error { constructor(public status: number, m: string) { super(m) } }

async function store(env: Env, prefix: 'card' | 'letter', text: string) {
  const bytes = new TextEncoder().encode(text)
  const cid = await cidOf(bytes)
  // Pinned first: a letter is only confirmed once it is really on IPFS.
  if (env.PINATA_JWT) {
    const f = new FormData()
    f.append('network', 'public')
    f.append('name', `slowmail-${prefix}`)
    f.append('file', new File([bytes], `${prefix}.json`, { type: 'application/json' }))
    const r = await fetch('https://uploads.pinata.cloud/v3/files', { method: 'POST', headers: { Authorization: `Bearer ${env.PINATA_JWT}` }, body: f })
    if (!r.ok) throw new Bad(502, 'The post office is busy. Try again in a minute.')
    const got = ((await r.json()) as any)?.data?.cid
    if (got !== cid) console.warn('pin returned a different cid', got, cid)
  }
  await env.STORE.put(`${prefix}:${cid}`, text)
  return cid
}

/** Optional second opinion from Workers AI. The fixed rules have already passed by now. */
async function aiObjects(env: Env, text: string) {
  if (!env.AI) return false
  try {
    const r = await env.AI.run('@cf/meta/llama-guard-3-8b', { messages: [{ role: 'user', content: text }] })
    return /^\s*unsafe/i.test(typeof r?.response === 'string' ? r.response : '')
  } catch (e) { console.warn('ai check skipped', e); return false }
}

async function handle(req: Request, env: Env): Promise<unknown> {
  const { pathname } = new URL(req.url)
  if (req.method === 'POST') {
    if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'none' })).success)
      throw new Bad(429, 'That was a lot at once. Try again in a minute.')
    const text = await req.text()
    if (text.length > MAX) throw new Bad(413, 'That letter is too long to post.')
    let body: any
    try { body = JSON.parse(text) } catch { throw new Bad(400, 'That could not be read.') }

    if (pathname === '/postcard') {
      const problem = cardProblem(body)
      if (problem) throw new Bad(422, problem)
      const { v, nickname, loves, languages, askMe, region, paper, adult } = body
      if (await aiObjects(env, [nickname, ...loves, askMe].join('\n'))) throw new Bad(422, 'That wording can’t go on the rack. Try a kinder version.')
      return { cid: await store(env, 'card', JSON.stringify({ v, nickname, loves, languages, askMe, region, paper, adult })) }
    }
    if (pathname === '/line') {
      const problem = lineProblem(String(body?.line ?? ''))
      if (problem) throw new Bad(422, problem)
      if (await aiObjects(env, body.line)) throw new Bad(422, 'That wording can’t be sent. Try a kinder version.')
      return { ok: true }
    }
    if (pathname === '/upload') {
      if (!isEnvelope(body)) throw new Bad(422, 'Only sealed letters can be uploaded.')
      return { cid: await store(env, 'letter', JSON.stringify(body)) }
    }
    if (pathname === '/report') {
      const ok = Number.isInteger(body?.id) && isOurCid(body.cid) && [body.from, body.to].every((a: any) => /^0x[0-9a-fA-F]{40}$/.test(a)) &&
        /^0x[0-9a-f]{64}$/.test(body.epk) && [body.n, body.box].every((s: any) => typeof s === 'string' && s.length < 200)
      if (!ok) throw new Bad(422, 'That report could not be read.')
      const { id, from, to, cid, epk, n, box } = body
      await env.STORE.put(`report:${id}`, JSON.stringify({ id, from, to, cid, epk, n, box, at: Date.now() }), { expirationTtl: 90 * 86400 })
      return { ok: true }
    }
    if (pathname === '/reports') {
      const at = Number(body?.at)
      if (!(Math.abs(Date.now() - at) < 5 * 60_000)) throw new Bad(401, 'Sign in again.')
      let who = ''
      try { who = verifyMessage(`Slowmail curator: read reports at ${at}`, body.signature) } catch { /* falls through */ }
      if (!env.CURATOR || who.toLowerCase() !== env.CURATOR.toLowerCase()) throw new Bad(403, 'Only the curator can read reports.')
      const { keys } = await env.STORE.list({ prefix: 'report:', limit: 100 })
      return { reports: (await Promise.all(keys.map(k => env.STORE.get(k.name)))).filter(Boolean).map(s => JSON.parse(s!)) }
    }
  }
  const m = req.method === 'GET' && pathname.match(/^\/(card|letter)\/([a-z2-7]+)$/)
  if (m && isOurCid(m[2])) {
    const hit = await env.STORE.get(`${m[1]}:${m[2]}`)
    // A card that never passed the check has no entry here, so it never reaches the rack.
    if (!hit) throw new Bad(404, 'Not found.')
    return JSON.parse(hit)
  }
  if (pathname === '/') return { name: 'slowmail', ok: true }
  throw new Bad(404, 'Not found.')
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? ''
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).includes(origin)
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Vary: 'Origin' }
    if (allowed) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400' })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (req.method === 'POST' && !allowed) return new Response('{"error":"Not allowed from here."}', { status: 403, headers })
    try {
      const out = await handle(req, env)
      if (req.method === 'GET' && /^\/(card|letter)\//.test(new URL(req.url).pathname)) headers['Cache-Control'] = 'public, max-age=31536000, immutable'
      return new Response(JSON.stringify(out), { headers })
    } catch (e) {
      if (e instanceof Bad) return new Response(JSON.stringify({ error: e.message }), { status: e.status, headers })
      console.error(e)
      return new Response(JSON.stringify({ error: 'Something went wrong. Try again.' }), { status: 500, headers })
    }
  },
}
