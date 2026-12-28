import { useEffect, useMemo, useRef, useState } from 'react'
import { geoGraticule, geoInterpolate, geoEquirectangular, geoPath } from 'd3-geo'
import { land } from './Globe'
import { Otto, type Mood } from './Otto'
import { calm, dayTime, gsap, left, xy } from '../lib/feel'
import { hourAt, nightAt, type Place } from '../lib/regions'
import { DAY } from '../config'
import type { Mail } from '../lib/post'

/** One journey, drawn to scale. Otto walks to where the letter really is today. */
export function MapStrip({ mail, a, b, now, stamp }: { mail: Mail; a: Place; b: Place; now: number; stamp: number }) {
  const box = useRef<HTMLDivElement>(null), route = useRef<SVGPathElement>(null), trail = useRef<SVGPathElement>(null), walker = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(900)
  useEffect(() => { const r = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); r.observe(box.current!); return () => r.disconnect() }, [])
  const h = w < 640 ? 290 : 310, days = Math.round((mail.arrivesAt - mail.sentAt) / DAY)
  const t = Math.max(0, Math.min(1, (now - mail.sentAt) / (mail.arrivesAt - mail.sentAt)))

  const m = useMemo(() => {
    const from = a.at, near = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 4
    const to: [number, number] = near ? [b.at[0] + 9, b.at[1] + 2] : b.at
    const at = geoInterpolate(from, to), pts = Array.from({ length: 61 }, (_, i) => at(i / 60))
    // A flat map, wide enough to fill the strip and squeezed vertically so any route fits.
    const p = geoEquirectangular().rotate([-at(.5)[0], 0]).scale(1).translate([0, 0]), raw = pts.map(q => p(q)!)
    const xs = raw.map(q => q[0]), ys = raw.map(q => q[1]), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys)
    const pad = w < 640 ? 52 : 130, S = Math.max(w / (2 * Math.PI), Math.min(560, (w - 2 * pad) / Math.max(dx, .001)))
    const k = Math.min(.8, (h - 178) / Math.max(dy * S, 1)), tx = w / 2 - (Math.max(...xs) + Math.min(...xs)) / 2 * S, ty = 124 + (h - 178) / 2 - (Math.max(...ys) + Math.min(...ys)) / 2 * S * k
    const at2 = (q: number[]) => [tx + q[0] * S, ty + q[1] * S * k]
    p.scale(S)
    const path = geoPath(p)
    return { at, d: 'M' + raw.map(q => at2(q).map(n => n.toFixed(1)).join(' ')).join('L'), land: path(land) ?? '', grid: path(geoGraticule().step([15, 15])()) ?? '', a: at2(raw[0]), b: at2(raw[60]), fit: `matrix(1 0 0 ${k} ${tx} ${ty})` }
  }, [a.at[0], a.at[1], b.at[0], b.at[1], w, h])

  const [ticks, setTicks] = useState<[number, number][]>([])
  useEffect(() => { const p = route.current!, L = p.getTotalLength(); setTicks(Array.from({ length: days - 1 }, (_, i) => { const q = p.getPointAtLength(L * (i + 1) / days); return [q.x, q.y] })) }, [m.d, days])
  const was = useRef(0)
  useEffect(() => {
    const from = was.current; was.current = t
    const mp = { path: route.current!, align: route.current!, alignOrigin: [.5, .86] as any, start: from, end: t }
    const time = calm() ? 0 : Math.max(.4, Math.abs(t - from) * 3.2)
    const x = gsap.to(walker.current, { motionPath: mp, duration: time, ease: 'power1.inOut' })
    const y = gsap.fromTo(trail.current, { strokeDashoffset: 1 - from }, { strokeDashoffset: 1 - t, duration: time, ease: 'power1.inOut' })
    return () => { x.kill(); y.kill() }
  }, [t, m.d])

  const here = m.at(t), night = t < 1 && nightAt(here[0], now), hr = hourAt(here[0], now)
  const mood: Mood = t >= 1 ? 'arrived' : night ? 'resting' : 'walking'
  const clock = `${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor(hr % 1 * 60)).padStart(2, '0')}`
  const note = t >= 1 ? `Arrived ${dayTime(mail.arrivesAt)}.` : night ? `It’s ${clock} where Otto is, so he’s resting.` : `It’s ${clock} where Otto is. He’s walking.`
  return <div className={`map ${night ? 'is-night' : ''}`} ref={box}>
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={`From ${a.name} to ${b.name}. ${Math.round(t * 100)}% of the way, ${left(mail.arrivesAt - now)}.`}>
      <g transform={m.fit}><path d={m.grid} className="map-grid" /><path d={m.land} className="map-land" /></g>
      <path d={m.d} ref={route} className="map-route" /><path d={m.d} ref={trail} className="map-trail" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
      {ticks.map(([x, y], i) => <g key={i} className={t >= (i + 1) / days ? 'tick done' : 'tick'}><circle cx={x} cy={y} r="4" /><text x={x} y={y + 21}>day {i + 1}</text></g>)}
      <g className="map-end"><circle cx={m.a[0]} cy={m.a[1]} r="5" /><circle cx={m.b[0]} cy={m.b[1]} r="7" className="to" /></g>
    </svg>
    <div className="map-otto" ref={walker}><Otto mood={mood} progress={t * 100} night={night} stamp={stamp} /></div>
    <div className="map-top"><span className="mono">{a.name} <i>→</i> {b.name}</span><span className="mono">{t < 1 ? `${xy(here)} · ${left(mail.arrivesAt - now)}` : 'Arrived'}</span></div>
    <p className="map-note" style={{ textAlign: m.a[0] + (m.b[0] - m.a[0]) * t < w * .4 ? 'right' : undefined }}>{note}{(a.made_up || b.made_up) && ' Part of this route is made up, because someone keeps their region private.'}</p>
  </div>
}
