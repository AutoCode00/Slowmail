import { useState } from 'react'
import { CHAIN, CONTRACT, HAS_CONTRACT, LINKS } from '../config'
import type { Stats } from '../lib/chain'
import { calm, gsap, short } from '../lib/feel'
import { Link } from '../lib/router'
import { Otto } from '../ui/Otto'
import { copy, Icon } from '../ui/bits'

/** BOT Chain's own mark, from their brand kit. */
const BotMark = () => <g transform="translate(72 58) scale(.36)" fill="#111"><BotPath /></g>
import { BotPath } from './BotPath'

/** The back of a posted envelope. BOT Chain is the postmark. */
export function Footer({ s }: { s: Stats | null }) {
  const [done, setDone] = useState(false)
  const thump = (e: React.SyntheticEvent<HTMLElement>) => { if (!calm()) gsap.fromTo(e.currentTarget.querySelector('svg'), { scale: 1.35, rotate: -22, opacity: .2 }, { scale: 1, rotate: -9, opacity: 1, duration: .38, ease: 'power4.in', overwrite: true }) }
  return <footer className="foot">
    <div className="foot-top wrap"><div className="foot-otto"><Otto mood="waiting" stamp={2} /></div>
      <svg className="foot-box" viewBox="0 0 110 170" aria-hidden="true"><path d="M50 96h10v74H50z" fill="#5a4a40" /><path d="M10 40q0-32 32-32h26q32 0 32 32v58H10z" fill="#33485C" /><path d="M10 40q0-32 32-32t32 32v58H10z" fill="#466480" /><path d="M24 44h36" stroke="#17222c" strokeWidth="6" strokeLinecap="round" /><path d="M100 46h8V24h-14" stroke="#F60" strokeWidth="5" fill="none" /></svg></div>
    <div className="foot-env">
      <svg className="foot-flap" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1440L770 236Q720 258 670 236Z" fill="#D94F00" /><path d="M0 0H1440L770 226Q720 248 670 226Z" fill="#F56206" /></svg>
      <div className="wrap foot-grid">
        <div className="foot-from"><span className="mono">Return address</span>
          <p className="foot-addr">SlowPost{HAS_CONTRACT ? <> · <button type="button" onClick={async () => { if (await copy(CONTRACT)) { setDone(true); setTimeout(() => setDone(false), 1600) } }} aria-label="Copy the contract address">{short(CONTRACT)}<Icon name="copy" size={16} /></button></> : ' · opening soon'}</p>
          <span className="sr" aria-live="polite">{done ? 'Copied' : ''}</span>
          {HAS_CONTRACT ? <a className="btn ink" href={LINKS.contract} target="_blank" rel="noopener">{done ? 'Address copied' : 'View on explorer ↗'}</a> : <a className="btn ink" href={CHAIN.scan} target="_blank" rel="noopener">Open the explorer ↗</a>}
          <p className="mono foot-live">{s ? <>{s.posted} letters posted · {s.onTheWay} on the way · {s.pairs} pen pals</> : 'letters posted · on the way · pen pals'}</p>
        </div>
        <a className="postmark" href={LINKS.bot} target="_blank" rel="noopener" aria-label="BOT Chain, opens in a new tab" onPointerEnter={thump} onFocus={thump}>
          <svg viewBox="0 0 330 190"><defs><path id="ring" d="M95 95m-67 0a67 67 0 1 1 134 0a67 67 0 1 1-134 0" /></defs>
            <g fill="none" stroke="#111" strokeWidth="3"><circle cx="95" cy="95" r="88" /><circle cx="95" cy="95" r="54" strokeWidth="2" />{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M186 ${55 + i * 20}q18-11 36 0t36 0 36 0 30 0`} />)}</g>
            <text className="mono"><textPath href="#ring" textLength="405">CHAIN ID {CHAIN.id} · BOT CHAIN · CHAIN ID {CHAIN.id} ·</textPath></text><BotMark /></svg></a>
        <nav className="foot-links mono" aria-label="Footer">
          <Link to="/rack">The rack</Link><Link to="/#safety">Safety</Link><Link to="/#faq">FAQ</Link><a href={LINKS.docs} target="_blank" rel="noopener">BOT Chain docs</a><a href={LINKS.faucet} target="_blank" rel="noopener">Faucet</a><a href={LINKS.telegram} target="_blank" rel="noopener">Telegram</a><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
      </div>
      <div className="wrap foot-end mono"><span>© 2026 Slowmail · no rush</span></div>
    </div>
  </footer>
}
