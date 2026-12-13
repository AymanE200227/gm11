# Among-style multiplayer in Game11 4.3

This is a compact independent web adaptation, not the official Among Us client
or the upstream Python executable. The original 21x12 ship has six rooms and
five task stations. Artwork is drawn locally in canvas/CSS; no ripped assets.

## Rules

- The host chooses 4-10 maximum seats and can change this while waiting.
- At least four players are needed. Only the host starts; full capacity never
  auto-starts. Late joins are rejected after start. Waiting departures are free
  and ownership transfers to the next occupied seat.
- One random impostor; all other players are crew. Roles and remote positions
  are filtered server-side for each viewer.
- Three station tasks per crewmate. Task sequence minigames require proximity,
  matching symbols, and at least three seconds. Ghosts can finish their tasks.
- Crew wins by finishing all tasks or eliminating the impostor. Impostor wins
  on parity with living crew, or when a 60-second reactor sabotage expires.
- Kills require proximity/line of sight and have a 20-second cooldown. Movement
  is server-validated one tile at a time, with wall and speed checks.
- Report a nearby body, or use one emergency per player at the central button.
  Meetings have 15 seconds of discussion plus 30 seconds of voting. Ties and
  skip votes eject nobody. Roles are revealed only after the match.
- Lights reduce crew visibility. Repair at Electrical. Reactor repair requires
  two distinct living players near the reactor station within ten seconds.
  This single-station cooperative repair differs from the original two panels.
- Impostors can hop between three connected vents with a ten-second cooldown.
- Text/voice notes from living players are meeting-only while playing. Ghost
  messages are hidden from living players, including direct audio retrieval.
  Live voice is available to living players in meetings and everyone in the
  lobby; the existing TURN limitation still applies.
- A 120-second loss of heartbeat counts as leaving. Reconnecting sooner resumes
  the same game. A 20-minute match timeout refunds the entries.
- Charge 10 coins only on start. Divide the pot among the winning team including
  ghosts, excluding departed players. Distribute integer remainders in seat
  order. Persist settlement once, together with wins/losses/points/history.

The adaptation intentionally uses one impostor, a small custom map, one task
minigame family, and no cosmetics store, doors, security cameras or additional
special roles. It is designed for a small group, not large-scale competitive
hosting. HTTP updates are authoritative and poll-based rather than a native
real-time game server; mobile latency affects movement responsiveness.

## Mobile and music

Android 4.3 (versionCode 8) switches to sensor landscape when entering the ship
and restores portrait on leaving. Configuration changes preserve the WebView.
Browsers offer fullscreen/orientation lock when supported, and a portrait hint
otherwise. Keyboard arrows/WASD, directional buttons and tap-to-walk work.
The map control toggles between a follow camera and the whole ship.

The supplied MPEG is stored as `web/audio/lobby.mp3`, unchanged. Default volume
is 0.12; the slider caps it at 0.3. A separate persistent music toggle is on the
header and in settings. Playback begins only after a user gesture, loops in the
lobby, and pauses during gameplay, chat/microphone use and app backgrounding.

## Verification

`npm test`: 30 tests, including nine new Among tests for lobby/host/capacity,
movement/hidden state, tasks/ghosts, kills/reports/voting, sabotage/vents,
chat separation, disconnect timers and durable coin conservation.

Four isolated browser accounts completed an end-to-end private game: manual
start below capacity, soft music/pause, touch movement, tap-to-walk, task
completion, meeting chat, voting and crew payout. Portrait, landscape and
desktop screenshots plus nonblank canvas pixels checked. Android build and
Cloudflare dry-run validated. Real Android rotation and separate physical
phones were not available for hardware testing.
