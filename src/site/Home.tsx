import { useEffect, useMemo, useRef, useState } from 'react'
import { HAS_CONTRACT, STAMPS } from '../config'
import { stats, travelling, type Stats } from '../lib/chain'
import { calm, gsap, ScrollTrigger, useGSAP } from '../lib/feel'
import { placeOf } from '../lib/regions'
import { Globe, type Arc } from '../ui/Globe'
import { Otto, type Mood } from '../ui/Otto'
import { PostcardView } from '../ui/Paper'
import { Icon, LinkButton, stampIcon, StampFace } from '../ui/bits'
import { Nav } from './Nav'
import { Footer } from './Footer'

export function useStats() {
  const [s, set] = useState<Stats | null>(null)
  useEffect(() => { let on = true; const f = () => stats().then(x => on && x && set(x)); f(); const t = setInterval(f, 30000); return () => { on = false; clearInterval(t) } }, [])
  return s
}

/* ---------------------------------------------------------------- 1 hero */
const LINES = ['Dear you, it rained all week here.', 'The green door is sticking again.', 'I read your letter twice on the stairs.', 'Pawn to e4. Take your time.']
const HERO_DOTS = [{ at: [-9, 39] }, { at: [18, 60] }, { at: [-58, 12] }, { at: [52, 32] }, { at: [84, 24] }, { at: [-100, 40] }, { at: [139, 36] }, { at: [-160, 22] }, { at: [175, 48] }].map(d => ({ at: d.at as [number, number], label: `${Math.abs(d.at[1])}°N ${Math.abs(d.at[0])}°${d.at[0] < 0 ? 'W' : 'E'}` }))

function IconField() {
  const names = ['snail', 'letter', 'bicycle', 'swift']
  return <div className="icon-field" aria-hidden="true">{Array.from({ length: 72 }, (_, i) => { const n = (i * 7 + (i >> 3) * 3) % 11; return <span key={i}>{n < 6 && <Icon name={names[(i * 5 + (i >> 2)) % 4]} size={26} />}</span> })}</div>
}

function Hero() {
  const root = useRef<HTMLElement>(null), [line, setLine] = useState(0)
  useGSAP(() => {
    if (calm()) return
    const t = gsap.timeline({ defaults: { ease: 'power3.out' } })
    t.from('.hero h1 span', { yPercent: 110, duration: .9, stagger: .09 })
      .from('.hero-sub > *', { y: 18, opacity: 0, duration: .7, stagger: .1 }, .35)
      .from('.hero-env', { y: 420, rotate: 2.5, duration: 1.5, ease: 'expo.out' }, .15)
      .from('.hero-globe', { opacity: 0, scale: .92, duration: 1.6 }, .5)
      .fromTo('.strip', { yPercent: 105 }, { yPercent: 0, duration: 1.1, ease: 'back.out(1.3)' }, 1.05)
      .from('.under', { y: -40, duration: .8, stagger: .08 }, 1)
    gsap.to('.icon-field span', { opacity: .9, duration: 1.4, stagger: { each: .35, from: 'random', repeat: -1, yoyo: true }, repeatRefresh: true })
    gsap.to('.hero-stack', { yPercent: -9, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: .5 } })
    gsap.to('.hero-globe', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: .5 } })
  }, { scope: root })
  useEffect(() => { if (calm()) return; const t = setInterval(() => setLine(l => (l + 1) % LINES.length), 6200); return () => clearInterval(t) }, [])
  return <section className="hero" ref={root}>
    <IconField />
    <div className="wrap hero-copy">
      <h1 aria-label="Letters worth waiting for"><i><span>Letters worth</span></i><i><span>waiting for</span></i></h1>
      <div className="hero-sub"><p>Pen pals on BOT Chain.<br />Nobody reads along.</p><LinkButton to="/app">Write a letter</LinkButton></div>
    </div>
    <div className="hero-stage">
      <div className="hero-globe"><Globe solid={false} dots={HERO_DOTS} step={12} tilt={-24} speed={3} drag={false} squash={.62} lines="#6a5a50" /></div>
      <div className="hero-stack"><div className="hero-env">
        <div className="env-back" />
        <div className="strip"><p key={line} className="hand">{LINES[line]}</p><span className="strip-stamp" style={{ background: STAMPS[line % 3].ink }}><Icon name={stampIcon(line % 3)} size={18} /></span></div>
        <div className="env-front"><svg className="env-fold" viewBox="0 0 600 320" preserveAspectRatio="none" aria-hidden="true"><path d="M10 308 L176 196 M590 308 L424 196" /></svg><Otto board="Face" follow className="env-face" /><span className="mono env-tag">Slowmail · no rush</span></div>
        <div className="under u1"><span className="mono">3 days by bicycle</span></div><div className="under u2"><span className="mono">7 days by snail</span></div>
      </div></div>
    </div>
  </section>
}

/* ---------------------------------------------------------- 2 on the way */
function OnTheWay({ s }: { s: Stats | null }) {
  const [t, setT] = useState<Awaited<ReturnType<typeof travelling>>>([])
  useEffect(() => { travelling().then(setT).catch(() => {}) }, [s?.onTheWay])
  const now = Date.now()
  const arcs: Arc[] = useMemo(() => t.map(m => ({ a: placeOf(m.from, m.a).at, b: placeOf(m.to, m.b).at, t: (now - m.sentAt) / (m.arrivesAt - m.sentAt) })), [t])
  const num = useRef<HTMLElement>(null)
  useEffect(() => { if (!s || !num.current) return; const o = { n: calm() ? s.onTheWay : 0 }; const show = () => { if (num.current) num.current.textContent = Math.round(o.n).toLocaleString() }; show(); const g = gsap.to(o, { n: s.onTheWay, duration: 1.2, ease: 'power2.out', onUpdate: show }); return () => { g.kill() } }, [s?.onTheWay])
  return <section className="way wrap" id="way"><div className="way-card">
    <div className="way-copy">
      <span className="mono">On the way right now</span>
      <strong ref={num} className="way-num">{HAS_CONTRACT ? '…' : '0'}</strong>
      <p>{!HAS_CONTRACT ? 'The count starts when the first letter is posted.' : !s ? 'Asking BOT Chain…' : s.onTheWay === 0 ? 'Nobody is on the road just now. Yours could be the only light on the map.' : s.onTheWay === 1 ? 'letter is somewhere between two people.' : 'letters are somewhere between two people.'}</p>
      <dl className="mono"><div><dt>Posted so far</dt><dd>{s?.posted ?? 0}</dd></div><div><dt>Pen pals</dt><dd>{s?.pairs ?? 0}</dd></div></dl>
      <small>{HAS_CONTRACT ? 'Read live from the contract. Positions are rough, and no addresses are shown.' : 'The contract isn’t posted yet. This will read from it live.'}</small>
    </div>
    <div className="way-globe"><Globe arcs={arcs} tilt={-22} /></div>
  </div></section>
}

/* ------------------------------------------------------- 3 how it travels */
const STEPS: { t: string; p: string; mood: Mood; progress: number; night?: boolean }[] = [
  { t: 'Write', p: 'Pick a paper and take your time. The draft stays in your browser until you’re ready.', mood: 'waiting', progress: 0 },
  { t: 'Fold', p: 'Your letter is encrypted in your browser, for the two of you only. Then Otto swallows it whole.', mood: 'filling', progress: 0 },
  { t: 'Post', p: 'One transaction puts it on BOT Chain. You only pay gas. The stamp decides how long it takes.', mood: 'sealed', progress: 8 },
  { t: 'Wait', p: 'Otto walks across the map, day by day, and rests at night. There’s nothing to refresh.', mood: 'walking', progress: 56 },
  { t: 'Open', p: 'On arrival day you lift the flap yourself. Then you write back, or you think about it for a week.', mood: 'arrived', progress: 100 },
]
/** Line drawings, one per step, in the style of a patent sheet. */
const DRAW = [
  <g key="0"><path d="M50 40h130v180H50zM66 70h92M66 92h98M66 114h74M66 136h90" /><path d="M150 176 214 96l12 10-64 80-16 6zM214 96l8-10 12 10-8 10" /><path d="M50 238h130M50 232v12M180 232v12" className="dim" /><text x="104" y="256">148</text></g>,
  <g key="1"><path d="M60 34h130v66H60zM60 100h130l-14 60H74zM74 160h102l14 60H60z" /><path d="M60 100h130M74 160h102" strokeDasharray="5 5" /><path d="M206 70c26 20 26 44 0 62m0 0 4-11m-4 11 12 1" className="dim" /><text x="214" y="60">1/3</text><text x="196" y="196">2/3</text></g>,
  <g key="2"><rect x="40" y="70" width="170" height="116" rx="16" /><path d="M44 78 116 134q9 7 18 0L206 78" /><circle cx="125" cy="134" r="17" /><circle cx="125" cy="134" r="26" strokeDasharray="3 5" /><path d="M125 160v62m0 0-6-9m6 9 6-9" className="dim" /><text x="136" y="216">wax</text></g>,
  <g key="3"><path d="M24 190c40-90 70-20 100-70s60-60 102-54" strokeDasharray="6 6" />{[[24, 190], [92, 134], [150, 86], [226, 66]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="6" /><text x={x - 14} y={y + 26}>day {i}</text></g>)}<circle cx="190" cy="176" r="24" /><path d="M190 160v16l10 8" /></g>,
  <g key="4"><path d="M40 130h170v84q0 14-14 14H54q-14 0-14-14zM40 130l76-62q9-7 18 0l76 62" /><path d="M64 130V60h122v70M80 78h84M80 94h70M80 110h88" /><path d="M224 126c10-26 2-52-16-66m0 0 3 12m-3-12 12 2" className="dim" /><text x="222" y="150">180°</text></g>,
]
function How() {
  const root = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null), [i, setI] = useState(0), st = useRef<ScrollTrigger | null>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add('(min-width: 960px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)', () => {
      st.current = ScrollTrigger.create({ trigger: '.how-pin', start: 'top 72px', end: '+=2400', pin: true, onUpdate: s => { const x = Math.min(4.999, s.progress * 5); setI(Math.floor(x)); root.current?.style.setProperty('--step', String(x % 1)) } })
      return () => { st.current = null }
    })
  }, { scope: root })
  useGSAP(() => { if (!calm()) gsap.from('.how-draw svg path, .how-draw svg rect, .how-draw svg circle', { opacity: 0, x: 8, duration: .5, stagger: .05, ease: 'power2.out' }) }, { scope: root, dependencies: [i] })
  const pick = (n: number) => { const s = st.current; if (s) scrollTo({ top: s.start + (s.end - s.start) * ((n + .5) / 5), behavior: 'smooth' }); else setI(n) }
  const s = STEPS[i]
  return <section className="how" id="how" ref={root}><div className="how-pin wrap">
    <div className="how-head"><span className="mono">How a letter travels</span><h2 className="glow">A letter should take as long as it takes to miss someone.</h2></div>
    <div className="how-grid">
      <ol className="how-list">{STEPS.map((x, n) => <li key={x.t} className={n === i ? 'on' : ''}><button type="button" onClick={() => pick(n)} aria-expanded={n === i}><span className="mono">0{n + 1}</span>{x.t}</button><div className="how-more"><p>{x.p}</p></div>{n === i && <i className="how-bar" ref={bar as any} />}</li>)}</ol>
      <div className="how-scene">
        <div className="how-otto"><Otto mood={s.mood} progress={s.progress} night={s.night} stamp={1} label={`Otto, ${s.mood}`} />{i === 2 && <div className="how-stamps">{STAMPS.map(x => <StampFace key={x.id} i={x.id} size={58} />)}</div>}</div>
        <div className="how-draw"><svg viewBox="0 0 250 270">{DRAW[i]}</svg><span className="mono">Fig. {i + 1}</span></div>
      </div>
    </div>
  </div></section>
}

/* ----------------------------------------------------------- 4 why letters */
function Why() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => { if (calm()) return; gsap.utils.toArray<HTMLElement>('.why-stair').forEach((e, i) => gsap.from(e, { y: 90 + i * 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: root.current, start: 'top 62%' }, delay: i * .12 })) }, { scope: root })
  return <section className="why" ref={root}><div className="wrap why-grid">
    <h2 className="glow">People have always waited for post.</h2>
    <figure className="why-stair a"><div className="perf"><img src={import.meta.env.BASE_URL + 'img/magdalen.webp'} alt="A woman in red sleeves bends over a sheet of paper, pen in hand." loading="lazy" width="900" height="1199" /></div><figcaption className="mono">Mary Magdalen Writing a Letter<br />Master of the Female Half-Lengths<br />The Met, CC0</figcaption></figure>
    <div className="why-stair b"><p>When a message takes a second, you send whatever is in your head. When it takes three days, you send what is still true after three days.</p><p>A letter gives the other person a beginning, a middle and an end. It asks for nothing back tonight.</p><p>And in between there is the waiting, which turns out to be the good part. Somebody, somewhere, has something for you.</p></div>
    <figure className="why-stair c"><div className="perf"><img src={import.meta.env.BASE_URL + 'img/harunobu.webp'} alt="A seated girl with a scroll and brush looks up at a visitor in a checked robe." loading="lazy" width="900" height="1273" /></div><figcaption className="mono">A Girl Writing a Letter<br />Suzuki Harunobu, 18th century<br />The Met, CC0</figcaption></figure>
  </div></section>
}

/* --------------------------------------------------------------- 5 privacy */
function Private() {
  return <section className="priv wrap"><div className="priv-head"><span className="mono">What stays private</span><h2 className="glow">Two people know what it says.</h2></div>
    <div className="tickets">
      <article className="ticket dark"><div className="stub"><Icon name="lock" size={34} /><h3>Only you two</h3></div><ul><li>Every word of every letter</li><li>The paper you chose</li><li>Your letter key, which never leaves your browser</li><li>Whether you have opened a letter yet</li></ul></article>
      <article className="ticket light"><div className="stub"><Icon name="eye" size={34} /><h3>Anyone can see</h3></div><ul><li>Both wallet addresses</li><li>When a letter was posted, when it arrives, and roughly how long it is</li><li>Postcards, and the one line you send when you ask</li><li>Pen-pal pairs and blocks, for someone who reads the contract</li></ul></article>
    </div>
  </section>
}

/* ------------------------------------------------------- 6 safety and FAQ */
const FAQ: [string, string][] = [
  ['What if I lose my device?', 'With most wallets you sign the same message again and your key comes back. Some wallets sign differently each time, so Slowmail gives you a recovery file before your first letter. If you lose that file and the device, nobody can open your letters, including us.'],
  ['What does it cost?', 'Just gas, paid in BOT to the network. There are no fees, tokens or paid stamps.'],
  ['Could someone open a letter early?', 'Yes, a technical person could open a letter addressed to them before arrival day. The app keeps it closed and the contract stores the date, but the date is a promise and not a lock.'],
  ['Can Slowmail read my letters?', 'No. They’re encrypted before they leave your browser. The only exception is one you make yourself: if you report a letter, the curator can open that one letter.'],
  ['Does my pen pal see if I’ve read it?', 'No. There are no read receipts and nobody sees when you’re online.'],
  ['What happens if nobody answers?', 'A request fades after 14 days. Nobody gets a message about it, and your place is free again.'],
  ['Can I delete a letter?', 'No. Once posted, the encrypted letter and its date stay public for good. Write as if it will be kept.'],
]
function Safety() {
  return <section className="safe" id="safety"><div className="orbits" aria-hidden="true">{[340, 520, 700, 880].map((r, k) => <div key={r} style={{ width: r, height: r, animationDuration: 120 + k * 50 + 's', animationDirection: k % 2 ? 'reverse' : 'normal' }}>{Array.from({ length: 6 + k * 3 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 360 / (6 + k * 3)}deg) translateY(${-r / 2}px)` }} className={(i + k) % 4 === 0 ? 'hot' : ''} />)}</div>)}</div>
    <div className="wrap"><span className="mono">Safety</span><h2 className="glow">Strangers, but gently.</h2>
      <div className="safe-cards">
        <article><h3>18 and over</h3><p>Slowmail is for adults. You confirm it before your card goes on the rack.</p><svg viewBox="0 0 200 90" aria-hidden="true"><text x="100" y="78">18+</text></svg></article>
        <article><h3>Both must agree</h3><p>Nobody can write to you until you say yes. You can have five open requests, so nobody asks the whole rack.</p><svg viewBox="0 0 200 90" aria-hidden="true"><circle cx="78" cy="50" r="36" /><circle cx="122" cy="50" r="36" /><path d="M100 21a36 36 0 0 1 0 58 36 36 0 0 1 0-58" className="hot" /></svg></article>
        <article><h3>Block any time</h3><p>It works at once and nobody gets a message. Links stay out of the first three letters, and you can report one to the curator.</p><svg viewBox="0 0 200 90" aria-hidden="true"><path d="M20 66h70M110 66h70" strokeDasharray="4 6" /><path d="M100 24v60" className="hot" /></svg></article>
      </div>
      <div className="faq" id="faq"><h2>Questions</h2><div>{FAQ.map(([q, a]) => <details key={q} name="faq"><summary>{q}<i /></summary><p>{a}</p></details>)}</div></div>
    </div></section>
}

/* ------------------------------------------------------------------- 7 end */
const SAMPLE = [
  { nickname: 'Wren', loves: ['moss', 'second-hand maps', 'long division'], languages: ['English'], askMe: 'the shed with the green door', region: 'British Isles', paper: 5 },
  { nickname: 'Haru', loves: ['persimmons', 'quiet arcades', 'repairing radios'], languages: ['日本語', 'English'], askMe: 'the radio that only gets one station', region: 'Japan', paper: 4 },
  { nickname: 'Ines', loves: ['tide tables', 'sour cherries', 'bad brass bands'], languages: ['Português', 'English'], askMe: 'the boat that never sails', region: 'Iberia', paper: 3 },
] as any[]
function Last() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => { if (calm()) return; gsap.from('.fan > div', { rotate: 0, x: 0, y: 160, opacity: 0, duration: 1, stagger: .1, ease: 'back.out(1.3)', scrollTrigger: { trigger: root.current, start: 'top 65%' } }) }, { scope: root })
  return <section className="last wrap" ref={root}><div className="last-card">
    <div className="last-copy"><h2>Somebody would love to hear about your week.</h2><p>Pin your own card, or read a few first.</p><div className="row"><LinkButton to="/rack" kind="ink">Pick a postcard</LinkButton><LinkButton to="/app" kind="ghost" arrow={false}>Pin mine</LinkButton></div></div>
    <div className="fan" aria-label="Sample postcards">{SAMPLE.map((c, i) => <div key={i} className={`f${i}`}><PostcardView card={c} sample /></div>)}</div>
  </div></section>
}

export function Home() {
  const s = useStats()
  useEffect(() => { const t = setTimeout(() => ScrollTrigger.refresh(), 600); document.fonts?.ready.then(() => ScrollTrigger.refresh()); return () => clearTimeout(t) }, [])
  return <div className="site"><a className="skip" href="#main">Skip to content</a><Nav /><main id="main"><Hero /><OnTheWay s={s} /><How /><Why /><Private /><Safety /><Last /></main><Footer s={s} /></div>
}
