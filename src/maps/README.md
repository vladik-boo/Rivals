# src/maps — arena maps and navigation

Plain script, defines global `MAPS` (Node: `require('./maps.js')`). Preview: open `preview.html`
(`?map=docks&scale=14&nav=0`). Tests: `node src/maps/maps.test.js`.

Maps (all point-symmetric, team `a` at −Z, team `b` at +Z):

| id | name | size | idea |
|---|---|---|---|
| `plaza` | Plaza | 56×56 | town square, fountain, team terraces, side rooftops, market stalls |
| `docks` | Docks | 64×44 | open warehouse in the middle, 2-high container stacks with stairs, crane |
| `temple` | Temple | 52×52 | raised temple with roof and 4 staircases, colonnades, side ledges |
| `range` | Range | 60×40 | bunker with walkable roof, watchtowers, barriers, sandbags, targets |
| `station` | Station | 64×44 | raised platforms, parked trains with climbable roofs, footbridges over the tracks |
| `mesa` | Mesa | 96×96 | big (showdown) desert canyon: walled fort with keep, climbable mesas, camp watchtowers |
| `skyline` | Skyline | 56×56 | rooftops at dusk, bridges from team roofs to a central roof, cars in the streets |
| `foundry` | Foundry | 64×48 | steel works: catwalk ring at 3.6 m, furnace platform, conveyors, tanks |

Adding a map: append the id (core addresses maps by index). Ledges you can drop off / jump onto must have
their edge 0.15–0.25 m past a 0.5 m cell boundary (e.g. `-6.2`), or the nav grid has no node next to the drop.

## `MAPS.get(id)`
```
{ id, name, size:[W,D], ground:'tiles', sky:{top,horizon,sun,sunColor,fog},
  boxes:[[x0,y0,z0,x1,y1,z1,mat]],        // static AABBs; boxes 0..3 are the boundary walls
  spawns:{a:[[x,y,z,yaw]], b:[...], ffa:[...]},
  pickups:[{x,y,z,kind:'hp'|'ammo'}],
  cover:[{x,y,z,nx,nz,node,tall}],         // spots next to walls >=1m; (nx,nz) points away from the wall
  patrol:[{x,y,z,node}],                   // ~9 m apart, spread over all levels
  obj:{flag:{a,b}, safe:{a,b}, mid, big},  // objective points [x,y,z] (feet height, on nav, ~1.3 m clear around
                                           // flags/safes); b = rotated copy of a; big = sized for 10-player showdown
  nav }
```
Units meters, Y up, ground y=0, yaw 0 = facing −Z (CCW). Materials are `TEX` material names.
Stairs are 0.5 m deep steps with ≤0.3 m rise (player step-up is 0.62).

## Navigation (`map.nav`, also `MAPS.nav(map)`)
0.5 m grid, several floor levels per cell (rooftops, balconies, under roofs). Agent radius 0.4, height 1.8.
- `path(from, to)` → `[[x,y,z,kind], ...]` or `null`. A* + string pulling. `kind` of the move into that
  waypoint: 0 walk, 1 jump (≤1.15 m up), 2 drop.
- `nearest([x,y,z])` → node index, `pos(node)` → `[x,y,z]`, `random(rng?)` → reachable `[x,y,z]`.
- `cover` (node indices) + `coverNormal` (Float32Array, xz per entry).
- Flat grid for simple consumers: `cell, w, h, ox, oz, walk:Uint8Array, y:Float32Array`, index `z*w+x`
  (lowest reachable level per cell).
- Raw graph: `nodes` (xyz Float32Array), `linkStart/linkTo/linkCost/linkKind` (CSR), `reach` (1 = in the main
  strongly connected area).

## Helpers
`MAPS.ray(map, origin, dir, maxT)` → `{t, box, n}` or `null` (ground plane included).
`MAPS.los(map, a, b)` → true if nothing blocks the segment.
