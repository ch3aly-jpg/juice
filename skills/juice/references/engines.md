# Engine recipes

`juice.js` works anywhere you control a JavaScript game loop. When an engine has its own systems, use them, with the same numbers from `SKILL.md`.

## Plain Canvas 2D

Use `juice.js` directly. See the example in `SKILL.md`. Keep the HUD outside `j.camera(ctx)`.

## DOM / CSS games and playful UIs

```js
const dt = j.step(rawDt)
board.style.transform = j.cssTransform()   // shake + kick
```

Use the Web Animations API for pops: `el.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 250, easing: 'cubic-bezier(.34,1.56,.64,1)' })` (that bezier is a close match to outBack). Draw particles on a fixed, pointer-events-none canvas laid over the page.

## Three.js

```js
const dt = j.step(clock.getDelta())
updateCameraFollow(dt)                 // your normal camera code
camera.position.x += (j.offsetX + j.kickX) * 0.01   // convert px to world units
camera.position.y += (j.offsetY + j.kickY) * 0.01
camera.rotation.z += j.roll
renderer.render(scene, camera)
```

Restore the base camera transform each frame before adding shake, or shake accumulates. For particles, use one `InstancedMesh` (or `Points`) and write `j.particles` into its matrices each frame, or keep a 2D overlay canvas for screen-space effects. Hit flash: `material.emissive.set(0xffffff)` for 80 ms, or a `uFlash` uniform in a custom shader.

## Phaser 3

- Shake: `this.cameras.main.shake(120, 0.008)` is fine for quick work; for trauma-based shake, set `this.cameras.main.setScroll(baseX + j.offsetX, baseY + j.offsetY)` and `setRotation(j.roll)` from `juice.js` each frame.
- Hitstop: `this.physics.world.pause(); this.time.delayedCall(60, () => this.physics.world.resume())`.
- Tweens: `this.tweens.add({ targets: sprite, scaleX: 1, scaleY: 1, duration: 250, ease: 'Back.easeOut' })`.
- Particles (3.60+): `const em = this.add.particles(0, 0, 'spark', { speed: { min: 80, max: 320 }, lifespan: 600, scale: { start: 1, end: 0 }, emitting: false })` then `em.explode(18, x, y)`.
- Flash: `sprite.setTintFill(0xffffff)` then `clearTint()` after 80 ms (`setTint` multiplies and will not go white).
- Slow-mo: `this.time.timeScale = 0.2; this.physics.world.timeScale = 5` (physics timeScale is inverse in Phaser 3), restore both after.

## PixiJS

- Shake: put the world in a container; set `world.position.set(j.offsetX + j.kickX, j.offsetY + j.kickY)` and `world.rotation = j.roll` (set the pivot to the view centre first).
- Flash: `tint` multiplies, so it cannot go white. Use a `ColorMatrixFilter` with `brightness(10)` for 80 ms, or a white copy of the sprite on top.
- Ticker: feed `ticker.deltaMS / 1000` into `j.step`.

## Kaplay (Kaboom successor)

- Shake: `shake(6)` built in. Hitstop: pause your game objects (`obj.paused = true`) for 60 ms with `wait(0.06, () => ...)`.
- Tweens: `tween(obj.scale, vec2(1), 0.25, v => (obj.scale = v), easings.easeOutBack)`.
- Particles: the `particles()` component, or `juice.js` on a raw canvas layer.

## Godot 4

```gdscript
# Camera2D shake with trauma
@export var max_offset := Vector2(16, 12)
@export var max_roll := 0.05
var trauma := 0.0
var noise := FastNoiseLite.new()
var t := 0.0

func add_trauma(amount: float) -> void:
    trauma = clamp(trauma + amount, 0.0, 1.0)

func _process(delta: float) -> void:
    t += delta * 60.0
    trauma = max(trauma - 1.5 * delta, 0.0)
    var s := trauma * trauma
    offset = Vector2(max_offset.x * s * noise.get_noise_2d(1.0, t), max_offset.y * s * noise.get_noise_2d(2.0, t))
    rotation = max_roll * s * noise.get_noise_2d(3.0, t)

# Hitstop (timer must ignore time scale)
func hitstop(seconds: float) -> void:
    Engine.time_scale = 0.0
    await get_tree().create_timer(seconds, true, false, true).timeout
    Engine.time_scale = 1.0
```

- Tweens: `create_tween().tween_property(sprite, "scale", Vector2.ONE, 0.3).from(Vector2(1.3, 0.7)).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)`.
- Particles: `GPUParticles2D` with `one_shot = true`, then `restart()` at the hit point.
- Flash: a `ShaderMaterial` with `uniform float flash; COLOR.rgb = mix(COLOR.rgb, vec3(1.0), flash);`, tween `flash` from 1 to 0.

## Unity

- Shake: Cinemachine Impulse (`CinemachineImpulseSource.GenerateImpulse(force)`), or your own trauma script that offsets a child of the camera with `Mathf.PerlinNoise(seed, Time.unscaledTime * 20f) * 2f - 1f`.
- Hitstop:
  ```csharp
  IEnumerator Hitstop(float seconds) {
      Time.timeScale = 0f;
      yield return new WaitForSecondsRealtime(seconds);
      Time.timeScale = 1f;
  }
  ```
  Guard against overlapping coroutines (track the end time and take the max).
- Squash: scale the visual child, never the collider's object. A spring or DOTween `DOPunchScale(new Vector3(0.3f, -0.3f, 0), 0.3f, 8, 0.6f)`.
- Flash: a material property (`_FlashAmount`) set via `MaterialPropertyBlock`; `SpriteRenderer.color = Color.white` does not brighten.
- Particles: `particleSystem.Emit(count)` at the contact point, rotated to the impact normal.
