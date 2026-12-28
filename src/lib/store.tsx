import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LIVE } from '../config'
import { chain, connect, onRightChain, plain, signWith, switchChain, wallet } from './chain'
import { makeKey, readRecovery, type LetterKey } from './crypto'
import { openPractice, practice, PRACTICE_ME, resetPractice, skipDay } from './practice'
import { Plain, type PostOffice, type Snapshot } from './post'

const get = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem('slowmail:' + k) ?? '') } catch { return d } }
const set = (k: string, v: unknown) => { try { localStorage.setItem('slowmail:' + k, JSON.stringify(v)) } catch { /* storage full or off */ } }
export const local = { get, set }

export interface Toast { id: number; text: string; bad?: boolean }
interface Slow {
  office: PostOffice; me: string | null; keys: LetterKey[]; backedUp: boolean; snap: Snapshot | null; loadError: string; now: number; rightChain: boolean; toasts: Toast[]
  opened: number[]; hidden: string[]
  connect(): Promise<void>; leave(): void; startPractice(): Promise<void>; nextDay(): Promise<void>; restartPractice(): Promise<void>
  makeKey(on?: (n: 1 | 2) => void): Promise<LetterKey>; keepKey(k: LetterKey[], backedUp: boolean): void; importKeys(text: string, pass?: string): Promise<void>; markBackedUp(): void
  refresh(): Promise<void>; toast(text: string, bad?: boolean): void; markOpened(id: number): void; hide(who: string): void; toChain(): Promise<void>
}
const Ctx = createContext<Slow>(null as any)
export const useSlow = () => useContext(Ctx)

export function SlowProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'chain' | 'practice'>(() => get('mode', 'chain'))
  const [me, setMe] = useState<string | null>(null)
  const [keys, setKeys] = useState<LetterKey[]>([])
  const [backedUp, setBackedUp] = useState(false)
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [loadError, setLoadError] = useState('')
  const [rightChain, setRight] = useState(true)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [opened, setOpened] = useState<number[]>([])
  const [hidden, setHidden] = useState<string[]>([])
  const [now, setNow] = useState(Date.now())
  const office = mode === 'practice' ? practice : chain
  const run = useRef(0)

  const toast = useCallback((text: string, bad = false) => {
    const id = Math.random(); setToasts(t => [...t.slice(-2), { id, text, bad }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), bad ? 7000 : 4200)
  }, [])

  const enter = useCallback((a: string | null) => {
    run.current++; setSnap(null); setLoadError(''); setMe(a)
    setKeys(a ? get('keys:' + a, []) : []); setBackedUp(a ? get('saved:' + a, false) : false)
    setOpened(a ? get('opened:' + a, []) : []); setHidden(a ? get('hidden:' + a, []) : [])
  }, [])

  const refresh = useCallback(async () => {
    if (!me || (mode === 'chain' && !LIVE)) return
    const r = run.current
    try { const s = await office.load(me); if (r === run.current) { setSnap(s); setLoadError(''); setNow(office.now()) } }
    catch (e) { if (r === run.current) setLoadError(plain(e).message) }
  }, [me, mode, office])

  // Come back to where you were.
  useEffect(() => {
    if (mode === 'practice') { openPractice().then(k => { enter(PRACTICE_ME); setKeys([k]); setBackedUp(true) }); return }
    if (!wallet()) return
    connect(true).then(a => { if (a && get('stay', false)) enter(a) }).catch(() => {})
    onRightChain().then(setRight).catch(() => {})
    const w = wallet()!
    const acc = (a: string[]) => { if (get('stay', false)) enter(a[0]?.toLowerCase() ?? null) }
    const ch = (id: string) => onRightChain().then(setRight).catch(() => setRight(!!id))
    w.on?.('accountsChanged', acc); w.on?.('chainChanged', ch)
    return () => { w.removeListener?.('accountsChanged', acc); w.removeListener?.('chainChanged', ch) }
  }, [mode, enter])

  useEffect(() => {
    refresh()
    const t = setInterval(() => { setNow(office.now()); if (!document.hidden) refresh() }, mode === 'practice' ? 4000 : 25000)
    const f = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [refresh, office, mode])

  const keepKey = useCallback((k: LetterKey[], saved: boolean) => {
    setKeys(old => {
      const all = [...k, ...old.filter(o => !k.some(n => n.pub === o.pub))]
      for (const a of new Set(all.map(x => x.address))) set('keys:' + a, all.filter(x => x.address === a))
      return all
    })
    setBackedUp(saved); if (me) set('saved:' + me, saved)
  }, [me])

  const value = useMemo<Slow>(() => ({
    office, me, keys, backedUp, snap, loadError, now, rightChain, toasts, opened, hidden, toast, refresh, keepKey,
    async connect() {
      if (!wallet()) throw new Plain('MetaMask isn’t installed in this browser.')
      try { const a = await connect(); set('stay', true); if (!(await onRightChain())) await switchChain(); setRight(true); enter(a) } catch (e) { throw plain(e) }
    },
    async toChain() { try { await switchChain(); setRight(true) } catch (e) { toast(plain(e).message, true) } },
    leave() { set('stay', false); set('mode', 'chain'); setMode('chain'); enter(null) },
    async startPractice() { set('mode', 'practice'); setMode('practice') },
    async nextDay() { skipDay(); setNow(office.now()); await refresh() },
    async restartPractice() { resetPractice(); const k = await openPractice(); enter(PRACTICE_ME); setKeys([k]); setBackedUp(true); setNow(office.now()) },
    makeKey: on => makeKey(me!, m => signWith(me!, m), on),
    async importKeys(text, pass) {
      const k = (await readRecovery(text, pass)).filter(x => x.address === me)
      if (!k.length) throw new Plain('This recovery file belongs to a different wallet.')
      if (snap?.mine && !k.some(x => x.pub === snap.mine!.pubKey) && !keys.some(x => x.pub === snap.mine!.pubKey)) { keepKey(k, false); throw new Plain('This file has an older key. It opens older letters, but not the newest ones.') }
      keepKey(k, true)
    },
    markBackedUp() { setBackedUp(true); set('saved:' + me, true) },
    markOpened(id) { setOpened(o => { if (o.includes(id)) return o; const n = [...o, id]; set('opened:' + me, n); return n }) },
    hide(who) { setHidden(h => { const n = [...h, who]; set('hidden:' + me, n); return n }) },
  }), [office, me, keys, backedUp, snap, loadError, now, rightChain, toasts, opened, hidden, toast, refresh, keepKey, enter])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
