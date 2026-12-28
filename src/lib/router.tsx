import { useEffect, useState, type AnchorHTMLAttributes } from 'react'
// Real paths on the website; hash paths when VITE_ROUTER=hash (for previews on any host).
const HASH = import.meta.env.VITE_ROUTER === 'hash', BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const read = () => (HASH ? location.hash.slice(1).split('#')[0] || '/' : location.pathname.slice(BASE.length) || '/')
export const href = (to: string) => (HASH ? '#' + to : BASE + to)
export function go(to: string, replace = false) {
  const [path, frag] = to.split('#'), u = HASH ? '#' + path : BASE + path
  if (path && path !== read()) { history[replace ? 'replaceState' : 'pushState'](null, '', u); window.dispatchEvent(new Event('slow:nav')); if (!frag) scrollTo(0, 0) }
  if (frag) setTimeout(() => document.getElementById(frag)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60)
}
export function usePath() {
  const [p, set] = useState(read)
  useEffect(() => { const f = () => set(read()); for (const e of ['popstate', 'hashchange', 'slow:nav']) window.addEventListener(e, f); return () => { for (const e of ['popstate', 'hashchange', 'slow:nav']) window.removeEventListener(e, f) } }, [])
  return p.replace(/(.)\/$/, '$1')
}
export function Link({ to, onClick, ...p }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...p} href={href(to)} onClick={e => { onClick?.(e); if (e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return; e.preventDefault(); go(to) }} />
}
