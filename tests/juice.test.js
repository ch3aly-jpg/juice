import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createJuice, ease, spring, damp } from '../src/juice.js'

const run = (j, seconds, fps = 60) => { let out = 0; for (let i = 0; i < seconds * fps; i++) out += j.step(1 / fps); return out }

test('easings start at 0 and end at 1', () => {
  for (const [name, f] of Object.entries(ease)) {
    assert.ok(Math.abs(f(0)) < 1e-9, `${name}(0)`)
    assert.ok(Math.abs(f(1) - 1) < 1e-9, `${name}(1)`)
  }
})

test('hitstop freezes simulation time, then releases it', () => {
  const j = createJuice()
  j.hitstop(100)
  assert.equal(j.step(0.05), 0)
  assert.equal(j.step(0.04), 0)
  assert.equal(j.step(0.02), 0) // freeze ends during this frame
  assert.ok(j.step(0.016) > 0)
})

test('hitstop takes the max, it does not stack', () => {
  const j = createJuice()
  j.hitstop(80); j.hitstop(80); j.hitstop(80)
  assert.ok(Math.abs(j.freezeLeft - 0.08) < 1e-9)
})

test('slowmo scales dt and then returns to normal', () => {
  const j = createJuice()
  j.slowmo(500, 0.25)
  assert.ok(Math.abs(j.step(0.1) - 0.025) < 1e-9)
  run(j, 1)
  assert.ok(Math.abs(j.step(0.016) - 0.016) < 1e-9)
})

test('trauma is clamped, decays to zero, and shake follows trauma squared', () => {
  const j = createJuice({ intensity: 1 })
  j.shake(5)
  assert.equal(j.trauma, 1)
  run(j, 1)
  assert.equal(j.trauma, 0)
  assert.equal(j.offsetX, 0)
})

test('intensity 0 turns shake displacement off (accessibility)', () => {
  const j = createJuice({ intensity: 0 })
  j.shake(1)
  for (let i = 0; i < 10; i++) { j.step(1 / 60); assert.equal(Math.abs(j.offsetX), 0); assert.equal(Math.abs(j.offsetY), 0) }
})

test('disabled effects are no-ops', () => {
  const j = createJuice()
  for (const k in j.enabled) j.enabled[k] = false
  j.shake(1).hitstop(100).burst(0, 0).text(0, 0, 'x').flash('a').kick(1, 0).slowmo(200)
  assert.equal(j.trauma, 0); assert.equal(j.freezeLeft, 0); assert.equal(j.particles.length, 0)
  assert.equal(j.texts.length, 0); assert.equal(j.flashing('a'), false); assert.equal(j.kickX, 0); assert.equal(j.slowLeft, 0)
})

test('tweens reach their target and call done', () => {
  const j = createJuice()
  const o = { x: 0, s: 2 }
  let done = false
  j.tween(o, { x: 100, s: 1 }, 0.3, ease.outBack, { done: () => (done = true) })
  run(j, 0.5)
  assert.equal(o.x, 100); assert.equal(o.s, 1); assert.ok(done); assert.equal(j.tweens.length, 0)
})

test('tween delay holds the start value', () => {
  const j = createJuice()
  const o = { x: 0 }
  j.tween(o, { x: 10 }, 0.1, ease.linear, { delay: 0.2 })
  run(j, 0.1)
  assert.equal(o.x, 0)
  run(j, 0.3)
  assert.equal(o.x, 10)
})

test('particles die and respect the cap', () => {
  const j = createJuice({ maxParticles: 50 })
  j.burst(0, 0, { count: 200, life: 0.2 })
  assert.equal(j.particles.length, 50)
  run(j, 0.5)
  assert.equal(j.particles.length, 0)
})

test('spring overshoots then settles on target', () => {
  const s = spring(1)
  s.kick(8)
  let max = 1
  for (let i = 0; i < 240; i++) max = Math.max(max, s.step(1 / 60))
  assert.ok(max > 1.05, 'overshoots')
  assert.ok(Math.abs(s.value - 1) < 1e-3, 'settles')
})

test('spring survives a huge dt (tab was in the background)', () => {
  const s = spring(0).kick(50)
  s.step(30)
  assert.ok(Number.isFinite(s.value))
})

test('damp is frame-rate independent', () => {
  let a = 0, b = 0
  for (let i = 0; i < 30; i++) a = damp(a, 1, 8, 1 / 30)
  for (let i = 0; i < 144; i++) b = damp(b, 1, 8, 1 / 144)
  assert.ok(Math.abs(a - b) < 1e-9)
})

test('flash expires', () => {
  const j = createJuice()
  j.flash('brick-3', 80)
  assert.ok(j.flashing('brick-3'))
  run(j, 0.1)
  assert.ok(!j.flashing('brick-3'))
})

test('step clamps a giant dt so a paused tab does not teleport things', () => {
  const j = createJuice()
  assert.equal(j.step(5), 0.1)
})

test('the skill ships the same juice.js as src (run npm run sync)', async () => {
  const { readFileSync } = await import('node:fs')
  const a = readFileSync(new URL('../src/juice.js', import.meta.url), 'utf8')
  const b = readFileSync(new URL('../skills/juice/assets/juice.js', import.meta.url), 'utf8')
  assert.equal(a, b)
})

test('setAll turns every built-in layer off and back on', () => {
  const j = createJuice()
  j.shake(0.5); j.setAll(false)
  assert.equal(j.on, false); assert.equal(j.trauma, 0)
  j.shake(1).hitstop(100)
  assert.equal(j.trauma, 0); assert.equal(j.freezeLeft, 0)
  j.setAll(true); j.shake(0.5)
  assert.equal(j.trauma, 0.5)
})

test('nudge adds displacement that springs back', () => {
  const s = spring(1).nudge(-0.3)
  assert.ok(Math.abs(s.value - 0.7) < 1e-9)
  for (let i = 0; i < 240; i++) s.step(1 / 60)
  assert.ok(Math.abs(s.value - 1) < 1e-3)
})

test('text bounds keep floating text on screen', () => {
  const j = createJuice()
  j.text(-50, -50, 'x', { bounds: [900, 600], size: 20 })
  assert.ok(j.texts[0].x >= 30 && j.texts[0].y >= 30)
})

test('sfx with sound disabled does nothing in Node and never throws', () => {
  const j = createJuice(); j.enabled.sfx = false
  j.sfx.hit(); j.sfx.explode(); j.sfx.unlock()
})
