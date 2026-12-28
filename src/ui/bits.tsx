import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { STAMPS } from '../config'
import { Link } from '../lib/router'
import type { Step } from '../lib/post'

export const Arrow = () => <svg className="arrow" viewBox="0 0 14 10" width="13" height="10" aria-hidden="true"><path d="M1 5h11M8.500 1.500 12 5 8.500 8.500" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" /></svg>
type B = { kind?: 'paper' | 'orange' | 'dark' | 'ink' | 'ghost'; arrow?: boolean; busy?: string | false }
export function Button({ kind = 'paper', arrow, busy, children, className = '', disabled, ...p }: B & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} disabled={disabled || !!busy} className={`btn ${kind} ${className}`}>{busy ? <><i className="spin" />{busy}</> : <>{children}{arrow && <Arrow />}</>}</button>
}
export const LinkButton = ({ to, kind = 'paper', children, arrow = true, className = '' }: { to: string; kind?: B['kind']; children: ReactNode; arrow?: boolean; className?: string }) => <Link to={to} className={`btn ${kind} ${className}`}>{children}{arrow && <Arrow />}</Link>
export const stepText = (s: Step | null) => (s === 'checking' ? 'Checking…' : s === 'wallet' ? 'Confirm in your wallet' : s === 'chain' ? 'Posting to BOT Chain…' : false)

const ICON: Record<string, ReactNode> = {
  swift: <path d="M2 10c5-2 7-1 9 3 2-5 6-7 11-7-4 2-5 5-6 9l-3-2-2 4c-1-5-4-7-9-7Z" fill="currentColor" stroke="none" />,
  bicycle: <><circle cx="6" cy="16" r="4" /><circle cx="18" cy="16" r="4" /><path d="m6 16 4-8h6l-4 8H6m12 0-3-10h3M8 8h4" /></>,
  snail: <><path d="M2 19h15c4 0 5-3 4-8m0 0 2-4m-2 4-3-3" /><path d="M10 13c0-2 3-2 3 .500s-5 3.500-6 0 2-7 6-6 5 6 2 11" /></>,
  letter: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 8 8 6 8-6" /></>, lock: <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.500" /></>, sound: <path d="M4 9v6h4l5 4V5L8 9H4Zm12 0c2 2 2 4 0 6m2-9c4 4 4 8 0 12" />, mute: <path d="M4 9v6h4l5 4V5L8 9H4Zm12 1 5 5m0-5-5 5" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>, more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />, close: <path d="m6 6 12 12M18 6 6 18" />, left: <path d="m14 6-6 6 6 6" />, right: <path d="m10 6 6 6-6 6" />, key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8m-3 3 3 3" /></>, pin: <path d="M9 3h6l-1 6 4 4H6l4-4-1-6Zm3 10v8" />,
}
export const Icon = ({ name, size = 20 }: { name: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[name]}</svg>
export const stampIcon = (i: number) => STAMPS[i].name.toLowerCase()

export function StampFace({ i, size = 64 }: { i: number; size?: number }) {
  const s = STAMPS[i]
  return <span className="stamp-face" style={{ ['--ink' as string]: s.ink, width: size, height: size * 1.18 }}><span><Icon name={stampIcon(i)} size={size * .46} /><b>{s.days}</b><small>{s.days === 1 ? 'day' : 'days'}</small></span></span>
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose(): void; title: string; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { const x = d.current!; if (open && !x.open) x.showModal(); if (!open && x.open) x.close() }, [open])
  return <dialog ref={d} className="modal" onClose={onClose} onClick={e => { if (e.target === d.current) onClose() }} aria-label={title}>
    {open && <div className="modal-in"><header><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button></header>{children}</div>}
  </dialog>
}
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true } catch { return false } }
