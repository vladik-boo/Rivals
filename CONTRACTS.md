# VERSUS — module contracts

Single-file game. `node tools/build.js` → `index.html` (repo root, committed, deployed to Pages).

## Build & module style
- Feature modules live in `src/<module>/` (`textures`, `audio`, `maps`, `bots`, `ui`). Each is a **plain script**
  (no import/export) defining **one global**: `TEX`, `AUDIO`, `MAPS`, `BOTS`, `UI`. `module.exports=…` lines are stripped.
  Files `*.test.js`, `_*.js`, `*.html`, `*.md` are not bundled. `.css` in a module dir is inlined.
- `src/core/*.js` (engine + game, owned by the core thread) are concatenated in name order and wrapped in one IIFE,
  so core names never leak. Core uses a module's global if present, else its built-in fallback (so the game always runs).
- Order in the bundle: textures, audio, maps, bots, ui, then core.

## Conventions
- Units meters, Y up, ground top y=0. Vectors in core are arrays `[x,y,z]`; modules may use `{x,y,z}` at their API edge.
- Yaw radians, 0 = facing −Z, positive = turn left (CCW from above). forward = `[-sin(yaw)cos(p), sin(p), -cos(yaw)cos(p)]`.
  Pitch positive = up, clamped ±1.5.
- Player: height 1.8 (crouch 1.25), radius 0.38, eye = height−0.18, step-up 0.62 (on ground), gravity 22,
  jump v=7.3 (≈1.2 m), walk 7.2, sprint 9.6, crouch 3.6 m/s. HP 100, regen after 5 s.
- Weapon ids: `ar smg sg sr rl dm lmg as gl br mg rg` (primary, GUNS is append-only), `pi rv mp sw` (secondary), `kn ax sh hm dg sp` (melee & utility). `W[id].slot` gives the slot. Weapon flags: `shield` (blocks bullets from the front while held, see `shielded(x,dir)` in 080-combat), `burst`/`bi`, `spin`, `pierce`, `kb` (melee knockback), `heavy` (melee ignores shields), `dash`, `mv` (move speed multiplier). Map ids: `plaza docks temple range station mesa skyline foundry` (append-only, core uses the index). Each map has `obj` (flag/safe points, see src/maps/README.md).
- Modes (MODEID, index = OPT.mode, append-only): `duel` (1×1 rounds, first to 5), `teams` (3×3 rounds), `ffa` (8 players, first to 20),
  objective modes (src/core/115-modes.js, `G.mode.obj`): `ctf` (flags, 3 captures), `heist` = Vault Raid (break the enemy vault), `wipeout`
  (team kill race), `showdown` = Last Stand (FFA, one life, shrinking storm). Difficulty `easy normal hard`.
- Map objective points (maps thread): `MAPS.get(id).obj = {flag:{a,b}, safe:{a,b}, mid, big}` ([x,y,z] at feet height, team a = blue = −Z,
  ~3 m clear around each; a vault is a 2.2×1.8×2.2 box on `safe`). Missing points are derived from the team spawns.
- Bot objectives: core passes `goal:{x,y,z,r,u}` on each snapshot entity; bots walk to it when farther than `r`, wander near it, and with `u`
  (urgent) keep walking there even while fighting.

## Module APIs (as agreed with each thread)
- **TEX**: `TEX.loadAll(gl,size)`, `TEX.MAT[name]={tex,tint,metal,scale}`, `TEX.GLSL` (`sky`, `triTex`, `triNrm`), `TEX.sunDir`.
- **AUDIO**: `AUDIO = createAudio()`-style object: `unlock()`, `setListener(pos,fwd)`, `play(name,{pos,volume,pitch})`,
  `setMasterVolume`, `mute`. Names per audio thread (`rifle smg shotgun sniper rocket pistol blade reload hit headshot kill hurt explosion …`).
- **MAPS**: `MAPS.ids`, `MAPS.get(id)` → `{id,name,size:[W,D],boxes:[[x0,y0,z0,x1,y1,z1,mat]],spawns:{a,b,ffa},sky?:{top,horizon,sun,sunColor,fog}}`,
  `MAPS.nav(map)` → `{path(from,to), random(rng)}`.
- **BOTS**: `BOTS.create({nav,world,weapons,difficulty,seed})` → `sys.add/remove/update(dt,snap)` → `Map id→cmd`
  `{moveX,moveZ,sprint,jump,crouch,yaw,pitch,fire,reload,weapon}`; core applies cmd with the same physics as the player.
  `world.los(a,b)`; events `sys.onDamage(victim,attacker)`, `sys.onNoise(pos,r)`.
- **UI**: see `src/ui/README.md`.
- **ECON** (`src/econ`, before `ui`): coins, unlocks, armor in localStorage `versus.econ`. `coins`, `owns(id)`, `price(id)`, `buy(id)`,
  `equipArmor(id)`, `shield()`, `beginMatch({difficulty})`, `kill({head,streak})`, `matchEnd(win)`, `on('change'|'earn'|'buy')`, `grant(n)`/`reset()` for tests.
  Starters `ar smg pi kn` are free; unpriced ids count as owned. Core gives entities `sh/shMax` (shield soaks damage first); UI hud adds `setArmor(v,max)`, `coins(total,gain,head)`; `hud.hit(kill,head)` shows the gold headshot marker + label. Headshot damage multiplier is `W[id].hs`, default 2 (1.6 for pellet guns).
- **COSM** (`src/cosm`, after `econ`, before `ui`): cosmetics in localStorage `versus.cosm`. Avatar look `{shirt,pants,shoes,acc,skin,hairC,hair,hat,face,back}`
  (colour indices into `COSM.COLORS/SKIN/HAIRC`, item ids from `COSM.HAIR/HATS/FACES/BACKS`), weapon skins `COSM.SKINS` (equip per weapon: `skinOf(w)`, `equipSkin(w,s,all?)`),
  emotes `COSM.EMOTES` (B key), items `'hat:crown' 'skin:gold' 'emote:error'` with `owns/price/buy` (coins via `ECON.spend`). `redeem(code)` checks salted hashes (one use per code).
  Renderer: `colors(look,teamCol,ffa)`, `boxes(look,colors)` (accessory cubes in the head/body frame), `gunCol(skin,i,part,accent,t)`. Online: `net()` / `clean()` travel as `lk` in
  hello → room player → roster → entity (`e.lk`, `e.cz`, `e.cbx`, `e.wsk`); emotes are `{k:'em'}` game messages. ANIM part keys: `col` torso, `arm`, `shoe`, `pants`, `skin`, `hair`, `dark`;
  `ANIM.pose` also returns `body`. Locker tab + Codes window (`locker.js`) plug into the menu through `window.UIEXT` (see ui.js). Ids are append-only.
- **Versions & updates** (`src/update`): the build defines `BUILD={version,build,date,releases}` (semver from `package.json`,
  EN/RU notes from `CHANGELOG.md`, `build` = hash of the sources) and writes the same object to `version.json`.
  `UPDATER`: `version`, `build`, `check()`, `showNotes()`, `apply()`; polls `version.json` (http(s) only) and shows the banner.
  Language from `I18N.lang` / `I18N.on('change')`, falling back to localStorage `versus.lang`. **Every player-visible
  change: add a bullet in both languages under `## Unreleased` in `CHANGELOG.md`.** After the next green deploy CI cuts it
  into the next version (patch; `## Unreleased (minor)` for minor), commits `Release vX.Y.Z`, deploys, tags it and creates the GitHub release.
- **Test hook** (CI thread): `window.__game` = `{ready,version,maps(),weapons(),start(mapId,{bots,mode,weapon}),state(),input{move,look,fire,jump,reload,switchWeapon},step(ms)}`.
  `?test=1` disables audio and pointer lock.
