# src/ui — menus and HUD

DOM/CSS overlay over the game canvas. Plain script (no imports): `ui.css` + `ui.js` define `window.UI`.
`demo.html?scene=menu|loadout|settings|hud|pause|end` shows every screen without the engine.

## Setup
- `UI.init()` creates `<div id="ui">` on `document.body`.
- `UI.setCatalog({title, subtitle, modes, maps:[{id,name,desc,bg}], difficulties, weapons:[{id,name,slot:'primary'|'secondary'|'melee',dmg,rate,range,icon}]})` overrides defaults (4 maps, 7 weapons). Stats are 0..1.
- `UI.showMenu()` opens the main menu.

## Events (`UI.on(name, cb)`)
- `start` `{mode:'duel'|'teams'|'ffa', map, difficulty:'easy'|'normal'|'hard', loadout:{primary,secondary,melee}}`
- `settings` `{sensitivity, fov, volume}` on every slider change; `UI.getSettings()` for the current values (kept in localStorage)
- `resume`, `quit`, `next-round`

## Screens
`UI.showPause()` (engine calls it when pointer lock is lost), `UI.hidePause()`, `UI.hideAll()` (hides menu/pause/round end, no events),
`UI.showRoundEnd({title, win, scores:{a,b}, stats:[{name,team:'a'|'b',kills,deaths,me}], final})`,
`UI.screen` ('menu'|'pause'|'roundend'|'none'), `UI.isBlocking()`.

## HUD (`UI.hud`)
`show() hide() setHealth(hp,max) setAmmo(mag,reserve) setMagSize(n) setWeapon(id) setScore(a,b,label?) setRound(n) setTimer(sec)
setCrosshairSpread(0..1) setCrosshairVisible(bool) setReloading(bool) hit(isKill,isHead?) damage(angleRad) toast(text,color?)
killFeed({killer,victim,weapon,headshot,killerTeam,victimTeam,killerIsMe,victimIsMe})`
`damage` angle is relative to the view: 0 = in front, positive = to the right.
