import { Link, LinkButton2 } from './navbits'
import { OttoMark } from '../ui/Otto'
import { useState, useEffect } from 'react'

export function Nav() {
  const [open, setOpen] = useState(false), [solid, setSolid] = useState(false)
  useEffect(() => { const f = () => setSolid(scrollY > 40); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [])
  const items: [string, string][] = [['How it works', '/#how'], ['The rack', '/rack'], ['Safety', '/#safety'], ['FAQ', '/#faq']]
  return <header className={`nav ${solid ? 'solid' : ''} ${open ? 'open' : ''}`}><div className="wrap">
    <Link to="/" className="brand" aria-label="Slowmail, home"><OttoMark size={34} /><span>Slowmail</span></Link>
    <nav aria-label="Main">{items.map(([t, to]) => <Link key={to} to={to} onClick={() => setOpen(false)}>{t}</Link>)}</nav>
    <LinkButton2 to="/app">Write a letter</LinkButton2>
    <button type="button" className="burger" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}><i /><i /></button>
  </div></header>
}
