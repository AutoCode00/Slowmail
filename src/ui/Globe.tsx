import { useEffect, useRef } from 'react'
import { geoDistance, geoGraticule, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import world from 'world-atlas/land-110m.json'
import { calm, xy } from '../lib/feel'

export const land: any = feature(world as any, (world as any).objects.land)
export interface Dot { at: [number, number]; label?: string }
export interface Arc { a: [number, number]; b: [number, number]; t: number }

/** A wire globe on canvas. Drag it to turn it. */
export function Globe({ dots = [], arcs = [], solid = true, lines = '#6b625c', step = 10, tilt = -18, speed = 4, className = '', drag = true, start = 0, squash = 1 }: { dots?: Dot[]; arcs?: Arc[]; solid?: boolean; lines?: string; step?: number; tilt?: number; speed?: number; className?: string; drag?: boolean; start?: number; squash?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), data = useRef({ dots, arcs }); data.current = { dots, arcs }
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, proj = geoOrthographic().clipAngle(90), path = geoPath(proj, g), grid = geoGraticule().step([step, step])()
    let lon = start, v = calm() ? 0 : speed, last = 0, raf = 0, W = 0, dpr = 1, seen = false, held: number | null = null
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = c.clientWidth; c.width = W * dpr; c.height = W * dpr * squash; proj.scale(W / 2 - 3).translate([W / 2, W / 2]); draw() }
    const draw = () => {
      if (!W) return
      proj.rotate([lon, tilt]); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, W); g.setTransform(dpr, 0, 0, dpr * squash, 0, 0)
      if (solid) { g.beginPath(); path({ type: 'Sphere' }); g.fillStyle = '#151413'; g.fill(); g.beginPath(); path(land); g.fillStyle = '#2b2826'; g.fill(); g.strokeStyle = '#4a433f'; g.lineWidth = .6; g.stroke() }
      g.beginPath(); path(grid); g.strokeStyle = lines; g.lineWidth = solid ? .5 : 1.8; g.globalAlpha = solid ? .5 : .55; g.stroke(); g.globalAlpha = 1
      g.beginPath(); path({ type: 'Sphere' }); g.strokeStyle = lines; g.lineWidth = solid ? 1 : 2; g.stroke()
      const mid: [number, number] = [-lon, -tilt], front = (p: [number, number]) => geoDistance(p, mid) < 1.5
      for (const a of data.current.arcs) {
        g.beginPath(); path({ type: 'LineString', coordinates: [a.a, a.b] }); g.strokeStyle = '#FF660055'; g.lineWidth = 1.2; g.setLineDash([2, 5]); g.stroke(); g.setLineDash([])
        const p = geoInterpolate(a.a, a.b)(a.t); g.beginPath(); path({ type: 'LineString', coordinates: [a.a, p] }); g.strokeStyle = '#FF6600'; g.stroke()
        if (front(p)) point(p, xy(p))
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const d of data.current.dots) if (front(d.at)) point(d.at, d.label)
    }
    const point = (p: [number, number], label?: string) => {
      const q = proj(p)!, s = [q[0], q[1] * squash]; g.beginPath(); g.arc(s[0], s[1], 9, 0, 7); g.fillStyle = '#FF660026'; g.fill(); g.beginPath(); g.arc(s[0], s[1], 3.2, 0, 7); g.fillStyle = '#FF6600'; g.fill()
      if (label) { g.font = '11px "JetBrains Mono Variable", monospace'; g.fillStyle = '#d8d2cc'; g.fillText(label, s[0] + 11, s[1] + 12) }
    }
    const loop = (t: number) => { raf = requestAnimationFrame(loop); if (!seen || t - last < 33) return; if (held === null) lon += v * Math.min(.1, (t - last) / 1000); last = t; draw() }
    const ro = new ResizeObserver(size); ro.observe(c)
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting }); io.observe(c)
    const down = (e: PointerEvent) => { held = e.clientX; c.setPointerCapture(e.pointerId) }, move = (e: PointerEvent) => { if (held === null) return; lon += (e.clientX - held) * .3; held = e.clientX; draw() }, up = () => { held = null }
    if (drag) { c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up) }
    size(); if (!calm()) raf = requestAnimationFrame(loop)
    const redraw = calm() ? setInterval(draw, 1500) : 0
    return () => { cancelAnimationFrame(raf); clearInterval(redraw); ro.disconnect(); io.disconnect(); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, [])
  return <canvas ref={ref} className={`globe ${className}`} aria-hidden="true" style={drag ? { touchAction: 'pan-y', cursor: 'grab' } : { pointerEvents: 'none' }} />
}
