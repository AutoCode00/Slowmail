import { useEffect, useRef, useState } from 'react'
import { DAY, FREE_LINK_AFTER, STAMPS } from '../config'
import { contactIn } from '../lib/checks'
import { plain } from '../lib/chain'
import { seal } from '../lib/crypto'
import { calm, day, gsap, paperSound } from '../lib/feel'
import { go } from '../lib/router'
import type { Step } from '../lib/post'
import { local, useSlow } from '../lib/store'
import { Otto, type Mood } from '../ui/Otto'
import { Paper, PaperPick } from '../ui/Paper'
import { Button, Icon, StampFace, stepText } from '../ui/bits'

const MAX = 12000
export function Write({ to }: { to: string }) {
  const s = useSlow(), p = s.snap!.people.find(x => x.who === to), k = `draft:${s.me}:${to}`
  const [d, setD] = useState(() => local.get(k, { body: '', paper: s.snap?.mine?.card?.paper ?? 0, stamp: 1 }))
  const [stage, setStage] = useState<'write' | 'folding' | 'sealed'>('write'), [mood, setMood] = useState<Mood>('waiting'), [step, setStep] = useState<Step | null>(null), [err, setErr] = useState(''), [saved, setSaved] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const t = setTimeout(() => { local.set(k, d); setSaved(!!d.body) }, 400); setSaved(false); return () => clearTimeout(t) }, [d])
  useEffect(() => { const a = area.current; if (a) { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px' } }, [d.body, stage])
  if (!p || p.state !== 3) return <div className="hold"><Otto mood="waiting" /><h1>You two aren’t pen pals.</h1><p>Both of you have to agree before a letter can be posted.</p><Button onClick={() => go('/rack')}>Back to the rack</Button></div>

  const name = p.card?.nickname ?? 'your pen pal', sent = s.snap!.mail.filter(m => m.from === s.me && m.to === to).length
  const found = sent < FREE_LINK_AFTER ? contactIn(d.body) : null
  const words = d.body.trim() ? d.body.trim().split(/\s+/).length : 0, stamp = STAMPS[d.stamp]

  const fold = async () => {
    setErr(''); setStage('folding'); setMood('filling')
    await new Promise(r => setTimeout(r, 30))
    if (calm()) { setMood('sealed'); setStage('sealed'); return }
    const q = gsap.utils.selector(box.current)
    paperSound('fold'); setTimeout(() => paperSound('fold'), 560)
    await gsap.timeline()
      .from(q('.sheet'), { scale: 1.12, opacity: 0, duration: .35, ease: 'power2.out' })
      .to(q('.sheet .t3'), { rotateX: 178, duration: .55, ease: 'power2.inOut' })
      .to(q('.sheet .t1'), { rotateX: -178, duration: .55, ease: 'power2.inOut' })
      .to(q('.sheet'), { y: () => q('.fold-otto')[0].getBoundingClientRect().top - q('.sheet')[0].getBoundingClientRect().top - q('.sheet')[0].getBoundingClientRect().height * .1, scale: .34, duration: .7, ease: 'power3.in' }, '+=.05')
      .to(q('.sheet'), { y: '+=70', opacity: 0, duration: .25, ease: 'power1.in' })
    setMood('sealed'); setTimeout(() => paperSound('fold'), 380); setStage('sealed')
  }
  const post = async () => {
    setErr('')
    try {
      const key = s.keys.find(x => x.pub === s.snap!.mine!.pubKey)!
      const id = await s.office.post(to, seal({ body: d.body.trim(), paper: d.paper, from: s.me!, to }, key, p.pubKey), d.stamp, setStep)
      localStorage.removeItem('slowmail:' + k); setMood('walking')
      if (!calm()) await gsap.to(box.current!.querySelector('.fold-otto'), { x: innerWidth * .7, duration: 1.7, ease: 'power1.in' })
      await s.refresh(); s.toast(`On its way. It arrives ${day(s.office.now() + stamp.days * DAY)}.`); go('/l/' + id)
    } catch (e) { setErr(plain(e).message + ' Your draft is saved here.'); setMood('sealed') }
    setStep(null)
  }

  if (stage !== 'write') return <div className="fold" ref={box}>
    {stage === 'folding' && <div className="sheet" aria-hidden="true">{[1, 2, 3].map(n => <div key={n} className={`t${n}`}><Paper kind={d.paper} /></div>)}</div>}
    <div className="fold-otto"><Otto mood={mood} stamp={d.stamp} label={mood === 'sealed' ? 'Otto, sealed and proud' : 'Otto'} /></div>
    <div className={`fold-copy ${stage}`}>{stage === 'sealed' && <><h1>Sealed, for {name} only.</h1><p>By {stamp.name.toLowerCase()} it arrives {day(s.now + stamp.days * DAY)}. Once posted, it can’t be taken back.</p>{err && <p className="err" role="alert">{err}</p>}
      <div className="row center"><Button kind="ghost" disabled={!!step} onClick={() => { setStage('write'); setMood('waiting') }}>Unfold it</Button><Button kind="orange" className="big" onClick={post} busy={stepText(step)}>{err ? 'Post it again' : 'Post it'}</Button></div></>}</div>
  </div>

  return <div className="write">
    <div className="write-paper">
      <Paper kind={d.paper} className="sheet-live"><p className="mono to">To {name}{sent < FREE_LINK_AFTER ? ` · letter ${['one', 'two', 'three'][sent]}` : ''}</p>
        <textarea ref={area} autoFocus maxLength={MAX} value={d.body} aria-label={`Letter to ${name}`} placeholder={`Dear ${name},`} onChange={e => setD({ ...d, body: e.target.value })} /></Paper>
      <p className="mono under-paper"><span>{words} {words === 1 ? 'word' : 'words'}</span><span aria-live="polite">{d.body.length > MAX - 500 ? `${MAX - d.body.length} characters left` : saved ? 'Draft saved in this browser' : ''}</span></p>
    </div>
    <aside className="write-side">
      <button type="button" className="back" onClick={() => go('/app')}><Icon name="left" size={18} />Letterbox</button>
      <div className="wide-only"><Otto mood={d.body ? 'filling' : 'waiting'} stamp={d.stamp} /></div>
      <section><h2>Paper</h2><PaperPick value={d.paper} onChange={paper => setD({ ...d, paper })} /></section>
      <section><h2>Stamp</h2><div className="stamp-pick" role="radiogroup" aria-label="Stamp">{[2, 1, 0].map(i => <button key={i} type="button" role="radio" aria-checked={d.stamp === i} className={d.stamp === i ? 'on' : ''} onClick={() => setD({ ...d, stamp: i })}><StampFace i={i} size={54} /><span><b>{STAMPS[i].name}</b>{STAMPS[i].note}</span></button>)}</div></section>
      {found && <p className="err" role="alert"><b>Save that for letter four.</b> The first three can’t have links, emails, phone numbers or handles.</p>}
      <Button className="big" onClick={fold} disabled={!d.body.trim() || !!found}>Fold it</Button>
      {p.card && <p className="fine">{name} says: ask me about {p.card.askMe.replace(/[.?!]$/, '')}.</p>}
    </aside>
  </div>
}
