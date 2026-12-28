import nacl from 'tweetnacl'

/* Keys: wallet signature -> HKDF-SHA256 -> X25519. Everything here stays in the browser. */

export const KEY_MESSAGE = (address: string) =>
`Slowmail letter key

Signing this makes the key that opens your letters.
It is free and sends no transaction.

Only sign this on Slowmail. Anyone who has this signature can read your letters.

Address: ${address.toLowerCase()}
Version: 1`

const enc = new TextEncoder(), dec = new TextDecoder()
export const toHex = (b: Uint8Array) => '0x' + [...b].map(x => x.toString(16).padStart(2, '0')).join('')
export const fromHex = (h: string) => new Uint8Array((h.replace(/^0x/, '').match(/../g) ?? []).map(x => parseInt(x, 16)))
export const b64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s) }
export const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export interface LetterKey { address: string; pub: string; secret: string; source: 'wallet' | 'random' }

const make = (address: string, secret: Uint8Array, source: LetterKey['source']): LetterKey => {
  const p = nacl.box.keyPair.fromSecretKey(secret)
  return { address: address.toLowerCase(), pub: toHex(p.publicKey), secret: toHex(p.secretKey), source }
}

export async function keyFromSignature(address: string, signature: string): Promise<LetterKey> {
  const ikm = await crypto.subtle.importKey('raw', fromHex(signature), 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('slowmail/v1'), info: enc.encode('letter-key:' + address.toLowerCase()) }, ikm, 256)
  return make(address, new Uint8Array(bits), 'wallet')
}
export const randomKey = (address: string) => make(address, nacl.randomBytes(32), 'random')

/** Asks for the same signature twice. A wallet that signs differently each time gets a random key instead. */
export async function makeKey(address: string, sign: (m: string) => Promise<string>, onStep?: (n: 1 | 2) => void): Promise<LetterKey> {
  const m = KEY_MESSAGE(address)
  onStep?.(1); const one = await sign(m)
  onStep?.(2); const two = await sign(m)
  return one === two && fromHex(one).length >= 64 ? keyFromSignature(address, one) : randomKey(address)
}

/* Recovery file */

async function passKey(pass: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 600_000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
export async function writeRecovery(keys: LetterKey[], pass: string): Promise<string> {
  const head = { app: 'slowmail', kind: 'recovery-file', v: 1, note: 'Keep this private. It opens your letters.' }
  if (!pass) return JSON.stringify({ ...head, keys }, null, 2)
  const salt = nacl.randomBytes(16), iv = nacl.randomBytes(12)
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await passKey(pass, salt), enc.encode(JSON.stringify(keys)))
  return JSON.stringify({ ...head, locked: { salt: b64(salt), iv: b64(iv), box: b64(new Uint8Array(box)) } }, null, 2)
}
export class NeedsPassphrase extends Error { constructor() { super('This file is locked with a passphrase.') } }
export async function readRecovery(text: string, pass = ''): Promise<LetterKey[]> {
  let f: any
  try { f = JSON.parse(text) } catch { throw new Error('That isn’t a Slowmail recovery file.') }
  if (f?.app !== 'slowmail' || f.kind !== 'recovery-file') throw new Error('That isn’t a Slowmail recovery file.')
  let keys = f.keys
  if (f.locked) {
    if (!pass) throw new NeedsPassphrase()
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.locked.iv) as BufferSource }, await passKey(pass, unb64(f.locked.salt)), unb64(f.locked.box) as BufferSource)
      keys = JSON.parse(dec.decode(plain))
    } catch { throw new Error('That passphrase doesn’t open this file.') }
  }
  if (!Array.isArray(keys) || !keys.length) throw new Error('This recovery file is empty.')
  // Rebuild each pair from its secret, so a damaged file can't slip in a wrong public key.
  return keys.map((k: LetterKey) => make(k.address, fromHex(k.secret), k.source === 'wallet' ? 'wallet' : 'random'))
}

/* Letters */

export interface Letter { body: string; paper: number; from: string; to: string }
/** What goes to IPFS. `k` is the one-letter key, boxed for the pair; `c` is the letter under that key. */
export interface Envelope { v: 1; fp: string; tp: string; kn: string; k: string; n: string; c: string }

const PAD = 1024
const pad = (b: Uint8Array) => { const o = new Uint8Array(Math.ceil((b.length + 4) / PAD) * PAD); new DataView(o.buffer).setUint32(0, b.length); o.set(b, 4); return o }
const unpad = (b: Uint8Array) => b.slice(4, 4 + new DataView(b.buffer, b.byteOffset).getUint32(0))

export function seal(letter: Letter, me: LetterKey, theirPub: string): Envelope {
  const key = nacl.randomBytes(32), kn = nacl.randomBytes(24), n = nacl.randomBytes(24)
  const text = pad(enc.encode(JSON.stringify({ ...letter, from: letter.from.toLowerCase(), to: letter.to.toLowerCase() })))
  return {
    v: 1, fp: me.pub, tp: theirPub.toLowerCase(),
    kn: b64(kn), k: b64(nacl.box(key, kn, fromHex(theirPub), fromHex(me.secret))),
    n: b64(n), c: b64(nacl.secretbox(text, n, key)),
  }
}

export class KeyMissing extends Error { constructor() { super('This device doesn’t have the key for this letter.') } }
export class Damaged extends Error { constructor(m = 'This letter was damaged or isn’t from who it says.') { super(m) } }

/** Both pen pals can open a letter: the box key is shared by the pair. */
export function letterKeyOf(e: Envelope, keys: LetterKey[]): Uint8Array {
  const mine = keys.find(k => k.pub === e.tp || k.pub === e.fp)
  if (!mine) throw new KeyMissing()
  const key = nacl.box.open(unb64(e.k), unb64(e.kn), fromHex(mine.pub === e.fp ? e.tp : e.fp), fromHex(mine.secret))
  if (!key) throw new Damaged()
  return key
}
export function openWith(e: Envelope, key: Uint8Array, from: string, to: string): Letter {
  const raw = nacl.secretbox.open(unb64(e.c), unb64(e.n), key)
  if (!raw) throw new Damaged()
  const l = JSON.parse(dec.decode(unpad(raw))) as Letter
  // Addresses are sealed inside, so nobody can re-post someone else's letter as their own.
  if (l.from !== from.toLowerCase() || l.to !== to.toLowerCase()) throw new Damaged()
  return l
}
export const open = (e: Envelope, keys: LetterKey[], from: string, to: string) => openWith(e, letterKeyOf(e, keys), from, to)

/* Reports: the reader hands the curator the key to this one letter, and nothing else. */
export interface Report { id: number; from: string; to: string; cid: string; epk: string; n: string; box: string; at?: number }
export function makeReport(id: number, from: string, to: string, cid: string, e: Envelope, keys: LetterKey[], curatorPub: string): Report {
  const eph = nacl.box.keyPair(), n = nacl.randomBytes(24)
  return { id, from, to, cid, epk: toHex(eph.publicKey), n: b64(n), box: b64(nacl.box(letterKeyOf(e, keys), n, fromHex(curatorPub), eph.secretKey)) }
}
export function openReport(r: Report, e: Envelope, curator: LetterKey[]): Letter {
  for (const k of curator) {
    const key = nacl.box.open(unb64(r.box), unb64(r.n), fromHex(r.epk), fromHex(k.secret))
    if (key) return openWith(e, key, r.from, r.to)
  }
  throw new KeyMissing()
}
export const isEnvelope = (e: any): e is Envelope =>
  !!e && e.v === 1 && /^0x[0-9a-f]{64}$/.test(e.fp) && /^0x[0-9a-f]{64}$/.test(e.tp) &&
  ['kn', 'k', 'n', 'c'].every(f => typeof e[f] === 'string' && /^[A-Za-z0-9+/]+=*$/.test(e[f])) && Object.keys(e).length === 7
