# Rivals

[![CI](https://github.com/vladik-boo/Rivals/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vladik-boo/Rivals/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/github/deployments/vladik-boo/Rivals/github-pages?label=pages&logo=github)](https://vladik-boo.github.io/Rivals/)
[![Play now](https://img.shields.io/badge/play-in%20browser-ff5a36?logo=googlechrome&logoColor=white)](https://vladik-boo.github.io/Rivals/)
[![Last commit](https://img.shields.io/github/last-commit/vladik-boo/Rivals/main)](https://github.com/vladik-boo/Rivals/commits/main)

[![VERSUS](assets/preview.png)](https://vladik-boo.github.io/Rivals/)

A fast arena shooter that runs in your browser. Everything (3D engine, textures, sounds, maps, bots) is generated in code and shipped as **one self-contained HTML file**. No downloads, works offline.

## Links

| | |
|---|---|
| ▶️ **Play** | https://vladik-boo.github.io/Rivals/ |
| 📸 Latest CI screenshots | https://vladik-boo.github.io/Rivals/ci/ |
| ⚙️ CI runs | https://github.com/vladik-boo/Rivals/actions/workflows/ci.yml |
| 📄 Module contracts | [CONTRACTS.md](CONTRACTS.md) |
| 🧪 Testing & deploy | [TESTING.md](TESTING.md) |
| 📝 Release notes (EN/RU) | [CHANGELOG.md](CHANGELOG.md) · [Releases](https://github.com/vladik-boo/Rivals/releases) |

## What's in it

- **Maps:** Plaza, Docks, Temple, Range
- **Weapons:** assault rifle, SMG, shotgun, sniper rifle, rocket launcher, pistol, knife
- **Modes:** free-for-all, duel, teams
- **Bots** with path-finding, tactics and three difficulty levels

## Controls

| Key | Action |
|---|---|
| Mouse | Aim |
| Left click / right click | Shoot / aim down sights |
| W A S D | Move |
| Shift | Sprint |
| Space | Jump |
| C | Crouch (slide while sprinting) |
| R | Reload |
| 1 / 2 / 3 | Switch weapon |
| 4 – 9 | Gadgets: bandage, medkit, frag, firecracker, smoke, snare trap (hold to aim the throw, release to throw) |
| G / T | Use the selected gadget / select the next one |
| Tab | Scoreboard |
| Esc | Pause |

## Develop

```bash
npm install
npm run build              # src/ -> index.html (single file)
npm run serve              # http://localhost:4173
npx playwright install chromium
npm test                   # unit tests + headless E2E
```

Source layout: `src/core` (engine and game loop), `src/textures`, `src/audio`, `src/maps`, `src/bots`, `src/ui`, assembled by `tools/build.js`.

## How builds ship

Every push to `main` runs the [CI workflow](.github/workflows/ci.yml): build, unit tests, then end-to-end tests in headless Chrome (software WebGL). The game goes live on GitHub Pages **only if every test passes**; screenshots from each run are published at `/ci/`.
