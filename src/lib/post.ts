import type { Postcard } from './checks'
import type { Envelope, Report } from './crypto'

export interface Person { who: string; /** 0 none, 1 I asked, 2 they asked, 3 pen pals */ state: number; askedAt: number; line: string; card: Postcard | null; pubKey: string; blocked: boolean }
export interface Mail { id: number; from: string; to: string; cid: string; sentAt: number; arrivesAt: number }
export interface RackCard { who: string; pubKey: string; card: Postcard }
export interface Mine { card: Postcard | null; pubKey: string; listed: boolean; removed: boolean }
export interface Snapshot { mine: Mine | null; people: Person[]; mail: Mail[]; openAsks: number }
export type Step = 'checking' | 'wallet' | 'chain'

/** The chain and the practice letterbox both speak this. */
export interface PostOffice {
  practice: boolean
  now(): number
  load(me: string): Promise<Snapshot>
  rack(offset: number, limit: number): Promise<{ cards: RackCard[]; total: number }>
  envelope(cid: string): Promise<Envelope>
  pin(card: Postcard, pubKey: string, on?: (s: Step) => void): Promise<void>
  unpin(on?: (s: Step) => void): Promise<void>
  ask(to: string, line: string, on?: (s: Step) => void): Promise<void>
  accept(from: string, on?: (s: Step) => void): Promise<void>
  withdraw(to: string, on?: (s: Step) => void): Promise<void>
  /** Returns the new letter's number. */
  post(to: string, e: Envelope, stamp: number, on?: (s: Step) => void): Promise<number>
  block(who: string, on?: (s: Step) => void): Promise<void>
  unblock(who: string, on?: (s: Step) => void): Promise<void>
  curatorPub(): Promise<string | null>
  report(r: Report): Promise<void>
}
/** Errors people can read and act on. */
export class Plain extends Error { constructor(m: string, public cancelled = false) { super(m) } }
