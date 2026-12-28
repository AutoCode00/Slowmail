// A tiny .riv writer. Format: github.com/rive-app/rive-runtime (type and property keys from its generated headers).
// Everything the runtime needs is here: shapes, keyframes, state machine layers, view model, data binding.
const T = { Backboard: 23, Artboard: 1, Node: 2, Shape: 3, StraightVertex: 5, CubicVertex: 6, Ellipse: 4, Rectangle: 7, PointsPath: 16, Fill: 20, Stroke: 24, Solid: 18, LinearGradient: 22, RadialGradient: 17, Stop: 19, Trim: 47, Dash: 507, DashPath: 506, Clip: 42,
  Animation: 31, KeyedObject: 25, KeyedProperty: 26, KeyDouble: 30, KeyColor: 37, Ease: 28, StateMachine: 53, Layer: 57, Any: 62, Entry: 63, Exit: 64, AnimState: 61, Blend1DVM: 528, Blend1DAnim: 75, Transition: 65,
  VMCondition: 482, VMComparator: 479, NumberValue: 484, BoolValue: 481, BindNumber: 473, BindBool: 472, BindContext: 447, ViewModel: 435, VMNumber: 431, VMBool: 448, VMInstance: 437, VMINumber: 442, VMIBool: 449 }
const P = { name: [4, 's'], parent: [5, 'u'], w: [7, 'd'], h: [8, 'd'], defaultSM: [236, 'u'], vm: [583, 'u'], clip: [196, 'b'],
  x: [13, 'd'], y: [14, 'd'], rotation: [15, 'd'], scaleX: [16, 'd'], scaleY: [17, 'd'], opacity: [18, 'd'],
  pw: [20, 'd'], ph: [21, 'd'], radius: [31, 'd'], vx: [24, 'd'], vy: [25, 'd'], vr: [26, 'd'], closed: [32, 'b'],
  inR: [84, 'd'], inD: [85, 'd'], outR: [86, 'd'], outD: [87, 'd'],
  color: [37, 'c'], stopColor: [38, 'c'], stopPos: [39, 'd'], thickness: [47, 'd'], cap: [48, 'u'], join: [49, 'u'],
  gx: [42, 'd'], gy: [33, 'd'], gx2: [34, 'd'], gy2: [35, 'd'], trimStart: [114, 'd'], trimEnd: [115, 'd'], trimMode: [117, 'u'], dash: [692, 'd'], clipSource: [92, 'u'],
  animName: [55, 's'], fps: [56, 'u'], duration: [57, 'u'], loop: [59, 'u'], objectId: [51, 'u'], propertyKey: [53, 'u'], frame: [67, 'u'], interp: [68, 'u'], interpId: [69, 'u'], value: [70, 'd'], colorValue: [88, 'c'],
  x1: [63, 'd'], y1: [64, 'd'], x2: [65, 'd'], y2: [66, 'd'], smName: [138, 's'], animId: [149, 'u'], to: [151, 'u'], flags: [152, 'u'], mix: [158, 'u'], exit: [160, 'u'], blendAnim: [165, 'u'], blendValue: [166, 'd'],
  op: [650, 'u'], cmpNumber: [652, 'd'], cmpBool: [647, 'b'], bindKey: [586, 'u'], bindFlags: [587, 'u'], path: [588, 'y'], vmName: [557, 's'], vmId: [566, 'u'], vmProp: [554, 'u'], vmNumber: [575, 'd'], vmBool: [593, 'b'] }

class Out {
  a = []
  u(v) { v = Math.round(v); do { const b = v % 128; v = Math.floor(v / 128); this.a.push(v ? b | 128 : b) } while (v) }
  s(v) { const b = Buffer.from(v); this.u(b.length); this.a.push(...b) }
  y(v) { const o = new Out(); v.forEach(x => o.u(x)); this.u(o.a.length); this.a.push(...o.a) }
  d(v) { const b = Buffer.alloc(4); b.writeFloatLE(v); this.a.push(...b) }
  c(v) { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); this.a.push(...b) }
  b(v) { this.a.push(v ? 1 : 0) }
}
/** '#rgb', '#rrggbb' or '#rrggbbaa' to ARGB */
export const argb = s => { let h = s.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); const a = h.length === 8 ? parseInt(h.slice(6), 16) : 255; return ((a << 24) | parseInt(h.slice(0, 6), 16)) >>> 0 }

export class Riv {
  constructor() { this.o = new Out(); this.o.a.push(...Buffer.from('RIVE')); this.o.u(7); this.o.u(0); this.o.u(0); this.o.u(0); this.rec('Backboard', {}); this.vmProps = [] }
  rec(type, props) { this.o.u(T[type]); for (const [k, v] of Object.entries(props)) { if (v === undefined) continue; const [key, kind] = P[k]; this.o.u(key); this.o[kind](v) } this.o.u(0) }
  viewModel(name, props) {
    this.rec('ViewModel', { vmName: name })
    for (const [n, v] of Object.entries(props)) { this.vmProps.push(n); this.rec(typeof v === 'boolean' ? 'VMBool' : 'VMNumber', { vmName: n }) }
    this.rec('VMInstance', { name: 'Default', vmId: 0 })
    Object.values(props).forEach((v, i) => this.rec(typeof v === 'boolean' ? 'VMIBool' : 'VMINumber', { parent: 0, vmProp: i, [typeof v === 'boolean' ? 'vmBool' : 'vmNumber']: v }))
  }
  artboard(name, w, h) { return new Artboard(this, name, w, h) }
  bytes() { return Buffer.from(this.o.a) }
}

class Artboard {
  constructor(riv, name, w, h) { Object.assign(this, { riv, list: [], anims: [], sms: [], defaults: new Map() }); this.root = this.add('Artboard', { name, w, h, clip: false, vm: 0, defaultSM: 0 }); this.eases = {} ; for (const [n, e] of Object.entries({ inOut: [.45, 0, .55, 1], out: [.16, 1, .3, 1], in: [.6, 0, .9, .4], back: [.34, 1.7, .5, 1] })) this.eases[n] = this.add('Ease', { x1: e[0], y1: e[1], x2: e[2], y2: e[3] }) }
  add(type, props) { this.list.push([type, props]); return this.list.length - 1 }
  node(parent, props = {}) { return this.add('Node', { parent, ...props }) }
  paint(shape, { fill, stroke, width = 4, trim, dash, opacity }) {
    const ink = (parent, c) => {
      if (typeof c === 'string') return this.add('Solid', { parent, color: argb(c) })
      const g = this.add(c.radial ? 'RadialGradient' : 'LinearGradient', { parent, gx: c.from[0], gy: c.from[1], gx2: c.to[0], gy2: c.to[1] })
      c.stops.forEach(([p, s]) => this.add('Stop', { parent: g, stopColor: argb(s), stopPos: p }))
      return g
    }
    const r = {}
    if (fill) { const f = this.add('Fill', { parent: shape }); r.fill = ink(f, fill) }
    if (stroke) { const s = this.add('Stroke', { parent: shape, thickness: width, cap: 1, join: 1 }); r.stroke = ink(s, stroke); if (trim) r.trim = this.add('Trim', { parent: s, trimStart: trim[0], trimEnd: trim[1], trimMode: 1 }); if (dash) { const d = this.add('DashPath', { parent: s }); dash.forEach(l => this.add('Dash', { parent: d, dash: l })) } }
    return r
  }
  shape(parent, geo, paint, props = {}) {
    const id = this.add('Shape', { parent, ...props })
    if (geo.ellipse) this.add('Ellipse', { parent: id, pw: geo.ellipse[0], ph: geo.ellipse[1] })
    if (geo.rect) this.add('Rectangle', { parent: id, pw: geo.rect[0], ph: geo.rect[1], radius: geo.r ?? 0 })
    if (geo.d) this.svg(id, geo.d)
    if (geo.poly) { const p = this.add('PointsPath', { parent: id, closed: !geo.open }); geo.poly.forEach(([x, y, r]) => this.add('StraightVertex', { parent: p, vx: x, vy: y, vr: r ?? 0 })) }
    return { id, ...this.paint(id, paint) }
  }
  /** Absolute M, L, C, Q and Z only. */
  svg(shape, d) {
    const tok = d.match(/[MLCQZ]|-?\d*\.?\d+/g); let i = 0, cmd, cur
    const subs = []; let v
    const n = () => +tok[i++], pt = () => [n(), n()]
    while (i < tok.length) {
      if (/[A-Z]/.test(tok[i])) cmd = tok[i++]
      if (cmd === 'Z') { v.closed = true; continue }
      if (cmd === 'M') { cur = pt(); v = [{ p: cur }]; subs.push(v); cmd = 'L'; continue }
      const a = v.at(-1)
      if (cmd === 'L') { cur = pt(); v.push({ p: cur }) }
      if (cmd === 'C') { a.out = pt(); const c = pt(); cur = pt(); v.push({ p: cur, in: c }) }
      if (cmd === 'Q') { const q = pt(), e = pt(); a.out = [0, 1].map(k => cur[k] + 2 / 3 * (q[k] - cur[k])); v.push({ p: e, in: [0, 1].map(k => e[k] + 2 / 3 * (q[k] - e[k])) }); cur = e }
    }
    for (const s of subs) {
      if (s.closed && s.length > 2 && Math.hypot(s[0].p[0] - s.at(-1).p[0], s[0].p[1] - s.at(-1).p[1]) < .01) { s[0].in = s.pop().in }
      const p = this.add('PointsPath', { parent: shape, closed: !!s.closed })
      const polar = (o, c) => c ? [Math.atan2(c[1] - o[1], c[0] - o[0]), Math.hypot(c[0] - o[0], c[1] - o[1])] : [0, 0]
      for (const q of s) { const a = polar(q.p, q.in), b = polar(q.p, q.out); this.add('CubicVertex', { parent: p, vx: q.p[0], vy: q.p[1], inR: a[0], inD: a[1], outR: b[0], outD: b[1] }) }
    }
  }
  /** tracks: [objectId, prop, [[frame, value, ease?], ...]] */
  anim(name, duration, loop, tracks) { this.anims.push({ name, duration, loop, tracks }); return this.anims.length - 1 }
  /** Every state keys everything any state touches, so nothing is left over from the state before. */
  level(ids) {
    const all = new Map()
    for (const i of ids) for (const [o, p] of this.anims[i].tracks) all.set(o + ':' + p, [o, p])
    for (const i of ids) { const has = new Set(this.anims[i].tracks.map(([o, p]) => o + ':' + p)); for (const [k, [o, p]] of all) if (!has.has(k)) this.anims[i].tracks.push([o, p, [[0, this.list[o][1][p] ?? ({ scaleX: 1, scaleY: 1, opacity: 1, trimEnd: 0 }[p] ?? 0)]]]) }
  }
  machine(name, layers) { this.sms.push({ name, layers }) }
  bind(prop, bool) { const v = this.riv.vmProps.indexOf(prop); this.riv.rec(bool ? 'BindBool' : 'BindNumber', {}); this.riv.rec('BindContext', { bindKey: bool ? 634 : 636, bindFlags: 0, path: [0, v] }) }
  write() {
    const { riv } = this
    for (const [t, p] of this.list) riv.rec(t, p)
    for (const a of this.anims) {
      riv.rec('Animation', { animName: a.name, fps: 60, duration: a.duration, loop: a.loop })
      const by = new Map(); for (const [o, p, k] of a.tracks) by.set(o, [...(by.get(o) ?? []), [p, k]])
      for (const [o, ps] of by) { riv.rec('KeyedObject', { objectId: o }); for (const [p, ks] of ps) { riv.rec('KeyedProperty', { propertyKey: P[p][0] }); for (const [frame, v, e = 'inOut'] of ks) { const it = e === 'hold' ? { interp: 0 } : e === 'linear' ? { interp: 1 } : { interp: 2, interpId: this.eases[e] }; typeof v === 'string' ? riv.rec('KeyColor', { frame, ...it, colorValue: argb(v) }) : riv.rec('KeyDouble', { frame, ...it, value: v }) } } }
    }
    for (const m of this.sms) {
      riv.rec('StateMachine', { animName: m.name })
      for (const l of m.layers) {
        riv.rec('Layer', { smName: l.name })
        riv.rec('Any', {})
        ;(l.states ?? []).forEach((s, i) => { if (!s.when) return; riv.rec('Transition', { to: 3 + i, mix: s.mix ?? 220 }); const [prop, v] = s.when, bool = typeof v === 'boolean'; riv.rec('VMCondition', { op: 0 }); this.bind(prop, bool); riv.rec('VMComparator', {}); riv.rec(bool ? 'BoolValue' : 'NumberValue', bool ? { cmpBool: v } : { cmpNumber: v }) })
        riv.rec('Entry', {}); riv.rec('Transition', { to: 3 }); riv.rec('Exit', {})
        for (const s of l.states ?? []) riv.rec('AnimState', { animId: s.anim })
        if (l.blend) { this.bind(l.blend, false); riv.rec('Blend1DVM', {}); for (const [v, a] of l.stops) riv.rec('Blend1DAnim', { blendAnim: a, blendValue: v }) }
      }
    }
  }
}
