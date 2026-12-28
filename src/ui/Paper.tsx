import type { ReactNode } from 'react'
import { PAPERS } from '../config'
import type { Postcard } from '../lib/checks'

const Flower = ({ x, y, r, c, s = 1 }: { x: number; y: number; r: number; c: string; s?: number }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
  <path d="M0 0C4 40-6 90 2 150M0 70C16 58 26 60 34 50 24 74 12 78 1 84M-1 104c-14-8-24-4-33-14 8 22 20 26 34 26" fill="#8a9a68" stroke="#6f8052" strokeWidth="1.600" fillOpacity=".55" />
  {[0, 60, 120, 180, 240, 300].map(a => <path key={a} transform={`rotate(${a})`} d="M0 0C-14-12-13-34 0-40 13-34 14-12 0 0Z" fill={c} fillOpacity=".62" stroke={c} strokeWidth=".8" />)}<circle r="6" fill="#b98a35" fillOpacity=".8" /></g>
const STARS = Array.from({ length: 70 }, (_, i) => { const r = (n: number) => { const x = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return x - Math.floor(x) }; return [r(1) * 100, r(2) * 100, .4 + r(3) * 1.1, .25 + r(4) * .6] })

/** Six quiet backgrounds. The text colours are checked against each one. */
export function Paper({ kind, children, className = '' }: { kind: number; children?: ReactNode; className?: string }) {
  return <div className={`paper p${kind} ${className}`}>
    {kind === 3 && <svg className="deco" viewBox="0 0 200 260" aria-hidden="true"><Flower x={132} y={70} r={14} c="#c4606e" /><Flower x={82} y={128} r={-18} c="#7c8fbf" s={.7} /></svg>}
    {kind === 4 && <svg className="deco stars" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{STARS.map(([x, y, , o], i) => <rect key={i} x={x} y={y} width=".35" height=".2" fill="#fff" opacity={o} />)}</svg>}
    <div className="paper-in">{children}</div>
  </div>
}
export const PaperPick = ({ value, onChange }: { value: number; onChange(n: number): void }) => <div className="paper-pick" role="radiogroup" aria-label="Paper">
  {PAPERS.map((p, i) => <button key={p} type="button" role="radio" aria-checked={i === value} aria-label={p} title={p} className={i === value ? 'on' : ''} onClick={() => onChange(i)}><Paper kind={i} /></button>)}</div>

export function PostcardView({ card, sample, children }: { card: Partial<Postcard>; sample?: boolean; children?: ReactNode }) {
  return <Paper kind={card.paper ?? 0} className="postcard">
    <div className="pc-left"><span className="mono">Ask me about</span><p className="hand">{card.askMe || '…'}</p>{children}</div>
    <div className="pc-right">
      <div className="pc-stamp" aria-hidden="true"><svg viewBox="0 0 40 32"><path d="M3 5 17 15Q20 17 23 15L37 5" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /><circle cx="12" cy="21" r="2.200" fill="currentColor" /><circle cx="28" cy="21" r="2.200" fill="currentColor" /></svg></div>
      <h3>{card.nickname || 'Your nickname'}</h3>
      <ul>{(card.loves ?? ['', '', '']).map((l, i) => <li key={i}>{l || <i className="blank" />}</li>)}</ul>
      <p className="mono">{(card.languages ?? []).join(' · ') || 'languages'}</p>
      <p className="mono">{card.region || 'region kept private'}{sample && ' · sample'}</p>
    </div>
  </Paper>
}
