import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import { useGSAP } from '@gsap/react'
import { local } from './store'
gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, useGSAP)
export { gsap, ScrollTrigger, useGSAP }
export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/* Two paper sounds, made from filtered noise so there are no audio files to load. */
let ctx: AudioContext | null = null
export const muted = () => local.get('muted', false)
export const setMuted = (m: boolean) => local.set('muted', m)
export function paperSound(kind: 'fold' | 'open') {
  if (muted()) return
  try {
    ctx ??= new AudioContext(); const c = ctx, t = c.currentTime
    const n = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = n.getChannelData(0)
    // Crackle: noise that comes in small uneven grains.
    let g = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < .004) g = Math.random(); g *= .9985; d[i] = (Math.random() * 2 - 1) * (g * .8 + .12) }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain()
    s.buffer = n; f.type = 'bandpass'; f.Q.value = .7
    f.frequency.setValueAtTime(kind === 'fold' ? 2600 : 1500, t); f.frequency.exponentialRampToValueAtTime(kind === 'fold' ? 1100 : 3800, t + .3)
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.16, t + .03); v.gain.exponentialRampToValueAtTime(.001, t + (kind === 'fold' ? .28 : .42))
    s.connect(f).connect(v).connect(c.destination); s.start()
  } catch { /* sound is a bonus */ }
}

export const short = (a: string) => a.slice(0, 6) + '…' + a.slice(-4)
const lang = typeof navigator === 'undefined' ? 'en' : navigator.language
export const day = (t: number) => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(t)
export const dayTime = (t: number) => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(t)
export function left(ms: number) {
  if (ms <= 0) return 'here'
  const h = ms / 3_600_000
  if (h >= 36) return `${Math.round(h / 24)} days to go`
  if (h >= 24) return '1 day to go'
  if (h >= 1.5) return `${Math.round(h)} hours to go`
  return h >= 1 ? '1 hour to go' : 'less than an hour to go'
}
export const xy = ([lon, lat]: [number, number]) => `${Math.abs(lat).toFixed(0)}°${lat < 0 ? 'S' : 'N'} ${Math.abs(lon).toFixed(0)}°${lon < 0 ? 'W' : 'E'}`
