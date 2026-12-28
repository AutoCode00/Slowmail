import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LINKS, LIVE } from '../config'
import { cardProblem, contactIn, unkindIn, type Postcard } from '../lib/checks'
import { NeedsPassphrase, writeRecovery } from '../lib/crypto'
import { plain, wallet } from '../lib/chain'
import { calm, gsap, useGSAP } from '../lib/feel'
import { LANGUAGES, REGIONS } from '../lib/regions'
import { go } from '../lib/router'
import { local, useSlow } from '../lib/store'
import type { Step } from '../lib/post'
import { Otto, type Mood } from '../ui/Otto'
import { PaperPick, PostcardView } from '../ui/Paper'
import { Button, stepText } from '../ui/bits'

/** One thing at a time: Otto says it, you do it. */
export function Stage({ mood, say, at, children, foot, side, id }: { mood: Mood; say: ReactNode; at?: [number, number]; children?: ReactNode; foot?: ReactNode; side?: ReactNode; id: string }) {
  const r = useRef<HTMLDivElement>(null)
  useGSAP(() => { if (calm()) return; gsap.from('.bubble', { scale: .92, y: 8, opacity: 0, duration: .4, ease: 'back.out(2)' }); gsap.from('.stage-body > *', { y: 16, opacity: 0, duration: .45, stagger: .05, ease: 'power2.out', clearProps: 'all' }) }, { scope: r, dependencies: [id] })
  return <div className={`stage ${side ? 'has-side' : ''}`} ref={r}>
    {at && <div className="steps" role="progressbar" aria-valuemin={0} aria-valuemax={at[1]} aria-valuenow={at[0]} aria-label="Setting up"><i style={{ width: at[0] / at[1] * 100 + '%' }} /></div>}
    <div className="stage-main"><div className="say"><Otto mood={mood} /><h1 className="bubble">{say}</h1></div><div className="stage-body">{children}</div>{foot && <div className="stage-foot">{foot}</div>}</div>
    {side && <aside className="stage-side">{side}</aside>}
  </div>
}

export function ConnectScreen() {
  const s = useSlow(), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const has = !!wallet()
  const start = async () => { setBusy(true); setErr(''); try { await s.connect() } catch (e) { setErr(plain(e).message) } setBusy(false) }
  return <Stage id="connect" mood="waiting" say={!LIVE ? 'The post office isn’t open yet. You can still try everything here.' : has ? 'Hello. Shall we find you a pen pal?' : 'You need MetaMask to post letters.'}>
    {LIVE && (has ? <Button className="big" onClick={start} busy={busy && 'Look in your wallet'}>Connect MetaMask</Button> : <a className="btn paper big" href={LINKS.metamask} target="_blank" rel="noopener">Get MetaMask</a>)}
    <Button kind={LIVE ? 'dark' : 'paper'} className="big" onClick={() => { s.startPractice(); go('/app') }}>Try a practice letterbox</Button>
    {LIVE && <Button kind="ghost" onClick={() => go('/rack')}>Just read the rack</Button>}
    {err && <p className="err" role="alert">{err}</p>}
    <p className="fine">The practice letterbox needs no wallet. Its people are made up, and you can skip ahead a day at a time.</p>
  </Stage>
}

export function MakeKey() {
  const s = useSlow(), [n, setN] = useState<0 | 1 | 2>(0), [err, setErr] = useState('')
  const go2 = async () => { setErr(''); try { const k = await s.makeKey(setN); s.keepKey([k], false) } catch (e) { setErr(plain(e).message) } setN(0) }
  return <Stage id="key" at={[1, 8]} mood={n ? 'filling' : 'waiting'} say="First, a key that only opens your letters.">
    <p className="lead">Your wallet will ask you to sign the same short message twice. It’s free and sends nothing. If both signatures match, you can make this key again on any device.</p>
    <Button className="big" onClick={go2} busy={n > 0 && `Sign ${n} of 2 in your wallet`}>Make my letter key</Button>
    {err && <p className="err" role="alert">{err}</p>}
  </Stage>
}

export function SaveKey({ must }: { must?: boolean }) {
  const s = useSlow(), [pass, setPass] = useState(''), [busy, setBusy] = useState(false), [got, setGot] = useState(false)
  const save = async () => {
    setBusy(true)
    const url = URL.createObjectURL(new Blob([await writeRecovery(s.keys, pass)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: `slowmail-recovery-${s.me!.slice(2, 8)}.json` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 5000); setBusy(false); setGot(true)
  }
  return <Stage id="save" at={must ? [2, 8] : undefined} mood={got ? 'sealed' : 'waiting'} say={must ? 'Your wallet signs differently each time, so please save this file.' : 'Keep a spare key somewhere safe.'}>
    <p className="lead">{must ? 'Without the recovery file, a lost device means lost letters. Nobody can reset it, including us.' : 'The recovery file opens your letters on another device, even without this wallet’s signature.'}</p>
    <label className="field"><span>Passphrase <em>optional, but wise</em></span><input type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} placeholder="Something you’ll remember" /></label>
    <Button className="big" onClick={save} busy={busy && 'Locking the file…'}>{got ? 'Save it again' : 'Save recovery file'}</Button>
    {got && <Button className="big" kind="orange" onClick={() => { s.markBackedUp(); if (!must) go('/app') }}>I have the file</Button>}
    {!must && !got && <Button kind="ghost" onClick={() => go('/app')}>Back to my letterbox</Button>}
  </Stage>
}

export function KeyMissing() {
  const s = useSlow(), file = useRef<HTMLInputElement>(null), [err, setErr] = useState(''), [text, setText] = useState(''), [pass, setPass] = useState(''), [n, setN] = useState(0), [fresh, setFresh] = useState(false)
  const load = async (t: string, p?: string) => { setErr(''); try { await s.importKeys(t, p); s.toast('Your key is back.') } catch (e: any) { if (e instanceof NeedsPassphrase) setText(t); else setErr(e.message) } }
  const sign = async () => { setErr(''); try { const k = await s.makeKey(setN); if (k.pub === s.snap!.mine!.pubKey) { s.keepKey([k], false); s.toast('Your key is back.') } else setErr('This wallet made a different key, so you need the recovery file.') } catch (e) { setErr(plain(e).message) } setN(0) }
  if (fresh) return <CardStudio newKey />
  return <Stage id="missing" mood="resting" say="Bring your recovery file. Your letter key isn’t on this device.">
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text()) }} />
    {text ? <form onSubmit={e => { e.preventDefault(); load(text, pass) }}><label className="field"><span>Passphrase for this file</span><input type="password" autoFocus value={pass} onChange={e => setPass(e.target.value)} /></label><Button type="submit" className="big">Unlock</Button></form>
      : <><Button className="big" onClick={() => file.current?.click()}>Choose recovery file</Button><Button className="big" kind="dark" onClick={sign} busy={n > 0 && `Sign ${n} of 2`}>Sign to bring it back</Button></>}
    {err && <p className="err" role="alert">{err}</p>}
    <p className="fine">Lost both? You can <button type="button" className="text" onClick={() => setFresh(true)}>start again with a new key</button>. Letters sealed to your old key will stay shut for good.</p>
  </Stage>
}

const EMPTY: Postcard = { v: 1, nickname: '', loves: ['', '', ''], languages: [], askMe: '', region: '', paper: 0, adult: false as any }
export function CardStudio({ first, newKey }: { first?: boolean; newKey?: boolean }) {
  const s = useSlow(), old = s.snap?.mine?.card
  const [c, setC] = useState<Postcard>(() => local.get('card-draft:' + s.me, null as any) ?? (old ? { ...old } : EMPTY))
  const [i, setI] = useState(0), [step, setStep] = useState<Step | null>(null), [err, setErr] = useState(''), [other, setOther] = useState('')
  useEffect(() => { local.set('card-draft:' + s.me, c) }, [c])
  const put = (p: Partial<Postcard>) => { setErr(''); setC(x => ({ ...x, ...p })) }
  const bad = (...t: string[]) => (t.some(x => contactIn(x)) ? 'Postcards are public, so leave out links, emails and phone numbers.' : t.some(x => unkindIn(x)) ? 'Try a kinder wording.' : '')
  const Q: { say: string; ok: boolean; warn?: string; body: ReactNode }[] = [
    { say: 'What should they call you?', ok: !!c.nickname.trim(), warn: bad(c.nickname), body: <label className="field"><span>Nickname</span><input autoFocus maxLength={24} value={c.nickname} onChange={e => put({ nickname: e.target.value })} placeholder="Not your full name" /></label> },
    { say: 'Three things you love. Small ones are best.', ok: c.loves.every(l => l.trim()), warn: bad(...c.loves), body: <>{['moss after rain', 'the last page', 'burnt toast'].map((ph, k) => <label className="field" key={k}><span className="sr">Thing {k + 1}</span><input autoFocus={k === 0} maxLength={40} value={c.loves[k]} placeholder={ph} onChange={e => put({ loves: c.loves.map((x, j) => (j === k ? e.target.value : x)) as any })} /></label>)}</> },
    { say: 'Which languages can you write in?', ok: c.languages.length > 0, body: <div className="chips" role="group" aria-label="Languages, up to five">{[...new Set([...LANGUAGES, ...c.languages])].map(l => { const on = c.languages.includes(l); return <button type="button" key={l} aria-pressed={on} disabled={!on && c.languages.length >= 5} onClick={() => put({ languages: on ? c.languages.filter(x => x !== l) : [...c.languages, l] })}>{l}</button> })}<form onSubmit={e => { e.preventDefault(); const v = other.trim(); if (v && c.languages.length < 5 && !bad(v)) { put({ languages: [...c.languages, v] }); setOther('') } }}><input aria-label="Another language" maxLength={24} value={other} onChange={e => setOther(e.target.value)} placeholder="Another one" /></form></div> },
    { say: 'Finish this line for a stranger.', ok: !!c.askMe.trim(), warn: bad(c.askMe), body: <label className="field"><span>Ask me about…</span><textarea autoFocus rows={2} maxLength={90} value={c.askMe} onChange={e => put({ askMe: e.target.value.replace(/\n/g, ' ') })} placeholder="the boat that never sails" /></label> },
    { say: 'Roughly where should Otto walk from?', ok: true, body: <><label className="field"><span>Region <em>everyone can see this</em></span><select value={c.region} onChange={e => put({ region: e.target.value })}><option value="">I’d rather not say</option>{REGIONS.map(r => <option key={r[0]}>{r[0]}</option>)}</select></label><div className="field"><span>Paper</span><PaperPick value={c.paper} onChange={paper => put({ paper })} /></div></> },
    { say: old && !newKey ? 'Ready to pin the new version?' : 'Lovely. Shall I pin it to the rack?', ok: c.adult === true, body: <><label className="tick"><input type="checkbox" checked={c.adult === true} onChange={e => put({ adult: e.target.checked as any })} /><span>I’m 18 or older</span></label><p className="fine">Your card is public and linked to your wallet address for good. You can take it off the rack, but copies may stay on IPFS.</p></> },
  ]
  const q = Q[i], last = i === Q.length - 1
  const pin = async () => {
    const p = cardProblem(c); if (p) { setErr(p); return }
    setErr('')
    try {
      let key = s.keys.find(k => k.pub === s.snap?.mine?.pubKey) ?? s.keys[0]
      if (newKey || !key) { key = await s.makeKey(); s.keepKey([key], false) }
      await s.office.pin(c, key.pub, setStep)
      localStorage.removeItem('slowmail:card-draft:' + s.me); s.toast(old ? 'Your new card is up.' : 'Pinned. Now find someone to write to.')
      await s.refresh(); go(old ? '/app' : '/rack')
    } catch (e) { setErr(plain(e).message + (plain(e).cancelled ? '' : ' Your card is saved here.')) }
    setStep(null)
  }
  return <Stage id={'card' + i} at={[(first ? 2 : 0) + i + 1, (first ? 2 : 0) + Q.length]} mood={step ? 'filling' : last && c.adult === true ? 'sealed' : last ? 'pinning' : 'waiting'} say={q.say}
    side={<div className="card-live"><PostcardView card={c} /></div>}
    foot={<><Button kind="ghost" onClick={() => (i ? setI(i - 1) : go('/app'))} disabled={(first && !i) || !!step}>Back</Button>
      {last ? <Button className="big" kind="orange" disabled={!q.ok} onClick={pin} busy={stepText(step)}>{old && !newKey ? 'Pin the new card' : 'Pin it to the rack'}</Button> : <Button className="big" disabled={!q.ok || !!q.warn} onClick={() => setI(i + 1)}>Continue</Button>}</>}>
    <form className="q" onSubmit={e => { e.preventDefault(); if (q.ok && !q.warn && !last) setI(i + 1) }}>{q.body}<input type="submit" hidden /></form>
    {(err || q.warn) && <p className="err" role="alert">{err || q.warn}</p>}
    {!first && old && !newKey && i === 0 && s.snap?.mine?.listed && <p className="fine">Had enough? <button type="button" className="text" disabled={!!step} onClick={async () => { try { await s.office.unpin(setStep); s.toast('Your card is off the rack. Your pen pals can still write.'); await s.refresh(); go('/app') } catch (e) { setErr(plain(e).message) } setStep(null) }}>Take my card off the rack</button></p>}
  </Stage>
}
