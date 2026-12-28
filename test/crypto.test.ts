import { describe, expect, it } from 'vitest'
import { Wallet } from 'ethers'
import { NeedsPassphrase, KeyMissing, Damaged, keyFromSignature, makeKey, makeReport, open, openReport, randomKey, readRecovery, seal, writeRecovery, KEY_MESSAGE } from '../src/lib/crypto'
import { cardProblem, contactIn, lineProblem } from '../src/lib/checks'
import { cidOf, isOurCid } from '../src/lib/cid'
import worker from '../worker/index'

const A = Wallet.createRandom(), B = Wallet.createRandom(), C = Wallet.createRandom()
const key = (w: any) => makeKey(w.address, m => w.signMessage(m))
const card = { v: 1, nickname: 'Mara', loves: ['rain', 'maps', 'bread'], languages: ['English'], askMe: 'the lighthouse', region: '', paper: 0, adult: true }

describe('keys', () => {
  it('same wallet, same key, on any device', async () => {
    const [x, y] = [await key(A), await key(A)]
    expect(x).toEqual(y); expect(x.source).toBe('wallet'); expect((await key(B)).pub).not.toBe(x.pub)
  })
  it('falls back to a random key when signatures differ', async () => {
    let i = 0
    const k = await makeKey(A.address, async () => '0x' + String(++i).padStart(130, '0'))
    expect(k.source).toBe('random')
  })
  it('recovery file round-trips, with and without a passphrase', async () => {
    const k = [randomKey(A.address), await key(A)]
    expect(await readRecovery(await writeRecovery(k, ''))).toEqual(k)
    const f = await writeRecovery(k, 'tea at four')
    expect(f).not.toContain(k[0].secret)
    await expect(readRecovery(f)).rejects.toBeInstanceOf(NeedsPassphrase)
    await expect(readRecovery(f, 'wrong')).rejects.toThrow('passphrase')
    expect(await readRecovery(f, 'tea at four')).toEqual(k)
    await expect(readRecovery('{}')).rejects.toThrow('recovery file')
  })
})

describe('letters', () => {
  it('opens for both pen pals and nobody else', async () => {
    const [a, b, c] = [await key(A), await key(B), await key(C)]
    const l = { body: 'Dear B, it rained. 🌧', paper: 2, from: A.address, to: B.address }
    const e = seal(l, a, b.pub)
    expect(open(e, [b], A.address, B.address).body).toBe(l.body)
    expect(open(e, [a], A.address, B.address).body).toBe(l.body)
    expect(() => open(e, [c], A.address, B.address)).toThrow(KeyMissing)
    expect(JSON.stringify(e)).not.toContain('rained')
    expect(seal(l, a, b.pub).c).not.toBe(e.c)
    // same size on the outside for a short and a slightly longer letter
    expect(seal({ ...l, body: 'x'.repeat(500) }, a, b.pub).c.length).toBe(e.c.length)
  })
  it('rejects a copied or altered letter', async () => {
    const [a, b] = [await key(A), await key(B)]
    const e = seal({ body: 'hi', paper: 0, from: A.address, to: B.address }, a, b.pub)
    expect(() => open(e, [b], C.address, B.address)).toThrow(Damaged)
    expect(() => open({ ...e, c: 'AAAA' + e.c.slice(4) }, [b], A.address, B.address)).toThrow(Damaged)
  })
  it('a report opens exactly one letter, for the curator only', async () => {
    const [a, b, c] = [await key(A), await key(B), await key(C)]
    const e = seal({ body: 'rude', paper: 0, from: A.address, to: B.address }, a, b.pub)
    const other = seal({ body: 'private', paper: 0, from: A.address, to: B.address }, a, b.pub)
    const r = makeReport(4, A.address, B.address, await cidOf(new Uint8Array(3)), e, [b], c.pub)
    expect(openReport(r, e, [c]).body).toBe('rude')
    expect(() => openReport(r, other, [c])).toThrow()
    expect(() => openReport(r, e, [a])).toThrow(KeyMissing)
  })
})

describe('checks', () => {
  it('spots contact details', () => {
    for (const t of ['see https://x.y', 'my site is foo.com', 'www.hello', 'a.b@mail.org', 'mara at gmail dot com', 'call +44 7700 900123', '(415) 555-0199 2', '@mara_writes', 'telegram: mara', 'my insta is mara'])
      expect(contactIn(t), t).toBeTruthy()
  })
  it('leaves ordinary letters alone', () => {
    for (const t of ['I was born on 12/04/1988 and moved in 2010.', 'It cost 1,200 in 1998-2004, honestly.', 'The train left at 7.45. We had 3 bags.', 'A signal lamp on the hill.', 'Hello.How are you?', 'I meet him at noon.In the end we left.'])
      expect(contactIn(t), t).toBeNull()
  })
  it('checks cards and lines', () => {
    expect(cardProblem(card)).toBeNull()
    expect(cardProblem({ ...card, adult: false })).toMatch('18')
    expect(cardProblem({ ...card, askMe: 'my site foo.com' })).toMatch('leave out')
    expect(lineProblem('é'.repeat(80))).toMatch('140')
  })
})

describe('worker', () => {
  const kv = new Map<string, string>()
  const env: any = { STORE: { get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => void kv.set(k, v), list: async ({ prefix }: any) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) }, ALLOWED_ORIGINS: 'https://slowmail.test', CURATOR: C.address }
  const call = async (path: string, body?: any, origin = 'https://slowmail.test') => {
    const r = await worker.fetch(new Request('https://w' + path, body === undefined ? { headers: { Origin: origin } } : { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env)
    return { s: r.status, j: await r.json() as any, r }
  }
  it('stores good cards, turns away bad ones and other sites', async () => {
    const { j } = await call('/postcard', { ...card, extra: 'dropped' })
    expect(isOurCid(j.cid)).toBe(true)
    expect((await call('/card/' + j.cid)).j).toEqual(card)
    expect((await call('/letter/' + j.cid)).s).toBe(404)
    expect((await call('/postcard', { ...card, nickname: 'a@b.com' })).s).toBe(422)
    expect((await call('/postcard', card, 'https://evil.test')).s).toBe(403)
  })
  it('accepts only sealed letters', async () => {
    const e = seal({ body: 'hi', paper: 0, from: A.address, to: B.address }, await key(A), (await key(B)).pub)
    const { j } = await call('/upload', e)
    expect((await call('/letter/' + j.cid)).j).toEqual(e)
    expect((await call('/upload', { body: 'plain text' })).s).toBe(422)
    expect((await call('/upload', { ...e, note: 'plain text' })).s).toBe(422)
  })
  it('shows reports to the curator only', async () => {
    const at = Date.now(), m = `Slowmail curator: read reports at ${at}`
    const cid = await cidOf(new Uint8Array(1))
    expect((await call('/report', { id: 1, from: A.address, to: B.address, cid, epk: '0x' + 'a'.repeat(64), n: 'AA', box: 'BB' })).s).toBe(200)
    expect((await call('/reports', { at, signature: await A.signMessage(m) })).s).toBe(403)
    expect((await call('/reports', { at, signature: await C.signMessage(m) })).j.reports.length).toBe(1)
    expect((await call('/reports', { at: at - 1e6, signature: await C.signMessage(m) })).s).toBe(401)
  })
  it('makes the same CID as IPFS for a known file', async () => {
    // `echo -n "hello world"` as a raw CIDv1, checked with Python hashlib + base32
    expect(await cidOf(new TextEncoder().encode('hello world'))).toBe('bafkreifzjut3te2nhyekklss27nh3k72ysco7y32koao5eei66wof36n5e')
  })
})
