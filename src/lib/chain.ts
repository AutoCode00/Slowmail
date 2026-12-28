import { BrowserProvider, Contract, Interface, JsonRpcProvider, type Eip1193Provider } from 'ethers'
import abi from './abi.json'
import { CHAIN, CONTRACT, HAS_CONTRACT, RPC, WORKER } from '../config'
import type { Postcard } from './checks'
import { cardProblem, contactIn, unkindIn } from './checks'
import { cidOf, isOurCid } from './cid'
import { isEnvelope, type Envelope, type Report } from './crypto'
import { Plain, type Mail, type PostOffice, type Snapshot, type Step } from './post'

type Wallet = Eip1193Provider & { on?(e: string, f: (...a: any[]) => void): void; removeListener?(e: string, f: (...a: any[]) => void): void; isMetaMask?: boolean }
const iface = new Interface(abi)

/* ---- wallet ---- */
let found: Wallet | null = null
if (typeof window !== 'undefined') {
  // EIP-6963 lets us pick MetaMask even when several wallets are installed.
  window.addEventListener('eip6963:announceProvider', (e: any) => { if (e.detail?.info?.rdns === 'io.metamask') found = e.detail.provider })
  window.dispatchEvent(new Event('eip6963:requestProvider'))
}
export const wallet = (): Wallet | null => found ?? (window as any).ethereum ?? null

export async function connect(silent = false): Promise<string | null> {
  const w = wallet(); if (!w) return null
  const [a] = await w.request({ method: silent ? 'eth_accounts' : 'eth_requestAccounts' })
  return a ? a.toLowerCase() : null
}
export async function onRightChain() { const w = wallet(); return !!w && parseInt(await w.request({ method: 'eth_chainId' }), 16) === CHAIN.id }
export async function switchChain() {
  const w = wallet(); if (!w) throw new Plain('MetaMask isn’t installed in this browser.')
  const chainId = '0x' + CHAIN.id.toString(16)
  try { await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] }) }
  catch (e: any) {
    if (e?.code === 4001) throw new Plain('Slowmail needs BOT Chain to post letters.', true)
    await w.request({ method: 'wallet_addEthereumChain', params: [{ chainId, chainName: CHAIN.name, nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 }, rpcUrls: [CHAIN.rpc], blockExplorerUrls: [CHAIN.scan] }] })
  }
  if (!(await onRightChain())) throw new Plain(`Switch your wallet to ${CHAIN.name} to go on.`)
}
export async function signWith(address: string, m: string): Promise<string> {
  try { return await (await new BrowserProvider(wallet()!).getSigner(address)).signMessage(m) } catch (e) { throw plain(e) }
}

/* ---- reading ---- */
const rpc = new JsonRpcProvider(RPC, CHAIN.id, { staticNetwork: true, batchMaxCount: 20 })
const read = new Contract(HAS_CONTRACT ? CONTRACT : '0x' + '0'.repeat(40), abi, rpc)

const REVERTS: Record<string, string> = {
  NoCard: 'One of you doesn’t have a card on the rack any more.', BadCard: 'That postcard couldn’t be pinned. Try again.', Removed: 'This card was removed from the rack by the curator.',
  NotAllowed: 'That isn’t possible with this person.', AlreadyAsked: 'You’ve already asked. Now it’s their turn.', AlreadyPenPals: 'You’re already pen pals. Go and write.',
  TooManyAsks: 'You have five open requests. Take one back, or wait for an answer.', NothingToAccept: 'This request has faded or was taken back.', NotPenPals: 'You two aren’t pen pals any more.',
  BadLine: 'Keep your line between 1 and 140 characters.', BadLetter: 'That letter couldn’t be posted. Try again.', NotCurator: 'Only the curator can do that.',
}
export function plain(e: any): Plain {
  if (e instanceof Plain) return e
  const code = e?.code ?? e?.info?.error?.code
  if (code === 4001 || code === 'ACTION_REJECTED' || e?.info?.error?.code === 4001) return new Plain('You cancelled in your wallet. Nothing was sent.', true)
  const data = [e?.data, e?.info?.error?.data, e?.info?.error?.data?.data, e?.info?.error?.data?.originalError?.data, e?.error?.data].find(d => typeof d === 'string' && d.length >= 10)
  const name = e?.revert?.name ?? (data ? iface.parseError(data)?.name : undefined)
  if (name && REVERTS[name]) return new Plain(REVERTS[name])
  if (code === 'INSUFFICIENT_FUNDS' || /insufficient funds/i.test(e?.message ?? '')) return new Plain('You need a little BOT in your wallet to pay for gas.')
  if (code === -32002) return new Plain('Your wallet already has a request open. Look for it there.')
  console.error(e)
  return new Plain('That didn’t go through. Check your connection and try again.')
}

async function send(on: ((s: Step) => void) | undefined, fn: string, ...args: unknown[]) {
  try {
    on?.('wallet')
    if (!(await onRightChain())) await switchChain()
    const signer = await new BrowserProvider(wallet()!, CHAIN.id).getSigner()
    const c = new Contract(CONTRACT, abi, signer)
    const tx = await c[fn](...args)
    on?.('chain')
    const r = await tx.wait()
    if (!r || r.status !== 1) throw new Plain('BOT Chain turned that down. Try again.')
    return r
  } catch (e) { throw plain(e) }
}

/* ---- worker ---- */
async function worker(path: string, body?: unknown) {
  let r: Response
  try { r = await fetch(WORKER + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }) }
  catch { throw new Plain('The post office can’t be reached right now. Try again in a minute.') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Plain(j.error ?? 'The post office had a problem. Try again.')
  return j
}
const cache = new Map<string, Promise<any>>()
function byCid(kind: 'card' | 'letter', cid: string) {
  const k = kind + cid
  if (!cache.has(k)) cache.set(k, (async () => {
    if (!isOurCid(cid)) throw new Plain('This isn’t a Slowmail file.')
    const j = await worker(`/${kind}/${cid}`)
    // The address is the hash of the content, so we can check the Worker sent the real thing.
    if ((await cidOf(new TextEncoder().encode(JSON.stringify(j)))) !== cid) throw new Plain('This file doesn’t match its address, so it wasn’t opened.')
    return j
  })().catch(e => { cache.delete(k); throw e }))
  return cache.get(k)!
}
async function cardFrom(cid: string): Promise<Postcard | null> {
  if (!cid) return null
  try { const c = await byCid('card', cid); return cardProblem(c) ? null : c } catch { return null }
}

const mailOf = (id: number, l: any): Mail => ({ id, from: l.from.toLowerCase(), to: l.to.toLowerCase(), cid: l.cid, sentAt: Number(l.sentAt) * 1000, arrivesAt: Number(l.arrivesAt) * 1000 })

export const chain: PostOffice & { reports(sign: (m: string) => Promise<string>): Promise<Report[]>; curator(): Promise<string>; delist(who: string): Promise<void> } = {
  practice: false,
  now: () => Date.now(),
  async load(me): Promise<Snapshot> {
    try {
      const [c, removed, people, ids, openAsks] = await Promise.all([read.cards(me), read.removed(me), read.peopleOf(me), read.lettersOf(me), read.openAsks(me)])
      const idList = [...ids] as bigint[]
      const [mail, who, card] = await Promise.all([
        idList.length ? read.getLetters(idList).then((ls: any) => [...ls].map((l, i) => mailOf(Number(idList[i]), l))) : [],
        Promise.all([...people].map(async (p: any) => {
          const [pc, blocked] = await Promise.all([read.cards(p.who), read.blocked(me, p.who)])
          const line = contactIn(p.line) || unkindIn(p.line) ? 'This line was hidden: it had contact details or unkind words in it.' : p.line
          return { who: p.who.toLowerCase(), state: Number(p.state), askedAt: Number(p.askedAt) * 1000, line, blocked, pubKey: pc.pubKey, card: await cardFrom(pc.cid) }
        })),
        cardFrom(c.cid),
      ])
      const has = BigInt(c.pubKey) !== 0n
      return { mine: has || removed ? { card, pubKey: c.pubKey, listed: c.listed, removed } : null, people: who, mail, openAsks: Number(openAsks) }
    } catch (e) { throw plain(e) }
  },
  async rack(offset, limit) {
    if (!HAS_CONTRACT) return { cards: [], total: 0 }
    try {
      const r = await read.rack(offset, limit)
      const cards = await Promise.all([...r.who].map(async (w: string, i: number) => ({ who: w.toLowerCase(), pubKey: r.list[i].pubKey, card: await cardFrom(r.list[i].cid) })))
      return { cards: cards.filter(c => c.card) as any, total: Number(r.total) }
    } catch (e) { throw plain(e) }
  },
  async envelope(cid) { const e = await byCid('letter', cid); if (!isEnvelope(e)) throw new Plain('This letter couldn’t be read.'); return e as Envelope },
  async pin(card, pubKey, on) { on?.('checking'); const { cid } = await worker('/postcard', card); await send(on, 'pin', pubKey, cid) },
  async unpin(on) { await send(on, 'unpin') },
  async ask(to, line, on) { on?.('checking'); await worker('/line', { line }); await send(on, 'ask', to, line) },
  async accept(from, on) { await send(on, 'accept', from) },
  async withdraw(to, on) { await send(on, 'withdraw', to) },
  async post(to, e, stamp, on) {
    on?.('checking')
    const { cid } = await worker('/upload', e)
    const r = await send(on, 'post', to, cid, stamp)
    for (const l of r.logs) { try { const p = iface.parseLog(l); if (p?.name === 'Posted') return Number(p.args.id) } catch { /* another contract's log */ } }
    throw new Plain('Your letter was posted. Look in your letterbox.')
  },
  async block(who, on) { await send(on, 'blockUser', who) },
  async unblock(who, on) { await send(on, 'unblockUser', who) },
  async curatorPub() { const k = (await read.cards(await read.curator())).pubKey; return BigInt(k) === 0n ? null : k },
  async report(r) { await worker('/report', r) },
  curator: async () => (HAS_CONTRACT ? (await read.curator()).toLowerCase() : ''),
  async reports(sign) { const at = Date.now(); return (await worker('/reports', { at, signature: await sign(`Slowmail curator: read reports at ${at}`) })).reports },
  async delist(who) { await send(undefined, 'delist', who) },
}

/* ---- the public numbers on the website ---- */
export interface Stats { posted: number; onTheWay: number; pairs: number; cards: number }
export async function stats(): Promise<Stats | null> {
  if (!HAS_CONTRACT) return null
  try { const [a, b, c, d] = await read.stats(); return { posted: Number(a), onTheWay: Number(b), pairs: Number(c), cards: Number(d) } } catch { return null }
}
/** The letters travelling right now, newest first, at most 24. */
export async function travelling(): Promise<{ from?: string; to?: string; a: string; b: string; sentAt: number; arrivesAt: number }[]> {
  const s = await stats(); if (!s?.onTheWay) return []
  const ids = Array.from({ length: Math.min(80, s.posted) }, (_, i) => s.posted - 1 - i)
  const mail = [...(await read.getLetters(ids))].map((l, i) => mailOf(ids[i], l)).filter(m => m.arrivesAt > Date.now()).slice(0, 24)
  const region = new Map<string, Promise<string | undefined>>()
  const of = (a: string) => { if (!region.has(a)) region.set(a, read.cards(a).then((c: any) => cardFrom(c.cid)).then((c: Postcard | null) => c?.region)); return region.get(a)! }
  return Promise.all(mail.map(async m => ({ a: m.from, b: m.to, from: await of(m.from), to: await of(m.to), sentAt: m.sentAt, arrivesAt: m.arrivesAt })))
}
