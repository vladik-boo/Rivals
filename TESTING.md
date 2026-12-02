# Testing & deploy

Every push to `main` runs `.github/workflows/ci.yml`:

1. `npm ci`, then `npm run build --if-present` (inlines `src/` into one HTML file: `dist/index.html`, or `./index.html`).
2. `npm run test:unit` — Node's built-in runner (`node --test`) picks up every `*.test.js` (bot AI etc.).
3. `npx playwright test` — headless Chromium with SwiftShader WebGL against the built file.
4. Only if all of that passes, the build is deployed to GitHub Pages. CI screenshots are published at `/ci/`.

Run locally: `npm install && npx playwright install chromium && npm test`. Play locally: `npm run serve`.

## Test hook contract: `window.__game`

The game must expose this object (cheap, always present). With `?test=1` in the URL the game must not need pointer lock, must not autoplay audio, and must log no console errors.

| member | meaning |
|---|---|
| `ready: boolean` | true once renderer and menu are initialised |
| `version: string` | build version |
| `maps(): string[]` | map ids |
| `weapons(): string[]` | weapon ids, in slot order |
| `start(mapId, {bots?, seed?, mode?, teams?})` | start a match at once, skipping menus; `mode` is an index or an id (`duel teams ffa ctf heist wipeout showdown`) |
| `state()` | `{scene: 'menu'\|'playing'\|'paused'\|'over', map, weapon, hp, ammo, kills, deaths, fps, player: {x,y,z,yaw,pitch}, bots: [{id,hp,x,y,z,alive}], mode, obj}`; `obj` = objective state (`kind`, `flags`/`vaults`/`zone`, `goal`) or null |
| `input.move(fwd, strafe)` | each −1..1, held until changed |
| `input.look(dYaw, dPitch)` | radians |
| `input.fire(bool)`, `input.jump()`, `input.reload()`, `input.switchWeapon(indexOrId)` | |
| `step(ms)` *(optional)* | advance the simulation deterministically |

Gameplay tests skip until `window.__game` exists; smoke tests (loads without errors, non-blank canvas) always run.
