// juice.js - game feel in one file. No dependencies.
// Drop it into any canvas / DOM / Three.js game. Works in the browser and in Node (minus audio).
//
//   import { createJuice } from './juice.js'
//   const j = createJuice()
//   function frame(rawDt) {
//     const dt = j.step(rawDt)          // hitstop + slow-mo applied; tweens, shake, particles advance
//     update(dt)
//     ctx.save(); j.camera(ctx)          // shake + kick
//     draw(); j.draw(ctx)                // particles + floating text
//     ctx.restore()
//   }
//   onHit(() => { j.shake(0.35); j.hitstop(70); j.burst(x, y); j.sfx.hit() })

// ---------------------------------------------------------------- easing
// t in [0,1] -> [0,1]. Names follow easings.net so agents and humans share vocabulary.
export const ease = {
  linear: t => t,
  inQuad: t => t * t,
  inCubic: t => t * t * t,
  inBack: t => {
    const c1 = 1.70158, c3 = c1 + 1
    return c3 * t * t * t - c1 * t * t
  },
  outQuad: t => 1 - (1 - t) * (1 - t),
  inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: t => 1 - Math.pow(1 - t, 4),
  outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: t => {
    const c1 = 1.70158, c3 = c1 + 1
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  },
  outElastic: t => {
    if (t === 0 || t === 1) return t
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1
  },
  outBounce: t => {
    const n1 = 7.5625, d1 = 2.75
    if (t < 1 / d1) return n1 * t * t
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375
    return n1 * (t -= 2.625 / d1) * t + 0.984375
  },
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a, b, t) => a + (b - a) * t
// Frame-rate independent smoothing: "close `rate` of the gap per second".
// damp(x, target, 10, dt) behaves the same at 30, 60 and 144 fps, unlike lerp(x, target, 0.1).
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))

// ---------------------------------------------------------------- noise
// Smooth 1D value noise in [-1, 1]. Shake built on noise looks like a camera, not a seizure.
function makeNoise(seed = 1) {
  const perm = new Float32Array(256)
  let s = seed >>> 0 || 1
  for (let i = 0; i < 256; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5
    perm[i] = ((s >>> 0) / 4294967295) * 2 - 1
  }
  return x => {
    const i = Math.floor(x), f = x - i
    const a = perm[i & 255], b = perm[(i + 1) & 255]
    const u = f * f * (3 - 2 * f)
    return a + (b - a) * u
  }
}

// ---------------------------------------------------------------- spring
// Critically-tunable spring. Use for squash & stretch, UI pops, wobble, anything that should overshoot.
//   const s = spring(1); s.target = 1; s.kick(0.6)   -> value overshoots and settles at 1
export function spring(value = 0, { stiffness = 300, damping = 14 } = {}) {
  return {
    value, target: value, velocity: 0, stiffness, damping,
    kick(v) { this.velocity += v; return this },          // adds velocity (a shove)
    nudge(d) { this.value += d; return this },            // adds displacement: nudge(-0.3) = 30% squash, then springs back
    set(v) { this.value = this.target = v; this.velocity = 0; return this },
    step(dt) {
      // semi-implicit Euler, sub-stepped so large dt (tab switch) cannot explode
      let left = Math.min(dt, 0.1)
      while (left > 0) {
        const h = Math.min(left, 1 / 120)
        const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity
        this.velocity += force * h
        this.value += this.velocity * h
        left -= h
      }
      return this.value
    },
  }
}

// ---------------------------------------------------------------- core
export function createJuice(opts = {}) {
  const cfg = {
    maxShake: 18,          // px at trauma 1
    maxRoll: 0.06,         // radians at trauma 1
    shakeFreq: 22,         // noise samples per second
    traumaDecay: 1.6,      // trauma lost per second
    maxParticles: 2000,
    intensity: 1,          // global accessibility multiplier for shake/kick/flash (0 = off)
    seed: 7,
    ...opts,
  }
  const nx = makeNoise(cfg.seed), ny = makeNoise(cfg.seed * 31 + 3), nr = makeNoise(cfg.seed * 7 + 11)

  const j = {
    cfg,
    time: 0,            // scaled game time
    realTime: 0,        // unscaled time
    timeScale: 1,
    trauma: 0,
    kickX: 0, kickY: 0,
    offsetX: 0, offsetY: 0, roll: 0,
    freezeLeft: 0,
    slowLeft: 0, slowScale: 1,
    tweens: [],
    particles: [],
    texts: [],
    flashes: new Map(),
    enabled: {
      shake: true, hitstop: true, particles: true, kick: true, slowmo: true, text: true, flash: true, sfx: true,
    },
  }

  // One switch for every built-in layer. Use j.on in your own code for layers juice.js does not own.
  j.on = true
  j.setAll = on => { j.on = !!on; for (const k in j.enabled) j.enabled[k] = j.on; if (!j.on) j.reset(); return j }

  // -- time ------------------------------------------------------------
  // step(rawDt) -> scaled dt to feed your simulation. Returns 0 during hitstop.
  j.step = rawDt => {
    rawDt = Math.min(Math.max(rawDt, 0), 0.1)
    j.realTime += rawDt

    let scale = 1
    if (j.freezeLeft > 0) { j.freezeLeft -= rawDt; scale = 0 }
    else if (j.slowLeft > 0) {
      j.slowLeft -= rawDt
      scale = j.slowScale
      if (j.slowLeft <= 0) j.slowScale = 1
    }
    j.timeScale = scale
    const dt = rawDt * scale
    j.time += dt

    // shake runs on real time so a freeze-frame still rattles (that is what sells the impact)
    j.trauma = Math.max(0, j.trauma - cfg.traumaDecay * rawDt)
    const amt = j.trauma * j.trauma * cfg.intensity
    const t = j.realTime * cfg.shakeFreq
    j.offsetX = cfg.maxShake * amt * nx(t)
    j.offsetY = cfg.maxShake * amt * ny(t)
    j.roll = cfg.maxRoll * amt * nr(t)
    j.kickX = damp(j.kickX, 0, 18, rawDt)
    j.kickY = damp(j.kickY, 0, 18, rawDt)

    for (let i = j.tweens.length - 1; i >= 0; i--) {
      const tw = j.tweens[i]
      if (tw.delay > 0) { tw.delay -= tw.real ? rawDt : dt; continue }
      tw.t += (tw.real ? rawDt : dt) / tw.dur
      const k = tw.ease(Math.min(tw.t, 1))
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k
      if (tw.t >= 1) { j.tweens.splice(i, 1); tw.done && tw.done() }
    }

    const ps = j.particles
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]
      p.life -= dt
      if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue }
      const drag = Math.exp(-p.drag * dt)
      p.vx *= drag; p.vy = p.vy * drag + p.gravity * dt
      p.x += p.vx * dt; p.y += p.vy * dt
      p.rot += p.spin * dt
    }

    const ts = j.texts
    for (let i = ts.length - 1; i >= 0; i--) {
      const tx = ts[i]
      tx.age += rawDt
      if (tx.age >= tx.life) ts.splice(i, 1)
    }

    for (const [key, f] of j.flashes) {
      const left = f - rawDt
      if (left <= 0) j.flashes.delete(key)
      else j.flashes.set(key, left)
    }
    return dt
  }

  // -- impact ----------------------------------------------------------
  // Trauma model (Squirrel Eiserloh, GDC 2016): add 0.1 for a tap, 0.3 for a hit, 0.6+ for an explosion.
  // Displacement grows with trauma^2, so small hits stay subtle and big ones read as big.
  j.shake = amount => {
    if (!j.enabled.shake) return j
    j.trauma = clamp(j.trauma + amount, 0, 1)
    return j
  }
  // Freeze the simulation for `ms`. 40-90 ms for normal hits, 120-200 ms for kills/crits.
  // Repeated hits take the max, they do not stack, or a combo becomes a slideshow.
  j.hitstop = ms => {
    if (!j.enabled.hitstop) return j
    j.freezeLeft = Math.max(j.freezeLeft, ms / 1000)
    return j
  }
  // Directional camera punch: push the view along the impact direction, it springs back.
  j.kick = (dx, dy, px = 8) => {
    if (!j.enabled.kick) return j
    const len = Math.hypot(dx, dy) || 1
    j.kickX += (dx / len) * px * cfg.intensity
    j.kickY += (dy / len) * px * cfg.intensity
    return j
  }
  // Slow motion for `ms` of real time at `scale` (0.2 = 5x slower). Save it for the last enemy / final blow.
  j.slowmo = (ms, scale = 0.25) => {
    if (!j.enabled.slowmo) return j
    j.slowLeft = Math.max(j.slowLeft, ms / 1000)
    j.slowScale = Math.min(j.slowScale === 1 ? scale : j.slowScale, scale)
    return j
  }
  // Mark something as flashing for `ms`. Read with j.flashing(key) in your draw code.
  // The key can be anything: an id string or the enemy object itself.
  j.flash = (key, ms = 80) => {
    if (!j.enabled.flash || cfg.intensity === 0) return j
    j.flashes.set(key, ms / 1000)
    return j
  }
  j.flashing = key => j.flashes.has(key)

  // -- tweens ----------------------------------------------------------
  // j.tween(brick, { y: 120, scale: 1 }, 0.5, ease.outBack, { delay: 0.05 * i })
  j.tween = (obj, to, dur, easeFn = ease.outCubic, { delay = 0, real = false, done } = {}) => {
    const from = {}
    for (const k in to) from[k] = obj[k]
    const tw = { obj, from, to, dur: Math.max(dur, 1e-4), ease: easeFn, t: 0, delay, real, done }
    j.tweens.push(tw)
    return tw
  }

  // -- particles -------------------------------------------------------
  // j.burst(x, y, { count: 18, color: ['#fff', '#ffd166'], speed: [80, 320], angle: Math.PI / 2, spread: Math.PI })
  j.burst = (x, y, o = {}) => {
    if (!j.enabled.particles) return j
    const {
      count = 16, speed = [60, 280], life = [0.35, 0.8], size = [2, 5],
      angle = 0, spread = Math.PI, gravity = 500, drag = 3,
      color = '#ffffff', shape = 'square', spin = 8, shrink = true, glow = false,
    } = o
    const colors = Array.isArray(color) ? color : [color]
    const rnd = (r) => (Array.isArray(r) ? r[0] + Math.random() * (r[1] - r[0]) : r)
    for (let i = 0; i < count; i++) {
      if (j.particles.length >= cfg.maxParticles) break
      const a = angle + (Math.random() * 2 - 1) * spread
      const sp = rnd(speed)
      const l = rnd(life)
      j.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: l, maxLife: l, size: rnd(size), gravity, drag,
        color: colors[(Math.random() * colors.length) | 0], shape,
        rot: Math.random() * Math.PI * 2, spin: (Math.random() * 2 - 1) * spin, shrink, glow,
      })
    }
    return j
  }

  // -- floating text ---------------------------------------------------
  // j.text(x, y, '+100', { color: '#ffd166', size: 22, bounds: [W, H] })  pops in, rises, fades. bounds keeps it on screen.
  j.text = (x, y, str, o = {}) => {
    if (!j.enabled.text) return j
    if (o.bounds) { const [bw, bh] = o.bounds, m = (o.size ?? 20) * 1.5; x = clamp(x, m, bw - m); y = clamp(y, m + (o.rise ?? 46), bh - m) }
    j.texts.push({ x, y, str: String(str), age: 0, life: o.life ?? 0.9, color: o.color ?? '#fff', size: o.size ?? 20, rise: o.rise ?? 46, font: o.font ?? 'bold {size}px system-ui, sans-serif' })
    return j
  }

  // -- drawing (Canvas 2D) ---------------------------------------------
  // Apply shake + kick around the view centre. Call inside ctx.save()/restore().
  j.camera = (ctx, cx = ctx.canvas.width / 2, cy = ctx.canvas.height / 2) => {
    ctx.translate(cx + j.offsetX + j.kickX, cy + j.offsetY + j.kickY)
    ctx.rotate(j.roll)
    ctx.translate(-cx, -cy)
  }
  j.draw = ctx => {
    for (const p of j.particles) {
      const k = p.life / p.maxLife
      const s = p.shrink ? p.size * k : p.size
      ctx.globalAlpha = Math.min(1, k * 1.6)
      ctx.fillStyle = p.color
      if (p.glow) ctx.globalCompositeOperation = 'lighter'
      if (p.shape === 'circle') {
        ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill()
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-s, -s, s * 2, s * 2); ctx.restore()
      }
      if (p.glow) ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = 1
    for (const t of j.texts) {
      const k = t.age / t.life
      const pop = ease.outBack(Math.min(1, t.age / 0.18))
      ctx.save()
      ctx.translate(t.x, t.y - ease.outCubic(k) * t.rise)
      ctx.scale(pop, pop)
      ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
      ctx.font = t.font.replace('{size}', t.size)
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.lineWidth = Math.max(3, t.size / 6); ctx.strokeStyle = 'rgba(0,0,0,0.55)'
      ctx.strokeText(t.str, 0, 0)
      ctx.fillStyle = t.color; ctx.fillText(t.str, 0, 0)
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }
  // CSS transform for DOM games / UIs: el.style.transform = j.cssTransform()
  j.cssTransform = () => `translate(${(j.offsetX + j.kickX).toFixed(2)}px, ${(j.offsetY + j.kickY).toFixed(2)}px) rotate(${j.roll.toFixed(4)}rad)`

  j.sfx = createSfx(() => j.enabled.sfx)
  j.reset = () => {
    j.trauma = j.kickX = j.kickY = j.offsetX = j.offsetY = j.roll = 0
    j.freezeLeft = j.slowLeft = 0; j.slowScale = 1
    j.tweens.length = 0; j.particles.length = 0; j.texts.length = 0; j.flashes.clear()
  }
  return j
}

// ---------------------------------------------------------------- sound
// Synthesised sound effects. No audio files, no licences. Every call varies pitch slightly:
// the same sample twice in a row is what makes games sound cheap.
export function createSfx(isOn = () => true) {
  let ac = null, master = null, gestured = false
  // Browsers refuse to start audio before a user gesture. Wait for one instead of spamming warnings.
  if (typeof window !== 'undefined') {
    const g = () => { gestured = true; removeEventListener('pointerdown', g); removeEventListener('keydown', g) }
    addEventListener('pointerdown', g); addEventListener('keydown', g)
  }
  const ctx = () => {
    if (typeof window === 'undefined') return null
    if (!ac) {
      if (!gestured) return null
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ac = new AC()
      master = ac.createGain(); master.gain.value = 0.35
      const comp = ac.createDynamicsCompressor()
      master.connect(comp); comp.connect(ac.destination)
    }
    if (ac.state === 'suspended') ac.resume()
    return ac
  }
  const vary = (f, v = 0.08) => f * (1 + (Math.random() * 2 - 1) * v)

  function tone({ type = 'square', from = 440, to = from, dur = 0.1, vol = 0.5, attack = 0.002 }) {
    if (!isOn()) return
    const a = ctx(); if (!a) return
    const t = a.currentTime
    const o = a.createOscillator(), g = a.createGain()
    o.type = type
    o.frequency.setValueAtTime(vary(from), t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, vary(to)), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(master)
    o.start(t); o.stop(t + dur + 0.02)
  }
  function noise({ dur = 0.25, vol = 0.6, from = 3000, to = 200, q = 0.8 }) {
    if (!isOn()) return
    const a = ctx(); if (!a) return
    const t = a.currentTime
    const len = Math.ceil(a.sampleRate * dur)
    const buf = a.createBuffer(1, len, a.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    const src = a.createBufferSource(); src.buffer = buf
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur)
    const g = a.createGain()
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f); f.connect(g); g.connect(master)
    src.start(t)
  }
  return {
    unlock: () => { gestured = true; return ctx() },   // call from a click/key handler
    tone, noise,
    blip: (pitch = 1) => tone({ type: 'square', from: 660 * pitch, to: 990 * pitch, dur: 0.06, vol: 0.25 }),
    hit: (pitch = 1) => { tone({ type: 'triangle', from: 300 * pitch, to: 90 * pitch, dur: 0.12, vol: 0.6 }); noise({ dur: 0.07, vol: 0.3, from: 5000, to: 800 }) },
    coin: (pitch = 1) => { tone({ type: 'square', from: 988 * pitch, to: 988 * pitch, dur: 0.05, vol: 0.2 }); setTimeout(() => tone({ type: 'square', from: 1319 * pitch, to: 1319 * pitch, dur: 0.12, vol: 0.2 }), 50) },
    jump: () => tone({ type: 'square', from: 220, to: 660, dur: 0.14, vol: 0.25 }),
    land: () => noise({ dur: 0.08, vol: 0.35, from: 1200, to: 100 }),
    explode: () => { noise({ dur: 0.5, vol: 0.9, from: 2500, to: 60 }); tone({ type: 'sine', from: 120, to: 30, dur: 0.4, vol: 0.8 }) },
    hurt: () => tone({ type: 'sawtooth', from: 400, to: 80, dur: 0.22, vol: 0.4 }),
    power: () => tone({ type: 'square', from: 300, to: 1200, dur: 0.35, vol: 0.25 }),
  }
}
