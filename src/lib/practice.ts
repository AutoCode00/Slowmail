// The practice letterbox. Real encryption, sample people, and nothing leaves the browser.
// It exists because a slow app is hard to try out: here you can skip a day.
import nacl from 'tweetnacl'
import { DAY } from '../config'
import type { Postcard } from './checks'
import { keyFromSignature, seal, toHex, type Envelope, type LetterKey } from './crypto'
import { Plain, type Mail, type Person, type PostOffice } from './post'

const card = (nickname: string, loves: [string, string, string], languages: string[], askMe: string, region: string, paper: number): Postcard => ({ v: 1, nickname, loves, languages, askMe, region, paper, adult: true })
const PALS: { card: Postcard; replies: string[] }[] = [
  { card: card('Ines', ['tide tables', 'sour cherries', 'bad brass bands'], ['Português', 'English'], 'the boat that never sails', 'Iberia', 3), replies: [
    'Your letter came with the bread this morning, which felt right.\n\nI read it twice at the counter and once more on the stairs. You ask good questions. I will answer the easy one today and let the other one sit for a while.\n\nThe boat is still not sailing. My uncle has painted the hull again. That makes four coats and no voyages.\n\nTell me about the view from where you write.\n\nInes',
    'It rained for three days, so I finally sorted the drawer with all the string.\n\nI found a ticket for a ferry in it, eleven years old and never used. I have decided to keep it.\n\nWhat do you keep for no reason?\n\nInes'] },
  { card: card('Tomasz', ['night trains', 'pickled everything', 'chess by post'], ['Polski', 'English', 'Deutsch'], 'sleeping in seat 61', 'Central Europe', 5), replies: ['Seat 61 is by the window, on the side without the heater. You learn to bring a second jumper.\n\nThank you for writing back. My first move is pawn to e4. Take as long as you like.\n\nTomasz'] },
  { card: card('Wren', ['moss', 'second-hand maps', 'long division'], ['English'], 'the shed with the green door', 'British Isles', 0), replies: ['The green door sticks when it is about to rain, so it is the only weather forecast I trust.\n\nToday it sticks.\n\nWren'] },
  { card: card('Haru', ['persimmons', 'quiet arcades', 'repairing radios'], ['日本語', 'English'], 'the radio that only gets one station', 'Japan', 4), replies: ['The station plays one hour of music and then someone reads the names of flowers. I have never found out who.\n\nHaru'] },
  { card: card('Luz', ['window plants', 'telenovelas', 'the number 7'], ['Español'], 'my grandmother’s seven cactuses', 'Mexico & Central America', 3), replies: ['There were seven. Now there are nine, but we still call them the seven.\n\nLuz'] },
  { card: card('Sefa', ['tea at four', 'ferries', 'crosswords'], ['Türkçe', 'English', 'Français'], 'why I moved the piano', 'Türkiye & the Caucasus', 1), replies: ['The piano was in the way of the light. That is the whole story, but it took two years to see it.\n\nSefa'] },
  { card: card('Odd', ['snow shovels', 'choir practice', 'liquorice'], ['Svenska', 'English'], 'the bear in the car park', 'Nordics', 2), replies: ['It was a very small bear. It was also a very small car park.\n\nOdd'] },
  { card: card('Kiri', ['tidepools', 'broken umbrellas', 'pie'], ['English'], 'my collection of lost gloves', 'Aotearoa & the Pacific', 5), replies: ['Forty-one gloves now, and still not one pair.\n\nKiri'] },
]
const enc = new TextEncoder()
const addr = (i: number) => toHex(nacl.hash(enc.encode('slowmail practice ' + i)).slice(0, 20))
const keyOf = async (i: number) => keyFromSignature(addr(i), toHex(nacl.hash(enc.encode('slowmail practice key ' + i))))
export const PRACTICE_ME = addr(99)

interface Box { skip: number; card: Postcard; pubKey: string; listed: boolean; people: Record<string, { state: number; askedAt: number; line: string; blocked: boolean; answered: number }>; mail: Mail[]; env: Record<string, Envelope> }
const KEY = 'slowmail:practice:v1'
let box: Box | null = null, me: LetterKey
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(box)) } catch { /* private mode */ } }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const now = () => Date.now() + (box?.skip ?? 0)

function put(from: string, to: string, e: Envelope, sentAt: number, days: number) {
  const id = box!.mail.length, cid = 'practice-' + id
  box!.env[cid] = e; box!.mail.push({ id, from, to, cid, sentAt, arrivesAt: sentAt + days * DAY }); return id
}
async function from(i: number, body: string, sentAt: number, days: number) {
  put(addr(i), PRACTICE_ME, seal({ body, paper: PALS[i].card.paper, from: addr(i), to: PRACTICE_ME }, await keyOf(i), me.pub), sentAt, days)
}

export async function openPractice(): Promise<LetterKey> {
  me = await keyFromSignature(PRACTICE_ME, toHex(nacl.hash(enc.encode('slowmail practice me'))))
  if (box) return me
  try { box = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { box = null }
  if (!box) {
    const t = Date.now()
    box = { skip: 0, card: card('You', ['slow mornings', 'soup', 'a good pen'], ['English'], 'the last thing I mended', 'Pacific North America', 0), pubKey: me.pub, listed: true, people: {}, mail: [], env: {} }
    box.people[addr(0)] = { state: 3, askedAt: t - 9 * DAY, line: '', blocked: false, answered: 0 }
    box.people[addr(1)] = { state: 3, askedAt: t - 6 * DAY, line: '', blocked: false, answered: 0 }
    box.people[addr(2)] = { state: 2, askedAt: t - DAY, line: 'I also mend things. Mostly chairs, and once a kite.', blocked: false, answered: 0 }
    await from(0, 'Hello, you.\n\nI picked your card because you wrote “soup” as if it were a hobby. I think it is one.\n\nI live above a bakery near the water. In the mornings the whole stairwell smells like the inside of a loaf, and by noon it smells like the harbour. I have never decided which one is home.\n\nYou said to ask about the last thing you mended. So: what was it, and did it hold?\n\nTake your time. I like that we have to.\n\nInes', t - 3 * DAY - 7_200_000, 3)
    await from(1, 'Dear you,\n\nI am writing this on the night train, so forgive the handwriting that you cannot see.\n\nThere are four of us in the compartment and nobody has spoken since Poznań. It is a very friendly silence.\n\nWhat do you listen to when you can’t sleep?\n\nTomasz', t - 1.2 * DAY, 3)
    save()
  }
  return me
}
export const skipDay = () => { if (box) { box.skip += DAY; save() } }
export const resetPractice = () => { box = null; localStorage.removeItem(KEY); for (const k of Object.keys(localStorage)) if (k.includes(PRACTICE_ME)) localStorage.removeItem(k) }

const idx = (a: string) => PALS.findIndex((_, i) => addr(i) === a)
/** Sample people say yes after a few seconds, and write back when your letter reaches them. */
async function tick() {
  for (const [a, p] of Object.entries(box!.people)) {
    const i = idx(a)
    if (p.blocked) continue
    if (p.state === 1 && now() - p.askedAt > 6000) p.state = 3
    if (p.state !== 3) continue
    const got = box!.mail.filter(m => m.from === PRACTICE_ME && m.to === a && m.arrivesAt <= now())
    while (p.answered < got.length && p.answered < PALS[i].replies.length) { const n = p.answered++; await from(i, PALS[i].replies[n], got[n].arrivesAt + 3_600_000, 1) }
  }
  save()
}
const act = async (on?: (s: any) => void) => { on?.('chain'); await wait(700) }

export const practice: PostOffice = {
  practice: true, now,
  async load() {
    await tick()
    const people: Person[] = await Promise.all(Object.entries(box!.people).map(async ([who, p]) => ({ who, state: p.blocked ? 0 : p.state, askedAt: p.askedAt, line: p.line, blocked: p.blocked, card: PALS[idx(who)].card, pubKey: (await keyOf(idx(who))).pub })))
    return { mine: { card: box!.card, pubKey: box!.pubKey, listed: box!.listed, removed: false }, people, mail: box!.mail.filter(m => m.sentAt <= now()), openAsks: people.filter(p => p.state === 1).length }
  },
  async rack() { return { cards: await Promise.all(PALS.map(async (p, i) => ({ who: addr(i), pubKey: (await keyOf(i)).pub, card: p.card }))), total: PALS.length } },
  async envelope(cid) { const e = box!.env[cid]; if (!e) throw new Plain('This letter isn’t here.'); return e },
  async pin(c, pubKey, on) { await act(on); Object.assign(box!, { card: c, pubKey, listed: true }); save() },
  async unpin(on) { await act(on); box!.listed = false; save() },
  async ask(to, line, on) {
    await act(on)
    if (Object.values(box!.people).filter(p => p.state === 1).length >= 5) throw new Plain('You have five open requests. Take one back, or wait for an answer.')
    box!.people[to] = { state: 1, askedAt: now(), line, blocked: false, answered: box!.people[to]?.answered ?? 0 }; save()
  },
  async accept(f, on) { await act(on); box!.people[f].state = 3; save() },
  async withdraw(to, on) { await act(on); box!.people[to].state = 0; save() },
  async post(to, e, stamp, on) { await act(on); const id = put(PRACTICE_ME, to, e, now(), [1, 3, 7][stamp]); save(); return id },
  async block(who, on) { await act(on); Object.assign(box!.people[who] ??= { state: 0, askedAt: 0, line: '', blocked: true, answered: 0 }, { state: 0, blocked: true }); save() },
  async unblock(who, on) { await act(on); box!.people[who].blocked = false; save() },
  async curatorPub() { return (await keyOf(50)).pub },
  async report() { await wait(500) },
}
