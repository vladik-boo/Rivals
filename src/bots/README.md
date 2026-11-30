# Bot AI (`src/bots/bots.js`)

Plain script, zero dependencies, no renderer code. Browser: global `BOTS`. Node: `require('./bots.js')`.
Bots produce the same input a human gives (move, look, fire), so the engine runs them through the normal player controller and they obey the same physics and weapon rules.

Conventions: meters, Y up, ground plane x/z. `yaw` 0 looks toward -Z and grows counter-clockwise from above (forward = `(-sin yaw, 0, -cos yaw)`); `pitch` > 0 looks up. Pass `yawOf(dx, dz)` to `create` if the engine uses another convention.

```js
const bots = BOTS.create({
  map,                      // MAPS.get(id): uses map.nav (grid and/or nav.path), map.cover, map.patrol
  world: { los: (a, b) => true },   // or { ray: (origin[3], dir[3], maxT) => {t}|null }, e.g. MAPS.ray bound to map
  weapons,                  // id -> {range, damage, fireRate, pellets?, auto, melee?, ideal?}
  difficulty: 'normal',     // 'easy' | 'normal' | 'hard'
  seed: 1,
});
bots.add({ id: 'bot1', team: 'b' });     // team null = free-for-all
// every frame:
const cmds = bots.update(dt, {
  time,
  entities: [{ id, team, alive, hp, maxHp, pos:{x,y,z}, vel:{x,y,z}, yaw, pitch, eye: 1.6,
               weapon, weapons:[ids], mag, magSize, ammo, reloading }],   // humans and bots
});
for (const [id, c] of cmds) {
  // c = {moveX, moveZ (world-space dir, |v|<=1), sprint, jump, crouch,
  //      yaw, pitch (absolute), fire, reload, weapon (id to switch to, or null)}
}
bots.onDamage(victimId, attackerId);   // bot turns toward whoever hurt it
bots.onNoise({x,y,z}, radius);         // gunshots, footsteps: nearby bots investigate
bots.debug(id);                        // {state, target, path, lastSeen, yaw, pitch}
```

Positions may also be `[x,y,z]` arrays. Path waypoints may carry a 4th element `1` (jump link): the bot presses jump there.

## Behaviour

States: `patrol` (walk between patrol points or random nav cells), `chase` (path toward a visible but far target while shooting), `strafe` (side-step and keep weapon range, hard bots also jump), `search` (go to the last seen position or a heard noise), `cover` (duck to nearby cover while reloading), `retreat` (low HP: run to a spot the enemy can't see).

Perception: view cone and distance per difficulty, line of sight to head or chest, always notices enemies within 3 m or ones that just shot it.

Aim: reaction delay before the first shot, Gaussian aim error that shrinks while tracking, limited turn speed, target leading and headshots on higher difficulties. Weapon choice scores each owned weapon by range fit, DPS and burst damage, so bots use the shotgun close and the sniper far.

| | reaction | aim error | turn speed | view | extras |
|---|---|---|---|---|---|
| easy | 0.65 s | 0.085 rad | 3.2 rad/s | 38 m, 100° | no leading, rarely uses cover |
| normal | 0.42 s | 0.05 rad | 6 rad/s | 60 m, 120° | some leading and headshots |
| hard | 0.18 s | 0.016 rad | 12 rad/s | 90 m, 150° | full leading, jump-strafe, uses cover |

Tweak any value with `create({ tune: { reaction: 0.3 } })`.

Path finding: if the map's nav has `path()`, bots use it (multi-level). Otherwise they run their own A* (octile heuristic, binary heap, no corner cutting, string pulling) on `nav.walk`.

## Tests

`node --test src/bots/bots.test.js` runs headless unit tests on a stub arena (`_sim.js`: grid collision, hitscan weapons): A* correctness, line of sight, patrol never enters walls, reaction time, hearing, retreat to cover, weapon choice, determinism, accuracy per difficulty, bot duels (hard beats easy ~90%) and free-for-all.
