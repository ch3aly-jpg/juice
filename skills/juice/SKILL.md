---
name: juice
description: Add game feel ("juice") to a game so actions feel weighty and satisfying - screen shake, hitstop, particles, squash and stretch, easing, hit flash, camera kick, floating score text, slow-motion finishes and synthesised sound. Use when building or polishing any game or playful interactive scene (Canvas 2D, Three.js, Phaser, PixiJS, Kaplay, Godot, Unity, plain DOM), when the user says a game feels flat, floaty, stiff, dead, cheap or "like a prototype", or asks to make it juicy, punchy, polished or more fun.
---

# Juice

A game with correct rules can still feel dead. Juice is the feedback layer: every player action and every important event gets an immediate, proportional, multi-sensory response. This skill turns "make it feel good" into a concrete, ordered checklist with tuned numbers.

Two rules before anything else:

1. **Never change the rules to add feel.** Juice is presentation. Collision, damage, score, speeds and hitboxes stay exactly as they were. Hitstop and slow-mo pause or slow the simulation for a moment; that is presentation, not a rule change, but keep a game clock or countdown the player races against on real time, or ask first.
2. **Keep a single switch.** Every effect must be behind one flag so the whole layer can be turned off. In `juice.js`, `j.setAll(false)` turns off every built-in layer; read `j.on` to gate the effects you draw yourself (squash, trails, easing, decals, colour). Add a key (J is a good default) and a `?juice=0` URL parameter. This is how you and the user compare before and after.

## Workflow

### 1. Map the events

Read the game loop and list every **event** the player causes or witnesses. Typical ones:

| Event | Weight |
|---|---|
| Move / steer | constant, tiny |
| Jump, dash, shoot, swing | light |
| Land, bounce, wall hit | light |
| Hit an enemy / break an object | medium |
| Take damage | medium-heavy |
| Kill / destroy / collect big item | heavy |
| Level clear, boss kill, death, game over | heaviest |

Write this table into your plan with the file and function where each event happens. If an event has no single place in code (e.g. damage is applied in three spots), make one `onX()` function first. Juice code calls into those hooks; it never lives inside physics math.

### 2. Score what each event already does

For each event, check the 12 layers below and mark which exist. This is the audit. Show it to the user as a compact table before you change code if they asked for a review; otherwise just use it to plan.

### 3. Add layers in this order

Order matters: earlier layers give the most feel per line of code.

1. **Sound** on every event (synthesised is fine; vary pitch +-8% per play).
2. **Hit flash**: the struck thing turns pure white for 60-100 ms.
3. **Particles** at the point of contact, thrown along the impact direction.
4. **Screen shake** via trauma (see numbers below).
5. **Hitstop**: freeze the simulation 40-90 ms on medium hits.
6. **Squash & stretch** on anything that bounces, lands, jumps or gets hit.
7. **Easing** on everything that appears, moves to a target or disappears. No linear UI motion, no instant spawns.
8. **Camera kick**: shove the camera 4-10 px along the impact direction, spring back.
9. **Floating text** for score, damage, pickups; size grows with combo.
10. **Trails / afterimages** for fast objects.
11. **Persistence**: debris, decals, scorch marks, bodies that tumble off instead of vanishing.
12. **Slow-motion** for the final blow only (last enemy, boss, level clear).

Escalate by weight. A light event gets 1-3 layers at low strength; the heaviest gets everything. If every event gets everything, nothing feels big.

**Rapid fire** (more than ~4 hits per second, e.g. a machine gun hitting a wall of enemies): no hitstop on ordinary hits, it would slow the whole game down. Keep hitstop for kills and big hits. Cap shake trauma added per frame, and cut particle counts so the total stays readable.

### 4. Tune with these numbers

These are starting points that work at 60 fps on a ~900 px-wide view. Scale distances with resolution.

| Layer | Light | Medium | Heavy |
|---|---|---|---|
| Shake trauma (0-1, decays 1.5/s, offset = max * trauma^2) | 0.05-0.1 | 0.2-0.35 | 0.6-0.9 |
| Max shake offset / roll | | 12-20 px / 0.05 rad | |
| Hitstop | 0 | 40-90 ms | 120-200 ms |
| Hit flash | 50 ms | 80-100 ms | 120 ms |
| Particles | 4-8, 40-150 px/s | 12-24, 80-350 px/s | 40-150, 100-700 px/s |
| Particle life | 0.2-0.4 s | 0.35-0.8 s | 0.6-1.4 s |
| Camera kick | 0-3 px | 5-8 px | 12-18 px |
| Squash on impact | 10-20% | 25-35% | 40-50% |
| Slow-mo | - | - | 0.15-0.3x for 0.6-1.2 s real time |
| Floating text size | 14-16 px | 18-24 px | 28-40 px |

Details that separate good juice from noise:

- **Shake on noise, not on random().** Random per-frame offsets look like a broken monitor. Sample smooth noise (Perlin/value noise) at ~20 Hz. Square the trauma so small hits stay small.
- **Shake rotation too**, a few hundredths of a radian. Translation-only shake looks cheap.
- **Hitstop takes the max, never sums.** Three hits in one frame should not freeze for 270 ms.
- **During hitstop, keep shaking and keep drawing.** Freeze the simulation, not the renderer.
- **Squash preserves volume**: scaleX = 1 + s, scaleY = 1 / (1 + s). Stretch along velocity, squash along the impact normal. Drive it with a spring so it overshoots and wobbles back. With `juice.js`: `s = spring(0)`, then `s.nudge(-0.3)` on impact for 30% squash (`nudge` adds displacement; `kick` adds velocity).
- **Frame-rate independent smoothing**: use `lerp(a, b, 1 - exp(-rate * dt))`, never `lerp(a, b, 0.1)` per frame.
- **Ease in, ease out:** spawns use `outBack` or `outElastic`, exits use `inQuad` or `inBack`, UI moves use `outCubic` / `outQuart`. Stagger lists by 30-60 ms per item.
- **Pitch rises with combo** (+4-6% per step, capped). It is the cheapest "you are on a roll" signal there is.
- **Things that die should leave.** Spin and fall off screen over 0.4-0.8 s, or leave debris, instead of vanishing.
- **Clamp dt** (max 0.1 s) so a background tab does not explode springs and particles on return.

### 5. Respect the player

- Read `prefers-reduced-motion`. If set, scale shake, kick and slow-mo to ~30% or off, and keep everything else.
- Expose one "screen shake" slider or toggle in settings. `createJuice({ intensity })` scales shake, kick and flash together.
- **Photosensitivity:** no full-screen flashes brighter than a light tint, never more than 3 flashes per second. Flash the object, not the screen.
- Never use colour alone to signal something important. Pair it with shape, motion or sound.
- Juice must never hide information. Particles and text go above the action but must not cover the player character or incoming threats for more than a moment.

### 6. Check it

- Run the game with juice off, then on. Each event in your table must have a visible or audible difference.
- Play for 60 seconds. If the screen is constantly shaking, trauma is too high on light events.
- Check performance: particle count capped (default 2000), no per-frame allocations in hot loops, no `shadowBlur` on hundreds of objects.
- Report to the user what you added per event, and how to turn it off.

## Using juice.js (zero dependencies)

`juice.js` ships next to this file in `assets/juice.js`. It is one ES module, ~400 lines, no dependencies, MIT. Copy it into the project (e.g. `src/lib/juice.js`) instead of writing these systems from scratch, unless the engine already has its own (Godot, Unity: see `references/engines.md`).

```js
import { createJuice, ease, spring } from './lib/juice.js'
const j = createJuice({ intensity: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1 })

function frame(rawDt) {
  const dt = j.step(rawDt)        // 0 during hitstop, scaled during slow-mo
  update(dt)
  ctx.save(); j.camera(ctx, W / 2, H / 2)   // shake + kick (Canvas 2D)
  drawWorld()                      // use j.flashing(id) to draw white
  j.draw(ctx)                      // particles + floating text
  ctx.restore()
  drawHUD()                        // HUD outside the camera stays readable
}

function onEnemyHit(e, dirX, dirY) {
  j.flash(e.id, 90).shake(0.3).hitstop(60).kick(dirX, dirY, 7)
  j.burst(e.x, e.y, { count: 18, color: [e.color, '#fff'], angle: Math.atan2(dirY, dirX), spread: 0.9 })
  j.text(e.x, e.y - 20, '-12', { color: '#ff5d73' })
  j.sfx.hit(1 + combo * 0.05)
}
```

API in one breath: `step(dt)`, `setAll(on)` / `on`, `shake(trauma)`, `hitstop(ms)`, `kick(dx, dy, px)`, `slowmo(ms, scale)`, `flash(key, ms)` / `flashing(key)` (key can be an id or the object itself), `tween(obj, props, sec, ease, { delay, real, done })`, `burst(x, y, opts)`, `text(x, y, str, { bounds: [W, H] })` (bounds keeps it on screen), `camera(ctx, cx, cy)`, `draw(ctx)`, `cssTransform()` for DOM games, `sfx.{hit, blip, coin, jump, land, explode, hurt, power, tone, noise}`, `spring(value, { stiffness, damping })`, `ease.*` (in/out quad, cubic, back, expo, elastic, bounce), `damp(a, b, rate, dt)`, and `enabled.{shake, hitstop, particles, kick, slowmo, text, flash, sfx}`.

For Three.js, apply `j.offsetX + j.kickX`, `j.offsetY + j.kickY` and `j.roll` to the camera position and rotation each frame after your normal camera update, and render particles with your own instanced mesh driven by `j.particles` (each has `x, y, life, maxLife, size, color`), or keep 2D particles on an overlay canvas.

## References

- `references/techniques.md` - every layer in detail with code, common mistakes and when not to use it.
- `references/engines.md` - the same recipes for Phaser, PixiJS, Three.js, Kaplay, Godot 4 and Unity.
- `assets/juice.js` - the library.

Read a reference only when you need the detail; the tables above are enough for most passes.
