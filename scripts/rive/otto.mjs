// Draws and animates Otto, then writes src/assets/otto.riv.   npm run otto
import fs from 'node:fs'
import { Riv } from './riv.mjs'

const C = { body: '#FF6A0A', light: '#FF8A33', deep: '#E25200', flap: '#F05A00', inside: '#A83A00', line: '#8F2E0055', cream: '#F4E4D3', boot: '#7A2A12', ink: '#2A1208', paper: '#F3F2EC', cheek: '#FFB07A', pale: '#D9D5CB' }
const STAMP = ['#D8456B', '#2F7FB5', '#5F8A3A'] // swift, bicycle, snail

const riv = new Riv()
riv.viewModel('Otto', { state: 0, progress: 0, isNight: false, stamp: 2, lookX: 0, lookY: 0 })
const a = riv.artboard('Otto', 500, 500)

// Rive paints the first sibling on top, so parts are listed front to back.
const root = a.node(a.root, { x: 250, y: 428 })
const ground = a.node(a.root, { x: 250, y: 462 })
const fill = a.shape(ground, { d: 'M-150 0 L150 0' }, { stroke: '#FF6600', width: 5, trim: [0, 0] })
a.shape(ground, { d: 'M-150 0 L150 0' }, { stroke: '#8A817B66', width: 3, dash: [1, 11] })
const shadow = a.shape(a.root, { ellipse: [210, 18] }, { fill: '#00000059' }, { x: 250, y: 436 }).id

const lean = a.node(root)                       // pivot at the feet
const torso = a.node(lean, { y: -50 })          // pivot at the hips; everything above moves with it

// Right arm and lantern, in front
const armR = a.node(torso, { x: 128, y: -72, rotation: .5 })
a.shape(armR, { d: 'M0 0 Q20 10 34 34' }, { stroke: C.deep, width: 15 })
const lantern = a.node(armR, { x: 36, y: 40, rotation: -.5, opacity: 0 })
a.shape(lantern, { d: 'M-11 10 Q0 -16 11 10' }, { stroke: C.cream, width: 3 })
a.shape(lantern, { rect: [30, 7], r: 3 }, { fill: C.cream }, { y: 12 })
a.shape(lantern, { rect: [30, 7], r: 3 }, { fill: C.cream }, { y: 50 })
a.shape(lantern, { ellipse: [11, 17] }, { fill: '#FFF6D8' }, { y: 32 })
a.shape(lantern, { rect: [24, 34], r: 5 }, { fill: '#FFC24D' }, { y: 31 })
const glow = a.shape(lantern, { ellipse: [230, 230] }, { fill: { radial: true, from: [0, 0], to: [115, 0], stops: [[0, '#FFC24D88'], [.4, '#FFA22E33'], [1, '#FFA22E00']] } }, { y: 31 }).id

// Left arm, sometimes with a drawing pin
const armL = a.node(torso, { x: -128, y: -72, rotation: -.5 })
a.shape(armL, { d: 'M0 0 Q-20 10 -34 34' }, { stroke: C.deep, width: 15 })
const pin = a.node(armL, { x: -38, y: 42, rotation: .5, opacity: 0 })
a.shape(pin, { ellipse: [34, 14] }, { fill: '#F0F0EA' }, { y: -30 })
a.shape(pin, { rect: [16, 24], r: 4 }, { fill: C.pale }, { y: -18 })
a.shape(pin, { ellipse: [36, 13] }, { fill: '#F0F0EA' }, { y: -5 })
a.shape(pin, { d: 'M0 0 L0 30' }, { stroke: '#BDB8AE', width: 4 })

const front = a.node(torso)
const seal = a.node(front, { x: 0, y: -108, opacity: 0 })
a.shape(seal, { d: 'M-8 -1 L-2 6 L9 -7' }, { stroke: '#FFFFFFCC', width: 4 })
const sealInk = a.shape(seal, { d: 'M0 -21 C9 -24 13 -15 19 -11 C25 -5 19 3 20 9 C18 18 9 16 3 21 C-5 25 -10 17 -17 14 C-24 8 -18 0 -21 -7 C-19 -16 -9 -15 0 -21 Z' }, { fill: STAMP[2] }).fill

const flap = a.node(front, { y: -184 })
a.shape(flap, { d: 'M-119 8 L-14 75 Q0 84 14 75 L119 8' }, { stroke: '#FFB37A88', width: 3 })
a.shape(flap, { d: 'M-88 -4 L88 -4 C104 -4 116 2 123 12 L17 84 Q0 95 -17 84 L-123 12 C-116 2 -104 -4 -88 -4 Z' }, { fill: { from: [0, 0], to: [0, 92], stops: [[0, '#FF7D1F'], [1, C.flap]] } })
a.shape(flap, { d: 'M-88 -4 L88 -4 C104 -4 116 2 123 12 L17 84 Q0 95 -17 84 L-123 12 C-116 2 -104 -4 -88 -4 Z' }, { fill: '#7A240040' }, { y: 6 })

const face = a.node(front, { y: -88 })
const look = a.node(face), lookV = a.node(look)
const eyes = [], happy = [], cheeks = []
for (const s of [-1, 1]) {
  const e = a.node(lookV, { x: s * 50, y: 0 }); eyes.push(e)
  const lid = a.node(e); eyes.push(lid)
  a.shape(lid, { ellipse: [7, 8] }, { fill: '#FFFFFF' }, { x: 3, y: -5 })
  a.shape(lid, { ellipse: [21, 27] }, { fill: C.ink })
  happy.push(a.shape(lookV, { d: 'M-12 4 Q0 -11 12 4' }, { stroke: C.ink, width: 6 }, { x: s * 50, opacity: 0 }).id)
}
const sleepy = [-1, 1].map(s => a.shape(lookV, { d: 'M-12 0 Q0 9 12 0' }, { stroke: C.ink, width: 6 }, { x: s * 50, y: 2, opacity: 0 }).id)
const smile = a.shape(lookV, { d: 'M-13 0 Q0 13 13 0' }, { stroke: C.ink, width: 5 }, { y: 20 }).id
const grin = a.shape(lookV, { d: 'M-17 0 Q0 5 17 0 Q15 23 0 23 Q-15 23 -17 0 Z' }, { fill: '#7A1D10' }, { y: 17, opacity: 0 }).id
for (const s of [-1, 1]) cheeks.push(a.shape(face, { ellipse: [34, 22] }, { fill: C.cheek + '' }, { x: s * 88, y: 16 }).id)

// The postage stamp, bottom right
const post = a.node(front, { x: 98, y: -34, rotation: .1 })
const icons = [a.node(post, { opacity: 0 }), a.node(post, { opacity: 0 }), a.node(post)]
a.shape(icons[0], { d: 'M-13 -4 Q-3 -7 1 2 Q6 -9 14 -9 Q6 -2 4 7 L0 4 L-3 8 Q-5 -1 -13 -4 Z' }, { fill: '#FFFFFF' })
for (const s of [-1, 1]) a.shape(icons[1], { ellipse: [11, 11] }, { stroke: '#FFFFFF', width: 2 }, { x: s * 8, y: 4 })
a.shape(icons[1], { d: 'M-8 4 L-3 -5 L6 -5 L0 4 L-8 4 M0 4 L-4 -8 M8 4 L5 -9 L9 -9' }, { stroke: '#FFFFFF', width: 2 })
a.shape(icons[2], { d: 'M-1 1 Q0 -4 4 -1 Q7 5 0 6 Q-8 5 -6 -3 Q-2 -11 6 -7' }, { stroke: '#FFFFFF', width: 2.2 }, { x: -2, y: -1 })
a.shape(icons[2], { d: 'M-13 9 L9 9 Q14 8 12 -1 M12 -1 L15 -6 M12 -1 L9 -6' }, { stroke: '#FFFFFF', width: 2.4 })
const stampInk = a.shape(post, { rect: [32, 32], r: 2 }, { fill: STAMP[2] }).fill
a.shape(post, { rect: [40, 40], r: 3 }, { fill: C.paper })

a.shape(front, { d: 'M-116 -16 L-46 -70 M116 -16 L46 -70' }, { stroke: C.line, width: 3 })
a.shape(front, { rect: [270, 188], r: 46 }, { fill: { from: [0, -94], to: [0, 94], stops: [[0, C.light], [.25, C.body], [1, '#F05600']] } }, { y: -94 })

// Back view, for walking away
const back = a.node(torso, { opacity: 0 })
a.shape(back, { d: 'M-116 -14 L-12 -92 Q0 -100 12 -92 L116 -14' }, { stroke: C.line, width: 4 })
a.shape(back, { rect: [270, 188], r: 46 }, { fill: C.body }, { y: -94 })

// Paper, then the open flap behind it
const paper = a.node(torso, { y: -84 })
a.shape(paper, { d: 'M-72 -66 Q-50 -76 -34 -64 Q-14 -76 8 -64 Q24 -72 40 -66' }, { stroke: '#2B3A67', width: 4 })
a.shape(paper, { d: 'M-72 -42 Q-46 -52 -22 -40 Q4 -52 30 -42 Q48 -48 66 -42' }, { stroke: '#2B3A67', width: 4 })
a.shape(paper, { d: 'M-72 -18 Q-50 -28 -30 -17 Q-8 -28 16 -18' }, { stroke: '#2B3A67', width: 4 })
a.shape(paper, { poly: [[-98, -92, 6], [80, -92, 4], [98, -74, 4], [98, 70, 6], [-98, 70, 6]] }, { fill: C.paper })
const flapUp = a.node(torso, { y: -180, scaleY: 0 })
a.shape(flapUp, { d: 'M-122 10 L-17 -88 Q0 -101 17 -88 L122 10 Z' }, { fill: { from: [0, 0], to: [0, -92], stops: [[0, C.inside], [1, '#D04A00']] } })

// Legs, behind the body
const legs = [], feet = []
for (const s of [-1, 1]) {
  const l = a.node(lean, { x: s * 46, y: -56 }); legs.push(l)
  const f = a.node(l, { x: 0, y: 50 }); feet.push(f)
  a.shape(f, { d: 'M-13 -8 L10 -8 Q30 -4 31 8 Q31 11 27 11 L-11 11 Q-16 11 -16 5 Z' }, { fill: C.boot })
  a.shape(l, { d: 'M0 0 L0 46' }, { stroke: C.cream, width: 15 })
}
const dust = [0, 1, 2].map(i => a.shape(root, { ellipse: [16, 16] }, { fill: '#B8AFA8' }, { x: -100, y: -6, opacity: 0 }).id)

/* ---- animation ---- */
const both = (ids, p, k) => ids.map(i => [i, p, k])
const eyesOff = [...both([eyes[0], eyes[2]], 'opacity', [[0, 0]])]
const states = [
  // 0 waiting: taps his foot, looks about
  a.anim('waiting', 150, 1, [
    [feet[1], 'rotation', [[0, 0], [8, -.42], [16, 0], [24, -.42], [32, 0], [40, -.42], [48, 0], [150, 0]]],
    [torso, 'scaleY', [[0, 1], [75, 1.018], [150, 1]]],
    [face, 'x', [[0, 0], [62, 0], [72, 9], [108, 9], [118, 0], [150, 0]]],
    [armR, 'rotation', [[0, .5], [75, .42], [150, .5]]], [armL, 'rotation', [[0, -.5], [75, -.42], [150, -.5]]],
  ]),
  // 1 being filled: flap up, paper settles in, cheeks grow
  a.anim('filling', 96, 1, [
    [flap, 'scaleY', [[0, 0]]], [flapUp, 'scaleY', [[0, 1]]],
    [paper, 'y', [[0, -152], [48, -122], [96, -152]]],
    ...both(cheeks, 'scaleX', [[0, 1.1], [48, 1.65], [96, 1.1]]), ...both(cheeks, 'scaleY', [[0, 1.1], [48, 1.75], [96, 1.1]]),
    [torso, 'scaleX', [[0, 1], [48, 1.045], [96, 1]]], [torso, 'scaleY', [[0, 1], [48, .98], [96, 1]]],
    [smile, 'scaleX', [[0, .8], [48, .45], [96, .8]]],
    [armR, 'rotation', [[0, -.6], [48, -.3], [96, -.6]]], [armL, 'rotation', [[0, .6], [48, .3], [96, .6]]],
  ]),
  // 2 sealed: flap shuts, wax lands, proud
  a.anim('sealed', 130, 0, [
    [flapUp, 'scaleY', [[0, 1, 'in'], [10, 0]]], [flap, 'scaleY', [[0, 0], [10, 0, 'back'], [28, 1]]],
    [paper, 'y', [[0, -122, 'out'], [8, -84]]],
    [seal, 'opacity', [[0, 0], [34, 0, 'linear'], [38, 1]]], [seal, 'scaleX', [[0, 2.6], [34, 2.6, 'in'], [46, .86, 'back'], [62, 1]]], [seal, 'scaleY', [[0, 2.6], [34, 2.6, 'in'], [46, .86, 'back'], [62, 1]]],
    [torso, 'scaleY', [[0, 1], [44, 1], [50, .88, 'back'], [72, 1.05], [130, 1.03]]], [torso, 'scaleX', [[0, 1], [44, 1], [50, 1.07, 'back'], [72, .98], [130, .99]]],
    ...both([eyes[0], eyes[2]], 'opacity', [[0, 1], [56, 1, 'hold'], [58, 0]]), ...both(happy, 'opacity', [[0, 0], [56, 0, 'hold'], [58, 1]]),
    ...both(cheeks, 'scaleX', [[0, 1.4], [60, 1.15]]),
    [armR, 'rotation', [[0, .5], [56, .5, 'back'], [80, .95]]], [armL, 'rotation', [[0, -.5], [56, -.5, 'back'], [80, -.95]]],
  ]),
  // 3 walking: leans into the wind
  a.anim('walking', 44, 1, [
    [seal, 'opacity', [[0, 1]]], [lean, 'rotation', [[0, .1], [22, .13], [44, .1]]],
    [torso, 'y', [[0, -50], [11, -58], [22, -50], [33, -58], [44, -50]]],
    [torso, 'rotation', [[0, -.025], [22, .025], [44, -.025]]],
    [legs[0], 'rotation', [[0, .55], [22, -.55], [44, .55]]], [legs[1], 'rotation', [[0, -.55], [22, .55], [44, -.55]]],
    [feet[0], 'rotation', [[0, .1], [11, .5], [22, -.35], [33, 0], [44, .1]]], [feet[1], 'rotation', [[0, -.35], [11, 0], [22, .1], [33, .5], [44, -.35]]],
    [armR, 'rotation', [[0, .9], [22, .1], [44, .9]]], [armL, 'rotation', [[0, -.1], [22, -.9], [44, -.1]]],
    [flap, 'scaleY', [[0, 1], [11, .95], [22, 1], [33, .94], [44, 1]]],
    [face, 'x', [[0, 12]]], [shadow, 'scaleX', [[0, 1], [11, .92], [22, 1], [33, .92], [44, 1]]],
    ...dust.flatMap((d, i) => { const s = i * 9; return [[d, 'opacity', [[0, 0], [s, 0, 'linear'], [s + 3, .5], [s + 22, 0], [44, 0]]], [d, 'x', [[0, -56], [s, -56, 'out'], [s + 22, -128 - i * 14]]], [d, 'y', [[0, -4], [s, -4, 'out'], [s + 22, -20 - i * 6]]], [d, 'scaleX', [[0, .4], [s, .4, 'out'], [s + 22, 1.4]]], [d, 'scaleY', [[0, .4], [s, .4, 'out'], [s + 22, 1.4]]]] }),
  ]),
  // 4 resting overnight: sits down, eyes shut, slow breath
  a.anim('resting', 200, 1, [
    [seal, 'opacity', [[0, 1]]], ...both(legs, 'scaleY', [[0, .42]]), ...both(legs, 'y', [[0, -28]]), ...both(feet, 'scaleY', [[0, 2]]),
    [torso, 'y', [[0, -20]]], [torso, 'scaleY', [[0, .97], [100, 1.025], [200, .97]]], [torso, 'scaleX', [[0, 1.02], [100, .995], [200, 1.02]]],
    [torso, 'rotation', [[0, -.035]]], ...eyesOff, ...both(sleepy, 'opacity', [[0, 1]]), [smile, 'scaleX', [[0, .7]]],
    [face, 'y', [[0, -84], [100, -87], [200, -84]]], [lantern, 'opacity', [[0, 1]]], [armR, 'rotation', [[0, .15]]], [shadow, 'scaleX', [[0, 1.2]]],
  ]),
  // 5 arrived: jumps, flap pops, paper shoots up
  a.anim('arrived', 170, 0, [
    [lean, 'y', [[0, 0], [14, 0, 'out'], [36, -84, 'in'], [58, 0], [70, 0, 'out'], [84, -26, 'in'], [98, 0]]],
    [torso, 'scaleY', [[0, 1], [14, .8, 'back'], [30, 1.08], [58, 1.02], [64, .84, 'back'], [84, 1.03], [98, .95, 'back'], [116, 1]]],
    [torso, 'scaleX', [[0, 1], [14, 1.1, 'back'], [30, .95], [58, 1], [64, 1.09, 'back'], [84, 1], [116, 1]]],
    [shadow, 'scaleX', [[0, 1], [14, 1.05], [36, .6], [58, 1.05], [84, .86], [98, 1]]], [shadow, 'opacity', [[0, 1], [14, 1], [36, .4], [58, 1]]],
    [flap, 'scaleY', [[0, 1], [24, 1, 'in'], [32, 0]]], [flapUp, 'scaleY', [[0, 0], [32, 0, 'back'], [52, 1]]], [paper, 'y', [[0, -84], [32, -84, 'back'], [60, -164]]],
    ...both(legs, 'scaleY', [[0, 1], [14, .7, 'back'], [30, 1], [58, 1], [64, .75, 'back'], [84, 1]]), ...both(legs, 'y', [[0, -56], [14, -40, 'back'], [30, -56], [58, -56], [64, -42, 'back'], [84, -56]]),
    [armR, 'rotation', [[0, .5], [14, .9, 'back'], [32, -1.4], [100, -1.2]]], [armL, 'rotation', [[0, -.5], [14, -.9, 'back'], [32, 1.4], [100, 1.2]]],
    ...eyesOff, ...both(happy, 'opacity', [[0, 1]]), [grin, 'opacity', [[0, 1]]], [smile, 'opacity', [[0, 0]]],
    ...both(cheeks, 'scaleX', [[0, 1], [40, 1.25]]),
  ]),
  // 6 blocked: turns round quietly and walks off
  a.anim('blocked', 190, 0, [
    [lean, 'scaleX', [[0, 1], [14, 1, 'in'], [30, .04, 'out'], [46, 1]]],
    [paper, 'opacity', [[0, 0]]], [front, 'opacity', [[0, 1, 'hold'], [30, 0]]], [back, 'opacity', [[0, 0, 'hold'], [30, 1]]],
    [root, 'x', [[0, 250], [56, 250, 'in'], [184, 640]]], [root, 'opacity', [[0, 1], [150, 1], [186, 0]]],
    [shadow, 'x', [[0, 250], [56, 250, 'in'], [184, 640]]], [shadow, 'opacity', [[0, 1], [140, 1], [176, 0]]],
    [torso, 'y', [[0, -50], [60, -50], ...[72, 84, 96, 108, 120, 132, 144, 156, 168, 180].map((f, i) => [f, i % 2 ? -50 : -55])]],
    ...legs.map((l, j) => [l, 'rotation', [[0, 0], [58, 0], ...[78, 98, 118, 138, 158, 178].map((f, i) => [f, (i + j) % 2 ? .4 : -.4])]]),
  ]),
  // 7 pinning: for the empty rack
  a.anim('pinning', 120, 1, [
    [pin, 'opacity', [[0, 1]]], [armL, 'rotation', [[0, .9], [50, 1.5, 'in'], [64, 1.05, 'back'], [80, 1.3], [120, .9]]],
    [torso, 'rotation', [[0, 0], [50, .03], [64, -.03], [120, 0]]], [face, 'x', [[0, -10]]], [face, 'y', [[0, -92]]],
    [smile, 'scaleX', [[0, 1], [50, .5], [80, 1]]],
  ]),
]
a.level(states)

const lids = [eyes[1], eyes[3]]
const blink = a.anim('blink', 260, 1, both(lids, 'scaleY', [[0, 1], [120, 1, 'linear'], [125, .08, 'linear'], [131, 1], [236, 1, 'linear'], [240, .08, 'linear'], [245, 1, 'linear'], [249, .08, 'linear'], [255, 1]]))
const day = a.anim('day', 1, 0, [[glow, 'opacity', [[0, 1]]], [lantern, 'scaleX', [[0, 0]]], [lantern, 'scaleY', [[0, 0]]]])
const night = a.anim('night', 90, 1, [[glow, 'opacity', [[0, .85], [30, 1], [52, .8], [90, .85]]], [lantern, 'scaleX', [[0, 1]]], [lantern, 'scaleY', [[0, 1]]]])
const stamps = STAMP.map((c, i) => a.anim(['swift', 'bicycle', 'snail'][i], 1, 0, [[sealInk, 'color', [[0, c]]], [stampInk, 'color', [[0, c]]], ...icons.map((n, j) => [n, 'opacity', [[0, +(i === j)]]])]))
const p0 = a.anim('start', 1, 0, [[fill.trim, 'trimEnd', [[0, 0]]]]), p1 = a.anim('end', 1, 0, [[fill.trim, 'trimEnd', [[0, 1]]]])
const lx = [-1, 1].map(s => a.anim('lookX' + s, 1, 0, [[look, 'x', [[0, s * 15]]]])), ly = [-1, 1].map(s => a.anim('lookY' + s, 1, 0, [[lookV, 'y', [[0, s * 9]]]]))

a.machine('Main', [
  { name: 'State', states: states.map((anim, i) => ({ anim, when: ['state', i], mix: i === 2 || i === 5 ? 90 : 240 })) },
  { name: 'Blink', states: [{ anim: blink }] },
  { name: 'Night', states: [{ anim: day, when: ['isNight', false], mix: 400 }, { anim: night, when: ['isNight', true], mix: 400 }] },
  { name: 'Stamp', states: stamps.map((anim, i) => ({ anim, when: ['stamp', i], mix: 160 })) },
  { name: 'Progress', blend: 'progress', stops: [[0, p0], [100, p1]] },
  { name: 'Look across', blend: 'lookX', stops: [[-1, lx[0]], [1, lx[1]]] },
  { name: 'Look up', blend: 'lookY', stops: [[-1, ly[0]], [1, ly[1]]] },
])
a.write()

/* The big envelope in the hero is drawn in the page; this is only his face. */
const h = riv.artboard('Face', 500, 200)
const hf = h.node(h.root, { x: 250, y: 84 }), hx = h.node(hf), hy = h.node(hx), hl = []
for (const s of [-1, 1]) {
  const l = h.node(hy, { x: s * 92 }); hl.push(l)
  h.shape(l, { ellipse: [13, 15] }, { fill: '#FFFFFF' }, { x: 6, y: -9 })
  h.shape(l, { ellipse: [40, 52] }, { fill: C.ink })
}
const hs = h.shape(hy, { d: 'M-24 0 Q0 24 24 0' }, { stroke: C.ink, width: 9 }, { y: 40 }).id
for (const s of [-1, 1]) h.shape(hf, { ellipse: [62, 38] }, { fill: '#FFA46B' }, { x: s * 166, y: 40 })
const hBreath = h.anim('breathe', 240, 1, [[hs, 'scaleX', [[0, 1], [120, 1.14], [240, 1]]], [hf, 'y', [[0, 84], [120, 80], [240, 84]]]])
const hBlink = h.anim('blink', 300, 1, both(hl, 'scaleY', [[0, 1], [150, 1, 'linear'], [156, .07, 'linear'], [163, 1], [270, 1, 'linear'], [275, .07, 'linear'], [281, 1, 'linear'], [286, .07, 'linear'], [293, 1]]))
const hLX = [-1, 1].map(s => h.anim('x' + s, 1, 0, [[hx, 'x', [[0, s * 26]]]])), hLY = [-1, 1].map(s => h.anim('y' + s, 1, 0, [[hy, 'y', [[0, s * 16]]]]))
h.machine('Main', [
  { name: 'Breathe', states: [{ anim: hBreath }] }, { name: 'Blink', states: [{ anim: hBlink }] },
  { name: 'Look across', blend: 'lookX', stops: [[-1, hLX[0]], [1, hLX[1]]] }, { name: 'Look up', blend: 'lookY', stops: [[-1, hLY[0]], [1, hLY[1]]] },
])
h.write()
fs.writeFileSync(new URL('../../src/assets/otto.riv', import.meta.url), riv.bytes())
console.log('otto.riv', riv.bytes().length, 'bytes,', a.anims.length, 'animations')
