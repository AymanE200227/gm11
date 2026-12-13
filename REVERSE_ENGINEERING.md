# Android recovery and integration

## Evidence

The supplied ZIPs contain compiled APKs, not original source projects. Originals
were left unchanged. Decompiled Java is a reconstruction and is not guaranteed
to compile or reproduce the original runtime exactly.

- Analysis workflow: cloned `rea` repository, REA 6.5.0 runtime under isolated
  Node 22.19.0. No global MCP configuration changes.
- Engine: JADX Headless MCP 0.7.1, SHA-256
  `6e5eacf500b64292bfb73c49797c1958f6ee44646e43e868039ae7feb573ff75`.
- Package reports: `output/reverse-engineering/carta-package.json` and
  `output/reverse-engineering/ronda-package.json`.
- Decompiled app-package Java and decoded resources: `carta-source` and
  `ronda-source` within that directory. Obfuscated dependencies outside the
  selected package prefixes are not fully exported.
- `ExportAndroid.java` records the export procedure. `decode-assets.mjs`
  decodes Ronda's base64 PNG resources separated by `@BENDEV@`.
- 87 recovered PNGs and their original names, dimensions and SHA-256 hashes:
  `output/reverse-engineering/ronda-images/inventory.json`.
- Additional reference: `reference/reverse-engineering-skills`. Its malware
  unpacking workflow was not needed; no Android binaries were executed.

## Integrated changes

`web/cards/recovered` contains unchanged recovered high-resolution card atlases:

| Web file | Encoded resource stem | Original metadata |
| --- | --- | --- |
| oros.png | vsriykvwcr | res2048/baraja/oros1.png |
| copas.png | uifbrmznyd | res2048/baraja/copas1.png |
| bastos.png | jeapdgccna | res2048/baraja/bastos1.png |
| espadas.png | ljqazdswej | res2048/baraja/espadas1.png |

CSS uses the five-column, two-row sheets directly, without image modification.
No APK advertising, analytics, authentication or network code is integrated.
Ownership and redistribution rights for supplied APK artwork have not been
established by decompilation; confirm rights before distributing these assets.

Carta's `resources/res/values/integers.xml` identifies REST=1, TAKE2=2,
JUDGE=7. Its strings and `ui/b/m.java` corroborate ace counter/pass responses,
stacking twos and suit selection. New Game11 Carta matches use rulesVersion 2:
five cards, ace counter/pass, twos stack, sevens select suit; tens and kings
are ordinary cards. Existing persisted games without that marker retain the
previous ten/king behavior. Existing settlement behavior for a final two is
retained rather than inferred from incomplete decompilation.

## Not complete

Local follow-up restores each game's own table backdrop, opponent/own hand
arrangement and single-tap card play, plus a clickable Carta stock. Ronda's
13 encoded MP3s are recovered unchanged with hashes in `ronda-audio.json`.
Carta play/draw/win/lose audio is copied from its raw resources. Core event
sounds are connected; this is not yet a complete recreation of every original
effect, menu, timing or game mode. In-game chat intentionally follows the
user's newer emerald chat-bar reference and reuses Game11 text/audio transport.
CSS sprite positions use classes, not inline style, to comply with the site's
content security policy. Local browser checks cover both games, sending and
receiving table messages, single-tap moves, and 320/390/1280px viewports.

This is a scoped integration, not a complete replacement by the Android games.
Ronda's counter-capture chain and dealer-final-card bonuses still need exact
state-transition reconstruction and tests before integration. Its existing
simplified rules remain unchanged and are disclosed in the app's rules page.
Accounts, chat, multiplayer authorization and wallet settlement remain Game11's
server-owned implementation. No production deployment is part of this change.
