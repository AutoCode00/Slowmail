import { Footer } from './Footer'
import { Nav } from './Nav'
import { useStats } from './Home'
import { Otto } from '../ui/Otto'
import { LinkButton } from '../ui/bits'

const PRIVACY: [string, string][] = [
  ['What is public for good', 'Your wallet address, your postcard, the line you send when you ask someone, who your pen pals are, whom you block, and the dates of your letters are on BOT Chain or IPFS. They can’t be deleted, by you or by us. Encrypted letters are public files too, but they can’t be read without a key.'],
  ['What stays with you', 'Your letter key, drafts, and which letters you’ve opened are stored in your browser. Clearing your browser data removes them, so save your recovery file first.'],
  ['What our server sees', 'Our Cloudflare Worker receives postcards, request lines and encrypted letters. It uses your IP address for a minute at a time to stop floods. It never receives your key or the text of a letter. An automatic check reads postcards and request lines for contact details and unkind words.'],
  ['Reports', 'If you report a letter, you hand the curator the key to that one letter. The report is deleted after 90 days.'],
  ['What we don’t do', 'There are no cookies, no analytics and no ads.'],
]
const TERMS: [string, string][] = [
  ['Who can use it', 'You must be 18 or older.'],
  ['Be kind', 'Don’t harass, threaten, scam or advertise. The curator can remove a postcard from the rack. Pen pals can block each other at any time.'],
  ['Your key is yours', 'Nobody can reset it. If you lose your device and your recovery file, and your wallet can’t make the key again, your letters can’t be opened.'],
  ['Arrival dates', 'The app keeps a letter closed until its date. This is a courtesy and not a lock: a technical recipient could open it earlier.'],
  ['Costs', 'You pay network gas in BOT. Slowmail takes no fees and holds no money.'],
  ['No guarantees', 'Slowmail is provided as it is. It depends on BOT Chain, IPFS and your wallet, and any of them can have a bad day.'],
]
export function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const s = useStats()
  return <div className="site"><Nav /><main className="wrap legal"><h1 className="glow">{kind === 'privacy' ? 'Privacy' : 'Terms'}</h1>{(kind === 'privacy' ? PRIVACY : TERMS).map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}</main><Footer s={s} /></div>
}
export function Lost() {
  const s = useStats()
  return <div className="site"><Nav /><main className="wrap lost"><Otto mood="resting" night /><h1 className="glow">No such address.</h1><p>This page doesn’t exist, so the letter came back.</p><LinkButton to="/">Go home</LinkButton></main><Footer s={s} /></div>
}
