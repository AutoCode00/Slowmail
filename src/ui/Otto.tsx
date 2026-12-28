import { useEffect, useRef, useState } from 'react'
import { Alignment, Fit, Layout, Rive, RuntimeLoader } from '@rive-app/canvas'
import wasm from '@rive-app/canvas/rive.wasm?url'
import riv from '../assets/otto.riv?inline'
import { calm } from '../lib/feel'
RuntimeLoader.setWasmUrl(wasm)
// Otto is 24 KB, so he ships inside the app: no extra request, and any host can serve him.
const bytes = Uint8Array.from(atob(riv.slice(riv.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer

export const OTTO = { waiting: 0, filling: 1, sealed: 2, walking: 3, resting: 4, arrived: 5, blocked: 6, pinning: 7 } as const
export type Mood = keyof typeof OTTO

interface Props { mood?: Mood; progress?: number; night?: boolean; stamp?: number; follow?: boolean; look?: [number, number]; board?: 'Otto' | 'Face'; className?: string; label?: string }

/** Otto, played by Rive. Everything he does comes from six bound values. */
export function Otto({ mood = 'waiting', progress = 0, night = false, stamp = 2, follow = false, look, board = 'Otto', className = '', label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), rive = useRef<Rive | null>(null)
  const [state, setState] = useState<'loading' | 'on' | 'failed'>('loading')
  const still = useRef(0)
  // Reduced motion: let him reach the pose, then hold it.
  const settle = () => { if (!calm() || !rive.current) return; rive.current.play(); clearTimeout(still.current); still.current = window.setTimeout(() => rive.current?.pause(), 1500) }

  useEffect(() => {
    const c = canvas.current!
    let seen = true
    const r = new Rive({
      buffer: bytes, canvas: c, artboard: board, stateMachine: 'Main', autoplay: true, autoBind: true,
      layout: new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter }), shouldDisableRiveListeners: true,
      onLoad: () => { rive.current = r; r.resizeDrawingSurfaceToCanvas(); setState('on'); if (!seen) r.pause() },
      onLoadError: () => setState('failed'),
    })
    const size = new ResizeObserver(() => rive.current?.resizeDrawingSurfaceToCanvas()); size.observe(c)
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (calm()) return; seen ? rive.current?.play() : rive.current?.pause() }); eye.observe(c)
    return () => { size.disconnect(); eye.disconnect(); clearTimeout(still.current); rive.current = null; r.cleanup() }
  }, [board])

  useEffect(() => {
    const v = rive.current?.viewModelInstance; if (state !== 'on' || !v) return
    const n = (k: string, x: number) => { const p = v.number(k); if (p) p.value = x }
    n('state', OTTO[mood]); n('progress', Math.max(0, Math.min(100, progress))); n('stamp', stamp)
    const b = v.boolean('isNight'); if (b) b.value = night
    if (look) { n('lookX', look[0]); n('lookY', look[1]) }
    settle()
  }, [state, mood, progress, night, stamp, look?.[0], look?.[1]])

  useEffect(() => {
    if (!follow || state !== 'on' || calm()) return
    const v = rive.current?.viewModelInstance, x = v?.number('lookX'), y = v?.number('lookY'); if (!x || !y) return
    let tx = 0, ty = 0, raf = 0
    const move = (e: PointerEvent) => { const b = canvas.current?.getBoundingClientRect(); if (!b) return; tx = Math.max(-1, Math.min(1, (e.clientX - b.x - b.width / 2) / 420)); ty = Math.max(-1, Math.min(1, (e.clientY - b.y - b.height / 2) / 320)) }
    const step = () => { x.value += (tx - x.value) * .12; y.value += (ty - y.value) * .12; raf = requestAnimationFrame(step) }
    window.addEventListener('pointermove', move); raf = requestAnimationFrame(step)
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [follow, state])

  return <span className={`otto ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {state === 'failed' ? <OttoMark /> : <canvas ref={canvas} />}
  </span>
}

/** The logo: Otto's flap and two eyes. */
export const OttoMark = ({ size, plain }: { size?: number; plain?: boolean }) => (
  <svg viewBox="0 0 40 32" width={size} height={size && size * .8} aria-hidden="true">
    <rect x="1" y="1" width="38" height="30" rx="9" fill={plain ? 'none' : '#F60'} stroke={plain ? 'currentColor' : 'none'} strokeWidth="2.4" />
    <path d="M4 5.500 L17 15 Q20 17 23 15 L36 5.500" fill="none" stroke={plain ? 'currentColor' : '#7A2400'} strokeWidth="2.4" strokeLinecap="round" />
    <ellipse cx="12" cy="20" rx="2.300" ry="3" fill={plain ? 'currentColor' : '#2A1208'} /><ellipse cx="28" cy="20" rx="2.300" ry="3" fill={plain ? 'currentColor' : '#2A1208'} />
  </svg>
)
