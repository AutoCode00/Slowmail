import { useState } from 'react'
import { chain, plain, signWith } from '../lib/chain'
import { openReport, type Letter, type Report } from '../lib/crypto'
import { day, short } from '../lib/feel'
import { useSlow } from '../lib/store'
import { Paper } from '../ui/Paper'
import { Button } from '../ui/bits'

/** Only useful to the curator's wallet: the Worker checks a signature before it hands over reports. */
export function Curator() {
  const s = useSlow(), [r, setR] = useState<{ r: Report; l?: Letter; e?: string }[] | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState('')
  const load = async () => {
    setErr(''); setBusy('load')
    try { setR(await Promise.all((await chain.reports(m => signWith(s.me!, m))).map(async x => { try { return { r: x, l: openReport(x, await chain.envelope(x.cid), s.keys) } } catch (e: any) { return { r: x, e: e.message } } }))) } catch (e) { setErr(plain(e).message) }
    setBusy('')
  }
  const remove = async (w: string) => { setBusy(w); try { await chain.delist(w); s.toast('Card removed from the rack.') } catch (e) { setErr(plain(e).message) } setBusy('') }
  return <div className="curator"><h1 className="glow">Reports</h1>{err && <p className="err" role="alert">{err}</p>}
    {!r ? <Button className="big" onClick={load} busy={busy && 'Signing in…'}>Sign to read reports</Button> : !r.length ? <p>No reports. A good day.</p>
      : r.map(({ r: x, l, e }) => <article key={x.id}><p className="mono">Letter {x.id} · from {short(x.from)} to {short(x.to)}{x.at ? ` · ${day(x.at)}` : ''}</p>{l ? <Paper kind={l.paper} className="letter"><div className="body">{l.body}</div></Paper> : <p className="err">{e}</p>}<Button kind="orange" busy={busy === x.from && 'Removing…'} onClick={() => remove(x.from)}>Remove the sender’s card</Button></article>)}</div>
}
