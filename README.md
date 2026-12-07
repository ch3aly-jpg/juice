# juice

An Agent Skill and a small JavaScript library that teach a coding agent to add game feel: screen shake, hitstop, particles, squash and stretch, easing, hit flash and sound.

<img src="media/demo.gif" width="600" alt="The same brick breaker with juice off (grey boxes, no feedback) and then on (colour, particles, shake, squash and stretch, floating score)">

That is the same brick breaker twice. The rules and the collision code do not change; only the feedback layer is switched off and on. You can [play it here](https://ch3aly-jpg.github.io/juice/) and press <kbd>J</kbd> to flip it, or turn each effect off on its own to see what it was doing.

Agents are good at making a game that works and bad at making one that feels like anything. What they lack is a long list of small, tuned details: how long a freeze frame lasts, why shake is driven by noise and trauma squared, why squash has to keep the area constant, why the pitch climbs with a combo. The skill gives them that list and an order to work through it in.

## Install

In Claude Code:

```
/plugin marketplace add ch3aly-jpg/juice
/plugin install juice@juice
```

For other agents that read a skills folder, `npx skills add ch3aly-jpg/juice`, or copy the folder by hand:

```bash
git clone https://github.com/ch3aly-jpg/juice
cp -r juice/skills/juice ~/.claude/skills/    # or ~/.codex/skills/
```

If your agent has no skill support, paste `skills/juice/SKILL.md` into `AGENTS.md`, `.cursorrules` or `CLAUDE.md`. Then ask in your own words: "make the jump feel better", "this feels floaty", "audit the game feel".

## One sentence, one game

I gave a fresh agent the skill and a plain top-down arena shooter it had never seen, with the prompt *"This game feels flat and dead. Make it feel juicy."* It did not touch the rules, speeds or hitboxes. Both versions are in [`examples/`](examples/).

| Before | After |
|---|---|
| <img src="media/shooter-flat.png" width="420" alt="Flat arena shooter: grey background, plain circles"> | <img src="media/shooter-juiced.png" width="420" alt="Juiced arena shooter: glow, particles, floating damage numbers, trails"> |

## The order the skill works in

The skill maps every event in the game, checks which of these layers each one already has, and adds the missing ones top to bottom. The early ones give the most feel per line of code. Heavy events get more layers at higher strength, so a boss kill still reads as bigger than a coin.

| # | Layer | What it does | Starting numbers |
|---|---|---|---|
| 1 | Sound | Every event makes a sound, pitch varies each time | +-8% pitch, +5% per combo step |
| 2 | Hit flash | The struck thing turns white | 60-100 ms |
| 3 | Particles | Debris thrown along the impact direction | 12-24 at 80-350 px/s |
| 4 | Screen shake | Trauma model on smooth noise, with roll | offset = max * trauma² |
| 5 | Hitstop | Freeze the simulation, keep rendering | 40-90 ms, never stacks |
| 6 | Squash and stretch | Volume-preserving deformation on a spring | 25-35% on impact |
| 7 | Easing | Nothing appears or moves linearly | outBack in, inQuad out |
| 8 | Camera kick | Directional punch toward the force | 5-8 px |
| 9 | Floating text | Score and damage pop from the source | grows with combo |
| 10 | Trails | Fast things leave a path | 8-20 samples |
| 11 | Persistence | Broken things tumble away instead of vanishing | 0.4-0.8 s |
| 12 | Slow-mo | Only for the final blow | 0.15-0.3x for about 1 s |

The reasoning and the usual mistakes for each one are in [`references/techniques.md`](skills/juice/references/techniques.md). Recipes for Phaser, PixiJS, Three.js, Kaplay, Godot 4 and Unity are in [`references/engines.md`](skills/juice/references/engines.md).

## juice.js

For canvas and DOM games the skill drops in [`src/juice.js`](src/juice.js) rather than writing shake and particles from scratch each time. It is one file of about 400 lines with no dependencies, and you can copy it into a project without the skill.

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

Beyond what that shows, there are tweens with delays and callbacks, springs, 13 easing curves, frame-rate independent smoothing, a `cssTransform()` for DOM games, and `offsetX`, `offsetY` and `roll` to feed a Three.js camera. The sounds (`hit`, `blip`, `coin`, `jump`, `land`, `explode`, `hurt`, `power`) are synthesised with WebAudio, so there are no audio files. Every effect has its own switch under `enabled`, `setAll(on)` turns them all off at once, and `intensity` scales the lot. It runs in Node without the audio, which is how `npm test` covers it.

## Not hurting the player

The skill tells the agent to read `prefers-reduced-motion` and scale shake down, to offer a shake setting, to flash the object rather than the whole screen, to never flash more than three times a second, and to keep the HUD outside the shaking camera. The demo does all of these.

## Credits

- Martin Jonasson and Petri Purho, *Juice it or lose it* (2012)
- Jan Willem Nijman, *The art of screenshake* (2013)
- Squirrel Eiserloh, *Math for Game Programmers: Juicing Your Cameras With Math* (GDC 2016)
- Steve Swink, *Game Feel* (2008)

Recipes for more engines (Bevy, LÖVE, Defold, GameMaker, Unreal) and better numbers backed by a demo are the most useful contributions.

MIT licence.
