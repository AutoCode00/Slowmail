import { useEffect, useState } from 'react'
import { CHAIN, LINKS, LIVE } from '../config'
import { chain, wallet } from '../lib/chain'
import { muted, setMuted, short } from '../lib/feel'
import { go, Link, usePath } from '../lib/router'
import { useSlow } from '../lib/store'
import { Otto, OttoMark } from '../ui/Otto'
import { Button, copy, Icon } from '../ui/bits'
import { Curator } from './Curator'
import { Letterbox } from './Letterbox'
import { Rack } from './Rack'
import { CardStudio, ConnectScreen, KeyMissing, MakeKey, SaveKey } from './Welcome'
import { Write } from './Write'

function Bar() {
  const s = useSlow(), path = usePath(), [m, setM] = useState(muted()), [menu, setMenu] = useState(false), [cur, setCur] = useState(false)
  const waiting = (s.snap?.people.filter(p => p.state === 2 && !s.hidden.includes(p.who)).length ?? 0) + (s.snap?.mail.filter(l => l.to === s.me && l.arrivesAt <= s.now && !s.opened.includes(l.id)).length ?? 0)
  useEffect(() => { setMenu(false) }, [path])
  useEffect(() => { if (LIVE && s.me && !s.office.practice) chain.curator().then(c => setCur(c === s.me)).catch(() => {}) }, [s.me, s.office])
  return <header className="bar">
    <Link to="/" className="brand" aria-label="Slowmail website"><OttoMark size={32} /><span>Slowmail</span></Link>
    <nav aria-label="App"><Link to="/app" className={path.startsWith('/app') || path.startsWith('/l/') ? 'on' : ''}>Letterbox{waiting > 0 && <b aria-label={`${waiting} waiting for you`}>{waiting}</b>}</Link><Link to="/rack" className={path === '/rack' ? 'on' : ''}>The rack</Link></nav>
    <div className="bar-end">
      <button type="button" className="icon-btn" aria-pressed={m} aria-label={m ? 'Turn paper sounds on' : 'Turn paper sounds off'} onClick={() => { setMuted(!m); setM(!m) }}><Icon name={m ? 'mute' : 'sound'} /></button>
      {s.me && <div className="menu-wrap"><button type="button" className="pill mono" aria-expanded={menu} onClick={() => setMenu(!menu)}>{s.office.practice ? 'Practice' : short(s.me)}</button>
        {menu && <div className="menu">
          <Link to="/app/card">My postcard</Link><Link to="/app/key">Recovery file</Link>{cur && <Link to="/app/curator">Reports</Link>}
          {!s.office.practice && <button type="button" onClick={async () => { if (await copy(s.me!)) s.toast('Address copied'); setMenu(false) }}>Copy address</button>}
          <button type="button" onClick={() => { s.leave(); go('/app') }}>{s.office.practice ? 'Leave practice' : 'Disconnect'}</button></div>}</div>}
    </div>
  </header>
}

function PracticeBar() {
  const s = useSlow(), [busy, setBusy] = useState(false)
  return <div className="practice" role="status"><span><b>Practice letterbox.</b> <span className="wide">The people are made up and nothing is sent to BOT Chain.</span></span>
    <span className="row"><button type="button" disabled={busy} onClick={async () => { setBusy(true); await s.nextDay(); s.toast('A day went by.'); setBusy(false) }}>Skip a day</button><button type="button" className="wide" onClick={() => { s.restartPractice(); go('/app') }}>Start over</button><button type="button" onClick={() => { s.leave(); go('/app') }}>Leave</button></span></div>
}

function Gate() {
  const s = useSlow(), path = usePath()
  if (path === '/rack' && !(s.me && s.snap)) return <Rack />
  if (!s.me) return <ConnectScreen />
  if (!s.snap) return <div className="hold">{s.loadError ? <><Otto mood="waiting" /><h1>{s.loadError}</h1><Button onClick={s.refresh}>Try again</Button></> : <><Otto mood="walking" /><p role="status">Fetching your letterbox…</p></>}</div>
  const mine = s.snap.mine
  if (!mine || (!mine.card && !mine.pubKey?.match(/[1-9a-f]/i))) {
    if (!s.keys.length) return <MakeKey />
    if (!s.backedUp && s.keys[0].source === 'random') return <SaveKey must />
    return <CardStudio first />
  }
  if (!s.keys.some(k => k.pub === mine.pubKey)) return <KeyMissing />
  if (!s.backedUp && s.keys.find(k => k.pub === mine.pubKey)?.source === 'random') return <SaveKey must />
  const w = path.match(/^\/app\/write\/(0x[0-9a-f]{40})$/i), l = path.match(/^\/l\/(\d+)$/)
  if (path === '/rack') return <Rack />
  if (w) return <Write key={w[1]} to={w[1].toLowerCase()} />
  if (path === '/app/card') return <CardStudio />
  if (path === '/app/key') return <SaveKey />
  if (path === '/app/curator') return <Curator />
  return <Letterbox id={l ? +l[1] : null} />
}

export function App() {
  const s = useSlow()
  return <div className={`app ${s.office.practice ? 'with-practice' : ''}`}>
    <Bar />{s.office.practice && <PracticeBar />}
    {s.me && !s.office.practice && !s.rightChain && wallet() && <div className="wrong"><span>Your wallet is on another network.</span><Button kind="ink" onClick={s.toChain}>Switch to {CHAIN.name}</Button></div>}
    {s.snap && s.loadError && <div className="wrong"><span>{s.loadError}</span></div>}
    <main id="main"><Gate /></main>
    <div className="toasts" role="status" aria-live="polite">{s.toasts.map(t => <div key={t.id} className={t.bad ? 'toast bad' : 'toast'}>{t.text}{t.bad && /little BOT/.test(t.text) && <a href={LINKS.faucet} target="_blank" rel="noopener">Get some</a>}</div>)}</div>
  </div>
}
