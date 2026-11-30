# Audio module (`src/audio/audio.js`)

Every sound is synthesized in code at runtime (noise, oscillators, filters, a small reverb). No audio files. Global: `window.GameAudio`. No dependencies; load it before the game code.

```js
const audio = GameAudio.create();
// On the first user gesture (click / pointer lock / key):
audio.unlock();              // creates the AudioContext, pre-renders common sounds
audio.preload();             // optional: render everything (~250 ms) behind a loading screen

// Every frame, from the camera:
audio.setListener({x,y,z}, forwardVec, upVec?);

audio.play('rifle');                          // 2D: local player's own sounds, UI
audio.play('rifle', {pos: {x,y,z}});          // 3D: bots, explosions, footsteps
audio.play('footstep', {pos, volume: 0.6, pitch: 1.1, maxDistance: 40});
audio.weapon(weaponId, pos?);                 // fire sound by weapon id (unknown -> rifle)
audio.setMasterVolume(0..1); audio.mute(true);
```

`play` returns `{stop()}` or `null` (audio not unlocked, or source too far away). Before `unlock()` everything is a safe no-op, so `?test=1` runs stay silent.

Sounds (`GameAudio.SOUNDS`):
- Weapons (`GameAudio.WEAPONS`): `rifle smg revolver pistol shotgun sniper rocket blade`
- Player: `reload empty footstep jump land hurt death pickup`
- Feedback: `hit headshot kill explosion`
- UI / match: `ui_click ui_hover round_start round_end victory defeat`

3D: HRTF panning, inverse distance falloff, high-frequency loss with distance, more reverb for far sources, small random pitch variation per shot, max 48 voices.

Listen: `npm run serve`, open `/src/audio/demo.html`. Test: `node --test src/audio/audio.test.js`.
