# Techniques in detail

Each section: what it is, why it works, how to build it, mistakes to avoid, when to skip it.

## Sound

Why: sound is half of impact. A silent hit reads as a miss.

Build: one short sound per event. Synthesise with WebAudio (see `sfx` in `juice.js`) if the project has no audio assets. Randomise pitch by +-5-10% and volume by +-10% on every play. Raise pitch with combo. Route everything through one master gain and a compressor so ten simultaneous hits do not clip.

Mistakes: one sample for every event; identical pitch every time; audio context created before a user gesture (browsers block it; create or resume it on the first click or key press); long tails that smear fast action.

Skip: never. Mute is a player setting, not a design choice.

## Hit flash

Why: the eye catches a change in brightness faster than a change in position. It confirms "that thing was hit" in one frame.

Build: when hit, draw the object pure white (or its silhouette white) for 60-100 ms. Canvas: draw a white shape instead of the sprite, or draw the sprite to an offscreen canvas and fill with `source-atop`. Shaders: `mix(color.rgb, vec3(1.0), flashAmount)`. Tinting with white does **not** work in most engines because tint multiplies.

Mistakes: flashing the whole screen (photosensitivity risk and it hides the action); flashes longer than ~150 ms (reads as a state change, not a hit).

## Particles

Why: they show where contact happened, which direction the force went, and how big it was.

Build: spawn at the contact point. Base direction = impact direction (or the surface normal); spread 0.5-1.2 rad for directional hits, a full circle for explosions. Use 2-3 colours: the object's colour, a lighter tint and white. Particles shrink and fade over life, have drag (they decelerate) and usually gravity. Add a few fast, short-lived, additive "sparks" on top of the main burst.

Mistakes: uniform speed (looks like a ring); no drag (looks like space); too many for a light event; unbounded count (cap and recycle); allocating new objects every frame in big games (pool them).

## Screen shake

Why: it transfers force from the object to the player's body.

Build (trauma model, from Squirrel Eiserloh's GDC 2016 talk "Math for Game Programmers: Juicing Your Cameras With Math"):

```
trauma = clamp(trauma + amount, 0, 1)       // on event
trauma = max(0, trauma - decay * dt)         // every frame, decay ~1.5/s
shake  = trauma * trauma                     // or trauma^3 for even softer small hits
offsetX = maxOffset * shake * noise(t * freq, seedX)
offsetY = maxOffset * shake * noise(t * freq, seedY)
angle   = maxAngle  * shake * noise(t * freq, seedA)
```

Apply after the normal camera follow, so shake never moves the "real" camera.

Mistakes: `Math.random()` per frame (jittery, nauseating); shake proportional to trauma not trauma squared (small hits too loud); shaking the HUD (keep UI stable); shake on every footstep.

Skip / reduce: reduced-motion users, menus, puzzle games where precise reading matters.

## Hitstop (freeze frame)

Why: a brief freeze lets the brain register the impact. Fighting games have used it for decades.

Build: when a medium or heavy hit lands, stop advancing the simulation for 40-200 ms. Keep rendering, keep shake running on real time, keep the hit flash visible. Multiple hits take the max, not the sum.

Mistakes: freezing the renderer (looks like lag); stacking; freezing on light events (game feels sticky); freezing during precise platforming inputs (buffer the input instead of dropping it).

## Squash and stretch

Why: the first principle of animation. Objects that deform look like they have mass and elasticity.

Build: keep volume constant: `sx = 1 + s`, `sy = 1 / (1 + s)`. Moving fast: stretch along velocity (rotate to velocity, scale x). Impact: squash along the normal, then spring back with overshoot. Jump start: stretch up. Land: squash down. Drive `s` with a spring (stiffness 300-600, damping 10-15) so it wobbles once or twice and settles.

Mistakes: scaling without preserving volume (looks like inflation); scaling from the top-left corner (scale around the centre or the feet); applying to hitboxes (deform the drawing only).

## Easing

Why: real objects accelerate and decelerate. Linear motion looks mechanical.

Build:

| Motion | Ease | Duration |
|---|---|---|
| Spawn / pop in | outBack, outElastic | 0.25-0.6 s |
| Move to target (UI, camera) | outCubic, outQuart, outExpo | 0.2-0.4 s |
| Exit / despawn | inBack, inQuad | 0.15-0.3 s |
| Bounce settle | outBounce | 0.4-0.8 s |
| Follow (camera, cursor, pet) | damp(), exponential smoothing | continuous |

Stagger groups (30-60 ms per item) so a grid builds itself in a wave instead of appearing at once.

Mistakes: per-frame `lerp(a, b, 0.1)` (frame-rate dependent: use `1 - exp(-rate * dt)`); ease on gameplay movement that must be precise (keep player control direct and responsive).

## Camera kick

Why: directional shake says where the force came from.

Build: on impact, add a vector of 4-18 px along the impact direction to the camera offset and decay it quickly (exponential, rate ~15-20/s). Recoil on shooting: kick opposite to the shot direction.

## Floating text

Why: numbers that pop from the source make reward and damage readable without looking at the HUD.

Build: spawn at the event, scale in with outBack over ~0.18 s, rise 30-60 px over ~0.9 s with outCubic, fade in the last 40%. Dark outline for contrast on any background. Bigger and warmer colour for bigger values or higher combo. Also pop the HUD counter (spring scale to 1.3 and back) and count up to the new value instead of snapping.

## Trails and afterimages

Why: they show speed and path, and make fast objects easy to track.

Build: store the last 8-20 positions; draw them with decreasing size and alpha. For sprites, draw tinted copies at past positions. Additive blending for glowing projectiles.

## Persistence

Why: the world remembers what happened, so actions feel consequential.

Build: broken things tumble away with velocity from the hit and spin, then fade (0.4-0.8 s). Leave decals, scorch marks, shell casings, scattered coins. Cap and recycle them.

## Slow motion

Why: it frames a climax. The final enemy, the winning goal, the last brick.

Build: time scale 0.15-0.3 for 0.6-1.2 s of real time, then ease back to 1. Darken the edges (vignette) while slow. Pair with the biggest shake and particle burst of the level.

Mistakes: using it often (it stops being special and slows the game down); applying it to input (the player should still control at full rate in action games).

## Ambient life

Not a separate layer but worth a pass at the end: idle animations (breathing scale 1-2%), background that pulses lightly on hits, parallax, subtle light flicker. The world should look alive even when the player does nothing.
