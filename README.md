<div align="center">

# juice

**Game feel for coding agents.**

Your agent can build a game that works. This skill makes it build a game that *feels* good:<br>
screen shake, hitstop, particles, squash and stretch, easing, hit flash, camera kick, score pops, slow-mo and sound.

[**Play the live demo**](https://ch3aly-jpg.github.io/juice/) &nbsp;·&nbsp; [Install](#install) &nbsp;·&nbsp; [The 12 layers](#the-12-layers) &nbsp;·&nbsp; [juice.js](#juicejs)

<img src="media/demo.gif" width="600" alt="The same brick breaker with juice off (grey boxes, no feedback) and then juice on (colour, particles, shake, squash and stretch, floating score)">

<sub>Same game, same rules, same code path. Only the feedback layer changes. Press <kbd>J</kbd> in the demo to flip it yourself.</sub>

</div>

---

## Why

Ask any coding agent for a game and you get correct collision, correct scoring, and something that feels like a spreadsheet. Nothing reacts. Hits do not land. It is the "grey box" stage that real game developers never ship.

The fix is well known to game designers ("juice it or lose it") but it is a pile of small, tuned details that agents do not know to add: how many milliseconds a freeze frame lasts, why shake must use noise and trauma squared, why squash must preserve volume, why the pitch should rise with your combo.

`juice` packages that knowledge as:

1. **An Agent Skill** (`skills/juice/SKILL.md`) that gives the agent a workflow: map every game event, audit which feedback layers exist, add them in the order that gives the most feel per line, tune with concrete numbers, respect reduced motion and photosensitivity, and keep a single on/off switch.
2. **`juice.js`**, a single-file, zero-dependency library (~400 lines, MIT) the agent drops into the project, so it does not reinvent shake, hitstop, tweens, springs, particles and synthesised sound every time.
3. **Recipes for other engines**: Phaser, PixiJS, Three.js, Kaplay, Godot 4 and Unity.

Works with Claude Code, Codex, Cursor, Gemini CLI, Copilot and any agent that reads skill folders or markdown instructions.

## One prompt, before and after

A fresh agent got the skill and one sentence: *"This game feels flat and dead. Make it feel juicy."* The game was a plain top-down arena shooter it had never seen ([before](examples/shooter-flat/), [after](examples/shooter-juiced/)). The rules, speeds and hitboxes did not change.

| Before | After |
|---|---|
| <img src="media/shooter-flat.png" width="420" alt="Flat arena shooter: grey background, plain circles"> | <img src="media/shooter-juiced.png" width="420" alt="Juiced arena shooter: glow, particles, floating damage numbers, trails"> |

## Install

**Claude Code (plugin)**

```
/plugin marketplace add ch3aly-jpg/juice
/plugin install juice@juice
```

**Any agent with a skills folder** (Claude Code, Codex, Cursor and others)

```bash
npx skills add ch3aly-jpg/juice
```

**Manual**

```bash
git clone https://github.com/ch3aly-jpg/juice
cp -r juice/skills/juice ~/.claude/skills/      # Claude Code
cp -r juice/skills/juice ~/.codex/skills/       # Codex
```

For agents without skill support, paste `skills/juice/SKILL.md` into your rules file (`AGENTS.md`, `.cursorrules`, `CLAUDE.md`).

Then ask for what you want: *"make the jump feel better"*, *"add juice to the combat"*, *"this feels floaty, fix it"*, or *"audit the game feel"*.

## The 12 layers

The skill adds these in order. Earlier layers give the most feel for the least code. Heavier events get more layers at higher strength, so big moments still feel big.

| # | Layer | What it does | Starting numbers |
|---|---|---|---|
| 1 | Sound | Every event makes a sound, pitch varies each time | +-8% pitch, +5% per combo step |
| 2 | Hit flash | The struck thing turns white | 60-100 ms |
| 3 | Particles | Debris thrown along the impact direction | 12-24 at 80-350 px/s |
| 4 | Screen shake | Trauma model on smooth noise, with roll | offset = max * trauma² |
| 5 | Hitstop | Freeze the simulation, keep rendering | 40-90 ms, never stacks |
| 6 | Squash & stretch | Volume-preserving deformation on a spring | 25-35% on impact |
| 7 | Easing | Nothing appears or moves linearly | outBack in, inQuad out |
| 8 | Camera kick | Directional punch toward the force | 5-8 px |
| 9 | Floating text | Score and damage pop from the source | grows with combo |
| 10 | Trails | Fast things leave a path | 8-20 samples |
| 11 | Persistence | Broken things tumble away instead of vanishing | 0.4-0.8 s |
| 12 | Slow-mo | Only for the final blow | 0.15-0.3x for ~1 s |

Full detail, with the reasoning and the common mistakes for each, is in [`references/techniques.md`](skills/juice/references/techniques.md).

## juice.js

```js
import { createJuice } from './juice.js'

const j = createJuice()

function frame(rawDt) {
  const dt = j.step(rawDt)          // 0 during hitstop, scaled in slow-mo
  update(dt)
  ctx.save()
  j.camera(ctx, W / 2, H / 2)       // shake + kick
  drawWorld()                       // j.flashing(id) -> draw it white
  j.draw(ctx)                       // particles + floating text
  ctx.restore()
}

function onHit(enemy, dx, dy) {
  j.flash(enemy.id).shake(0.3).hitstop(60).kick(dx, dy)
  j.burst(enemy.x, enemy.y, { color: [enemy.color, '#fff'], angle: Math.atan2(dy, dx), spread: 0.9 })
  j.text(enemy.x, enemy.y, '+10')
  j.sfx.hit()
}
```

| | |
|---|---|
| `step(dt)` | Advance everything. Returns the dt your simulation should use. |
| `shake(trauma)` | Add 0-1 trauma. Decays over time; displacement is trauma². |
| `hitstop(ms)` / `slowmo(ms, scale)` | Freeze or slow simulation time. Rendering and shake continue. |
| `kick(dx, dy, px)` | Directional camera punch that springs back. |
| `flash(id, ms)` / `flashing(id)` | Timed flash state for any object. |
| `tween(obj, props, sec, ease, opts)` | Tween any numeric properties. `delay`, `real` time, `done` callback. |
| `burst(x, y, opts)` | Particle burst: count, speed, angle, spread, colours, gravity, drag, glow. |
| `text(x, y, str, opts)` | Floating text that pops, rises and fades. |
| `camera(ctx)` / `draw(ctx)` / `cssTransform()` | Canvas 2D and DOM helpers. Three.js: read `offsetX`, `offsetY`, `roll`. |
| `sfx.hit()` `.blip()` `.coin()` `.jump()` `.land()` `.explode()` `.hurt()` `.power()` | Synthesised with WebAudio. No audio files. |
| `spring()` `ease.*` `damp()` | Springs (`nudge` for squash), 13 easings, frame-rate independent smoothing. |
| `setAll(on)` / `enabled.*` / `intensity` | One master switch, per-layer switches, and one accessibility multiplier. |

To use it without the skill, copy [`src/juice.js`](src/juice.js) into your project. It runs in Node too (minus audio), and has tests: `npm test`.

## Accessibility is part of the skill

Good juice never hurts the player. The skill tells the agent to read `prefers-reduced-motion` and scale shake down, to expose a shake setting, to flash objects instead of the screen, to never flash more than three times a second, and to keep the HUD out of the shaking camera. The demo does all of this.

## Credits

The ideas are not new. They come from game developers who explained them generously:

- Martin Jonasson and Petri Purho, *Juice it or lose it* (2012)
- Jan Willem Nijman (Vlambeer), *The art of screenshake* (2013)
- Squirrel Eiserloh, *Math for Game Programmers: Juicing Your Cameras With Math* (GDC 2016)
- Steve Swink, *Game Feel* (2008)

This project turns their advice into instructions an agent can follow.

## Contributing

Recipes for more engines (Bevy, LÖVE, Defold, GameMaker, Unreal), better numbers backed by a demo, and before/after examples are all welcome. Open an issue or a pull request.

MIT licence.
