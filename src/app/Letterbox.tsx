import { useEffect, useMemo, useRef, useState } from 'react'
import { DAY } from '../config'
import { plain } from '../lib/chain'
import { makeReport, open, type Letter } from '../lib/crypto'
import { calm, day, gsap, left, paperSound, short } from '../lib/feel'
import { placeOf } from '../lib/regions'
import { go } from '../lib/router'
import type { Mail, Person, Step } from '../lib/post'
import { useSlow } from '../lib/store'
import { MapStrip } from '../ui/MapStrip'
import { Otto } from '../ui/Otto'
import { Paper } from '../ui/Paper'
import { Button, Icon, Modal, stampIcon, stepText } from '../ui/bits'

const stampOf = (m: Mail) => { const d = Math.round((m.arrivesAt - m.sentAt) / DAY); return d <= 1 ? 0 : d <= 3 ? 1 : 2 }
type Tab = 'way' | 'here' | 'kept'

export function Letterbox({ id }: { id: number | null }) {
  const s = useSlow(), snap = s.snap!, me = s.me!
  const who = (a: string) => snap.people.find(p => p.who === a), nameOf = (a: string) => (a === me ? 'You' : who(a)?.card?.nickname ?? short(a))
  const g = useMemo(() => {
    const m = [...snap.mail].sort((a, b) => b.sentAt - a.sentAt), way = m.filter(x => x.arrivesAt > s.now).sort((a, b) => a.arrivesAt - b.arrivesAt)
    const here = m.filter(x => x.arrivesAt <= s.now && x.to === me && !s.opened.includes(x.id))
    return { way, here, kept: m.filter(x => x.arrivesAt <= s.now && !here.includes(x)) }
  }, [snap, s.now, s.opened])
  const [tab, setTab] = useState<Tab>(g.here.length ? 'here' : g.way.length ? 'way' : 'kept')
  const asks = snap.people.filter(p => p.state === 2 && !s.hidden.includes(p.who)), sentAsks = snap.people.filter(p => p.state === 1), pals = snap.people.filter(p => p.state === 3)
  const [step, setStep] = useState<[string, Step | null]>(['', null])
  const act = async (k: string, f: (on: (x: Step) => void) => Promise<void>, done: string) => { try { setStep([k, 'wallet']); await f(x => setStep([k, x])); await s.refresh(); s.toast(done) } catch (e) { s.toast(plain(e).message, true) } setStep(['', null]) }
  const cur = id === null ? undefined : snap.mail.find(m => m.id === id)
  const list = g[tab]
  return <div className={`box ${cur ? 'has-letter' : ''}`}>
    <aside className="box-list">
      {asks.map(p => <article className="ask" key={p.who}><p className="mono">{p.card?.nickname ?? short(p.who)} would like to write</p><blockquote>{p.line}</blockquote>
        {p.card && <p className="fine">Loves {p.card.loves.join(', ')}. Writes in {p.card.languages.join(', ')}.</p>}
        <div className="row"><Button kind="orange" busy={step[0] === p.who && stepText(step[1])} onClick={() => act(p.who, on => s.office.accept(p.who, on), `You and ${p.card?.nickname ?? 'they'} are pen pals now.`)}>Yes, write to me</Button><Button kind="ghost" disabled={step[0] === p.who} onClick={() => { s.hide(p.who); s.toast('Let go. They won’t be told.') }}>Let it go</Button></div></article>)}
      <div className="tabs" role="tablist">{([['way', 'On the way'], ['here', 'Arrived'], ['kept', 'Kept']] as [Tab, string][]).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}{g[k].length > 0 && <b>{g[k].length}</b>}</button>)}</div>
      <ul className="mails">{list.map(m => { const out = m.from === me, o = out ? m.to : m.from, i = stampOf(m); return <li key={m.id}><button type="button" className={`mail ${tab} ${id === m.id ? 'on' : ''}`} onClick={() => go('/l/' + m.id)}>
        <span className="mail-ic"><Icon name={stampIcon(i)} size={20} /></span><span className="mail-t"><b>{out ? 'To ' : ''}{nameOf(o)}</b><small>{tab === 'way' ? left(m.arrivesAt - s.now) : tab === 'here' ? 'Waiting for you to open it' : day(m.arrivesAt)}</small>{tab === 'way' && <i className="mail-bar"><i style={{ width: (s.now - m.sentAt) / (m.arrivesAt - m.sentAt) * 100 + '%' }} /></i>}</span></button></li> })}
        {!list.length && <li className="none">{tab === 'way' ? 'Nothing on the road.' : tab === 'here' ? 'Nothing new. It’ll come.' : 'Letters you’ve opened stay here.'}</li>}</ul>
      <h2>Pen pals</h2>
      <ul className="pals">{pals.map(p => <li key={p.who}><span className="av">{(p.card?.nickname ?? '?')[0]}</span><span>{p.card?.nickname ?? short(p.who)}</span><Button kind="dark" onClick={() => go('/app/write/' + p.who)}>Write</Button><PalMenu p={p} /></li>)}
        {sentAsks.map(p => <li key={p.who} className="soft"><span className="av">{(p.card?.nickname ?? '?')[0]}</span><span>{p.card?.nickname ?? short(p.who)}<small>Asked {day(p.askedAt)}</small></span><Button kind="ghost" busy={step[0] === p.who && stepText(step[1])} onClick={() => act(p.who, on => s.office.withdraw(p.who, on), 'Request taken back.')}>Take back</Button></li>)}
        {!pals.length && !sentAsks.length && <li className="none">Nobody yet.</li>}</ul>
      <Button kind="dark" className="big" onClick={() => go('/rack')} arrow>Find someone on the rack</Button>
    </aside>
    <section className="box-main">{id !== null && !cur ? <div className="hold"><Otto mood="waiting" /><h1>This letter isn’t yours.</h1><p>Only the two people it belongs to can see it here.</p><Button onClick={() => go('/app')}>Back to my letterbox</Button></div>
      : cur ? <LetterView key={cur.id} m={cur} other={who(cur.from === me ? cur.to : cur.from)} thread={snap.mail.filter(x => [x.from, x.to].sort().join() === [cur.from, cur.to].sort().join())} />
        : <Quiet way={g.way} here={g.here} pals={pals} />}</section>
  </div>
}

/** Nothing selected: show the nearest journey, or a nudge. */
function Quiet({ way, here, pals }: { way: Mail[]; here: Mail[]; pals: Person[] }) {
  const s = useSlow(), next = way[0]
  const place = (a: string) => placeOf(a === s.me ? s.snap!.mine?.card?.region : s.snap!.people.find(p => p.who === a)?.card?.region, a)
  const n = here[0] && s.snap!.people.find(p => p.who === here[0].from)?.card?.nickname
  return <>{next && <MapStrip mail={next} a={place(next.from)} b={place(next.to)} now={s.now} stamp={stampOf(next)} />}
    <div className="hold inner"><Otto mood={here.length ? 'arrived' : pals.length ? 'waiting' : 'pinning'} progress={here.length ? 100 : 0} />
      <h1>{here.length ? (here.length === 1 ? `A letter from ${n ?? 'your pen pal'} is here.` : `${here.length} letters are here.`) : pals.length ? 'All quiet. A good evening to write.' : 'Your letterbox is ready.'}</h1>
      <div className="row center">{here.length ? <Button kind="orange" className="big" onClick={() => go('/l/' + here[0].id)}>Go and see</Button> : pals.length ? <Button className="big" onClick={() => go('/app/write/' + pals[0].who)}>Write to {pals[0].card?.nickname ?? 'your pen pal'}</Button> : <Button className="big" onClick={() => go('/rack')} arrow>Browse the rack</Button>}</div></div></>
}

function PalMenu({ p, letter, body }: { p: Person; letter?: Mail; body?: boolean }) {
  const s = useSlow(), [o, setO] = useState<'' | 'block' | 'report'>(''), [step, setStep] = useState<Step | null>(null), [err, setErr] = useState(''), [gone, setGone] = useState(false)
  const n = p.card?.nickname ?? 'this person'
  const block = async () => { setErr(''); try { await s.office.block(p.who, setStep); setGone(true); setTimeout(async () => { setO(''); setGone(false); await s.refresh(); go('/app') }, calm() ? 900 : 3000) } catch (e) { setErr(plain(e).message) } setStep(null) }
  const report = async () => { setErr(''); setStep('checking'); try { const pub = await s.office.curatorPub(); if (!pub) throw new Error('The curator can’t receive reports yet. You can still block.'); const e = await s.office.envelope(letter!.cid); await s.office.report(makeReport(letter!.id, letter!.from, letter!.to, letter!.cid, e, s.keys, pub)); setO(''); s.toast(s.office.practice ? 'Practice report. Nothing was sent.' : 'Reported. The curator can open this one letter.') } catch (e: any) { setErr(e.message) } setStep(null) }
  return <>{body && <button type="button" className="text" onClick={() => setO('report')}>Report this letter</button>}<button type="button" className={body ? 'text' : 'icon-btn'} aria-label={`Block ${n}`} title={`Block ${n}`} onClick={() => setO('block')}>{body ? 'Block' : <Icon name="more" size={20} />}</button>
    <Modal open={o === 'block'} onClose={() => !step && !gone && setO('')} title={gone ? 'Done' : `Block ${n}?`}><div className="modal-otto"><Otto mood={gone ? 'blocked' : 'waiting'} /></div>{gone ? <p role="status">You won’t hear from {n} again.</p> : <><p>You stop being pen pals at once, and neither of you can write or ask again. {n} won’t get a message, but blocks can be read from the contract.</p>{err && <p className="err" role="alert">{err}</p>}<div className="row"><Button kind="orange" onClick={block} busy={stepText(step)}>Block {n}</Button><Button kind="ghost" disabled={!!step} onClick={() => setO('')}>Keep writing</Button></div></>}</Modal>
    <Modal open={o === 'report'} onClose={() => !step && setO('')} title="Report this letter?"><p>The curator will be able to read this one letter, and no others. They can take {n}’s card off the rack.</p>{err && <p className="err" role="alert">{err}</p>}<div className="row"><Button kind="orange" onClick={report} busy={!!step && 'Sending…'}>Send it to the curator</Button><Button kind="ghost" onClick={() => setO('')}>Keep it private</Button></div></Modal></>
}

function LetterView({ m, other, thread }: { m: Mail; other?: Person; thread: Mail[] }) {
  const s = useSlow(), me = s.me!, mine = m.from === me, here = m.arrivesAt <= s.now, seen = mine || s.opened.includes(m.id)
  const [l, setL] = useState<Letter | null>(null), [err, setErr] = useState(''), [show, setShow] = useState(seen), [fresh, setFresh] = useState(false)
  const n = other?.card?.nickname ?? 'your pen pal'
  const place = (a: string) => placeOf(a === me ? s.snap!.mine?.card?.region : other?.card?.region, a)
  useEffect(() => { if (!here && !mine) return; let on = true; s.office.envelope(m.cid).then(e => open(e, s.keys, m.from, m.to)).then(x => on && setL(x)).catch(e => on && setErr(e.message)); return () => { on = false } }, [m.cid, here, s.keys])
  const paper = l && <Paper kind={l.paper} className={`letter ${fresh ? 'fresh' : ''}`}><p className="mono to">{mine ? `To ${n}` : `From ${n}`} · {day(m.sentAt)}</p><div className="body">{l.body}</div></Paper>
  return <div className="view">
    <button type="button" className="back narrow" onClick={() => go('/app')}><Icon name="left" size={18} />Letterbox</button>
    <MapStrip mail={m} a={place(m.from)} b={place(m.to)} now={s.now} stamp={stampOf(m)} />
    {thread.length > 1 && <nav className="thread mono" aria-label={`Letters with ${n}`}>{thread.map((t, i) => <button key={t.id} type="button" className={t.id === m.id ? 'on' : ''} aria-current={t.id === m.id} onClick={() => go('/l/' + t.id)}>{i + 1}. {t.from === me ? 'You' : n}</button>)}</nav>}
    {err ? <div className="hold inner"><Otto mood="resting" night /><h1>{err}</h1>{/key/.test(err) && <Button onClick={() => go('/app/key')}>Recovery file</Button>}</div>
      : !here && !mine ? <div className="hold inner"><h1>{n} wrote to you.</h1><p>It opens {day(m.arrivesAt)}. Nothing to do until then.</p></div>
        : show ? <>{paper ?? <p className="hold" role="status">Unfolding…</p>}{l && !mine && <div className="after"><Button kind="orange" className="big" onClick={() => go('/app/write/' + m.from)} disabled={other?.state !== 3} arrow>Write back</Button>{other && <span className="row"><PalMenu p={other} letter={m} body /></span>}</div>}</>
          : <Flap from={n} stamp={stampOf(m)} ready={!!l} paper={l?.paper ?? 0} onOpen={() => { setFresh(true); setShow(true); s.markOpened(m.id) }} />}
  </div>
}

/** Lift the flap yourself: drag it up, or press the button. */
function Flap({ from, stamp, ready, paper, onOpen }: { from: string; stamp: number; ready: boolean; paper: number; onOpen(): void }) {
  const root = useRef<HTMLDivElement>(null), flap = useRef<HTMLButtonElement>(null), a = useRef({ y: 0, on: false, deg: 0 }), done = useRef(false)
  const set = (deg: number) => { a.current.deg = deg; gsap.set(flap.current, { rotateX: deg, zIndex: deg > 90 ? 1 : 5 }); root.current?.classList.toggle('lifting', deg > 6) }
  const finish = async () => {
    if (done.current || !ready) return; done.current = true; paperSound('open')
    if (calm()) return onOpen()
    const q = gsap.utils.selector(root.current), o = { d: a.current.deg }
    await gsap.timeline().to(o, { d: 180, duration: .45, ease: 'power2.out', onUpdate: () => set(o.d) })
      .to(q('.big-paper'), { yPercent: -78, duration: .75, ease: 'back.out(1.2)' }).set(q('.big-paper'), { zIndex: 9 })
      .to(q('.big-env > :not(.big-paper)'), { y: 160, opacity: 0, duration: .45, ease: 'power2.in' }).to(q('.big-paper'), { yPercent: -10, scale: 1.06, duration: .4, ease: 'power2.inOut' }, '<.1')
      .call(() => paperSound('fold')).to(q('.big-paper'), { scaleY: 1.5, opacity: 0, duration: .28, ease: 'power2.in' })
    onOpen()
  }
  const drop = () => { if (!a.current.on) return; a.current.on = false; if (a.current.deg > 65) finish(); else { const o = { d: a.current.deg }; gsap.to(o, { d: 0, duration: .5, ease: 'elastic.out(1,.6)', onUpdate: () => set(Math.max(0, o.d)) }) } }
  return <div className="flap-stage" ref={root}><div className="big-env">
    <div className="be-back" /><div className="big-paper"><Paper kind={paper} /></div><div className="be-front"><svg viewBox="0 0 600 340" preserveAspectRatio="none" aria-hidden="true"><path d="M10 332 L250 150 M590 332 L350 150" /></svg><span className="mono">From {from}</span></div>
    <button type="button" ref={flap} className="be-flap" aria-label="Lift the flap to open the letter"
      onPointerDown={e => { if (done.current) return; a.current = { ...a.current, y: e.clientY, on: true }; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => { if (a.current.on) set(Math.max(0, Math.min(175, (a.current.y - e.clientY) * .85))) }} onPointerUp={drop} onPointerCancel={drop} onClick={e => { if (e.detail === 0) finish() }}>
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H600L322 208Q300 224 278 208Z" /></svg><span className="wax" data-stamp={stamp}><Icon name={stampIcon(stamp)} size={30} /></span></button>
  </div><p className="fine">Drag the flap up to break the seal.</p><Button onClick={finish} disabled={!ready}>{ready ? 'Open it' : 'Fetching…'}</Button></div>
}
