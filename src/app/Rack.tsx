import { useEffect, useMemo, useRef, useState } from 'react'
import { lineProblem } from '../lib/checks'
import { plain } from '../lib/chain'
import { calm, gsap, paperSound } from '../lib/feel'
import { go } from '../lib/router'
import type { RackCard, Step } from '../lib/post'
import { useSlow } from '../lib/store'
import { Otto } from '../ui/Otto'
import { PostcardView } from '../ui/Paper'
import { Button, Icon, Modal, stepText } from '../ui/bits'

const PAGE = 24
export function Rack() {
  const s = useSlow()
  const [cards, setCards] = useState<RackCard[] | null>(null), [total, setTotal] = useState(0), [err, setErr] = useState(''), [off, setOff] = useState(0)
  const [lang, setLang] = useState(''), [i, setI] = useState(0), [ask, setAsk] = useState<RackCard | null>(null), [line, setLine] = useState(''), [step, setStep] = useState<Step | null>(null), [askErr, setAskErr] = useState('')
  const drag = useRef({ x: 0, on: false, moved: 0 }), deck = useRef<HTMLDivElement>(null)
  const load = async (o: number) => { setErr(''); try { const r = await s.office.rack(o, PAGE); setCards(c => (o ? [...(c ?? []), ...r.cards.filter(n => !c?.some(x => x.who === n.who))] : r.cards)); setTotal(r.total); setOff(o + PAGE) } catch (e) { setErr(plain(e).message) } }
  useEffect(() => { setCards(null); setI(0); load(0) }, [s.office])
  const person = (w: string) => s.snap?.people.find(p => p.who === w)
  const others = useMemo(() => (cards ?? []).filter(c => c.who !== s.me && !person(c.who)?.blocked), [cards, s.me, s.snap])
  const langs = useMemo(() => [...new Set(others.flatMap(c => c.card.languages))].sort(), [others])
  const list = lang ? others.filter(c => c.card.languages.includes(lang)) : others
  const at = Math.min(i, Math.max(0, list.length - 1)), top = list[at]
  const move = (d: number) => { const n = Math.max(0, Math.min(list.length - 1, at + d)); if (n !== at) { setI(n); if (n >= list.length - 4 && off < total) load(off) } }
  const send = async () => {
    const p = lineProblem(line); if (p) { setAskErr(p); return }
    setAskErr('')
    try { await s.office.ask(ask!.who, line.trim(), setStep); const n = ask!.card.nickname; setAsk(null); setLine(''); await s.refresh(); s.toast(`Asked ${n}. If they say yes, you’ll find them in your letterbox.`) }
    catch (e) { setAskErr(plain(e).message) }
    setStep(null)
  }
  const st = top && person(top.who)?.state
  const action = !top ? null : !s.me || !s.snap?.mine?.card ? <Button onClick={() => go('/app')} arrow>Pin your card to ask</Button>
    : st === 3 ? <Button onClick={() => go('/app/write/' + top.who)} arrow>Write to {top.card.nickname}</Button>
      : st === 1 ? <Button disabled>Asked. No rush.</Button> : st === 2 ? <Button onClick={() => go('/app')} arrow>They’ve asked you</Button>
        : <Button kind="orange" onClick={() => { setAsk(top); setAskErr('') }}>Ask to write</Button>

  if (err && !cards) return <div className="hold"><Otto mood="waiting" /><h1>{err}</h1><Button onClick={() => load(0)}>Try again</Button></div>
  if (!cards) return <div className="hold"><Otto mood="walking" /><p role="status">Bringing out the cards…</p></div>
  if (!others.length) return <div className="hold"><Otto mood="pinning" /><h1>{s.snap?.mine?.listed ? 'Yours is the first card up.' : 'Pin the first card'}</h1><p>{s.snap?.mine?.listed ? 'Send a friend the link, so somebody can find it.' : 'The rack is empty. Someone has to go first.'}</p>{!s.snap?.mine?.listed && <div className="row center"><Button onClick={() => go('/app')} arrow>Make my card</Button></div>}</div>
  return <div className="rack">
    <div className="rack-head"><h1 className="glow">The rack</h1><label className="mono">Language <select value={lang} onChange={e => { setLang(e.target.value); setI(0) }}><option value="">All</option>{langs.map(l => <option key={l}>{l}</option>)}</select></label></div>
    <div className="deck" ref={deck} tabIndex={0} role="group" aria-roledescription="card stack" aria-label={`Card ${at + 1} of ${list.length}. Use the arrow keys to flip.`}
      onKeyDown={e => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1) }}
      onPointerDown={e => { drag.current = { x: e.clientX, on: true, moved: 0 } }}
      onPointerMove={e => { const d = drag.current; if (!d.on) return; d.moved = e.clientX - d.x; if (Math.abs(d.moved) > 6 && !deck.current!.hasPointerCapture(e.pointerId)) deck.current!.setPointerCapture(e.pointerId); deck.current!.style.setProperty('--drag', d.moved + 'px') }}
      onPointerUp={() => { const d = drag.current; if (!d.on) return; d.on = false; deck.current!.style.setProperty('--drag', '0px'); if (Math.abs(d.moved) > 60) move(d.moved < 0 ? 1 : -1) }} onPointerCancel={() => { drag.current.on = false; deck.current!.style.setProperty('--drag', '0px') }}>
      {list.map((c, n) => { const o = n - at; if (Math.abs(o) > 3) return null; return <div key={c.who} className="deck-card" aria-hidden={o !== 0} style={{ ['--o' as string]: o, ['--a' as string]: Math.abs(o), zIndex: 10 - Math.abs(o) }} onClick={() => o && Math.abs(drag.current.moved) < 7 && move(o)}><PostcardView card={c.card} sample={s.office.practice} /></div> })}
      <div className="rail" aria-hidden="true" />
    </div>
    <div className="deck-foot"><button type="button" className="icon-btn" aria-label="Previous card" disabled={!at} onClick={() => move(-1)}><Icon name="left" /></button>{action}<button type="button" className="icon-btn" aria-label="Next card" disabled={at >= list.length - 1} onClick={() => move(1)}><Icon name="right" /></button></div>
    <p className="mono deck-n" aria-live="polite">{at + 1} / {list.length}{s.snap && s.me ? ` · ${5 - s.snap.openAsks} of 5 requests left` : ''}</p>

    <Modal open={!!ask} onClose={() => !step && setAsk(null)} title={`Ask ${ask?.card.nickname}`}>
      <p>One line about why you’d like to write. {ask?.card.nickname} can say yes, or let it go.</p>
      <label className="field"><span>Your line <em>public on BOT Chain</em></span><textarea autoFocus rows={3} maxLength={140} value={line} onChange={e => { setLine(e.target.value.replace(/\n/g, ' ')); setAskErr('') }} placeholder={`I’d like to hear about ${ask?.card.askMe ?? ''}`} /></label>
      {askErr && <p className="err" role="alert">{askErr}</p>}
      <Button className="big" kind="orange" onClick={send} disabled={!line.trim()} busy={stepText(step)}>Send my request</Button>
      <p className="fine">If nobody answers within 14 days it fades, and your place is free again.</p>
    </Modal>
  </div>
}
