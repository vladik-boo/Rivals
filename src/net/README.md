# src/net — online play (WebRTC)

`qr.js` → `QRGEN.encode(text,{ecc})` / `QRGEN.svg(text)` (byte mode, versions 1–40; unit test decodes with jsQR).
`net.js` + `net.css` → `NET`: connections, lobby overlay (`#net`), EN/RU strings. Game glue: `src/core/155-net.js` (`NETG`).

## Connecting
- Host: `NET.host()` (or the menu's *Play online*) → room code (6 chars), QR + link `…/?join=CODE`.
- Guest: opening `?join=CODE` calls `NET.join(code)`.
- Signaling: guest sends a non-trickle WebRTC offer to `versus1-CODE` through every relay at once
  (PeerJS cloud `0.peerjs.com` + MQTT brokers emqx/hivemq over WSS); host answers the same way. Relays carry ~2 messages.
- Manual pairing (no relays): host's offer rides in the link hash `#o=…` (deflate+base64url); guest shows a reply code (text + QR) the host pastes.
- STUN only (Google, Cloudflare). No TURN: very strict NATs (some mobile carriers) can fail; the UI says so.
- Test/debug params: `relays=peerjs|mqtt`, `ice=none`, `netdebug=1`.

## Messages (JSON over DataChannels: `c` reliable, `u` unreliable)
Lobby: `hello` `welcome` `room` `me` `ping/pong` `kick`. Game (`t:'g'`, field `k`): host→guests `start` `s` (snapshot 20 Hz) `sh` `rk` `kill` `dmg` `end` `abort`;
guest→host `p` (own state 30 Hz) `sh` `rk` `hit` `fall` `quit`.

## Model
Host runs rules, HP, bots, rockets. Guests move/aim themselves (client-authoritative movement), report bullet/melee hits;
others are drawn from snapshots with 100 ms interpolation. Guest leaving mid-match → their fighter becomes a bot.
Host handoff: `NET.makeHost(pid)` sends `migrate` (room snapshot); the new host re-registers the same room id (PeerJS retries while
the old id frees), everyone else rejoins with the same player id, so teams/settings survive. If the host disappears, the first
remaining player in the list does the same automatically. After a match everyone returns to the lobby (rematch).
