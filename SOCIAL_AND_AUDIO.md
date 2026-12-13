# Version 4.2: chat and profile tools

## Included

- Supplied WAVs, served locally and bundled in Android. No third-party audio download at runtime.
- Card selection/click, capture/good hit/Hez 2 penalty, table sweep/XO win, crowd victory and every fifth consecutive win fanfare. Wins persist on the server; loss or draw resets the streak.
- Sound toggle and volume, browser gesture unlocking, reduced-motion support, card entry/selection, capture preview, piece landing, highlighted XO winning line and result animation.
- Tap a playable card to select it, then confirm; sevens still open the suit chooser. Dama retains source/destination selection.
- Authenticated global and private table chats. Last 50 messages per scope, 300-character limit, 1.2-second send throttle, escaped output and player blocking/unblocking. Unread counts persist on the device; table previews and quick replies stay on the game screen, including read messages, and typing presence expires after five seconds. Notifications run while the app is open; OS push notifications are not configured.
- Custom display name, short bio, six avatar icons and six colors, plus user-selected profile photos. Photos are center-cropped and re-encoded to 128px JPEG client-side (strips original metadata), with a 24KB server limit. Camera permission is not requested: photos use the system image picker.
- Opt-in live audio-only WebRTC for 2-4 table members. Mute, disconnect, browser playback recovery and connection status. Peer connections may reveal network addresses to other participants.
- Voice notes require a separate microphone action. Recordings request mono 48kHz input with echo cancellation/noise suppression and a 64kbps encoder target. Recordings are capped at 20 seconds and 240KB, can be reviewed before sending, and expire after 24 hours (up to 200 attachments). They are kept in a separate SQLite table; text chat polling never downloads their audio.
- Microphone stops on navigation away from the table, logout, page hide/background, abandonment and repeated signalling errors. Android requests RECORD_AUDIO only after tapping the microphone. Session-scoped signalling prevents outsiders and stale tabs from joining the current call. Recording permission is used only during an explicit recording session; closing chat stops the microphone.

## TURN limitation

No TURN account/credentials were supplied. The default uses Cloudflare's public STUN endpoint and direct peer-to-peer audio. This passed a synthetic two-browser audio-flow test on one machine; it does **not** establish reliability between arbitrary mobile carriers or restrictive NAT/firewalls. Some pairs need TURN. The UI reports connection failure instead of claiming a connected call.

Configure an array of WebRTC RTCIceServer objects in the secret `ICE_SERVERS_JSON`:

```powershell
npx wrangler secret put ICE_SERVERS_JSON
```

Enter provider-supplied ICE JSON at Wrangler's private prompt, never in source or chat. Node local deployments use the same environment variable. Prefer short-lived credentials from a managed TURN provider; this initial adapter accepts a configured array, so expiring credentials must be refreshed by the operator. Credentials are returned only to authenticated table participants. Do not configure a billable relay without reviewing the provider's pricing and limits.

Reference: https://developers.cloudflare.com/realtime/turn/ and https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Signaling_and_video_calling

## Supplied audio mapping

| Original file | Packaged file | Trigger |
| --- | --- | --- |
| carta click.wav | audio/card.wav | Card selection / ordinary move |
| the last one eat the table or when the x o line win.wav | audio/sweep.wav | Ronda sweep/final collection, XO victory |
| remontada or good hit or make enemy take double cards in hez 2.wav | audio/hit.wav | Capture, Dama capture, played Hez 2 penalty |
| mixkit-cheering-crowd-loud-whistle-610 (1).wav | audio/win.wav | Other game victories |
| 5 wins in arow mixkit-medieval-show-fanfare-announcement-226.wav | audio/streak.wav | Fifth consecutive win and multiples of five |

Files were supplied by the user. Retain their original licensing obligations when distributing; no broader redistribution license is inferred from the filenames. Playback is capped/faded for short game feedback.

## Repository review

- SanELmoumni/AI_-Case-Based-Reasoning-Ttijari-Game.: Java hand-similarity/CBR demo, not a complete playable Ttijari engine; no explicit license found. Reference only, no source/assets copied and no new Ttijari mode claimed.
- Ahmed-Omar-Ahmed/Card-Game: card reveal/shuffle interaction reference; no explicit license found. Inspired selection and entrance feedback; no source/assets copied.
- y0uCeF/Ronda: GPLv2 C/SDL implementation. Reviewed select-then-play interaction and capture sequencing, but did not copy GPL implementation or art into this app. Existing independent Ronda rules remain unchanged.

Original card assets and the prior MIT game adapters remain. The reference clones are not packaged or deployed.

## Storage and scale

Messages, compact avatars and short-lived signalling metadata use the existing durable state. Signal lists are capped at 240 and expire after 45 seconds on access; voice presence expires after 35 seconds without polling. Live-call audio is never stored. Sent voice notes expire from reads after 24 hours and are pruned on the next upload; text remains until displaced by the 50-message cap. Old rooms/users still require a retention policy before large public deployment. Global chat is visible to all authenticated users. This remains a small-group application, not a moderated public social platform.

## Verification

`npm test` covers game accounting, chat authorization/throttling/bounds/blocks, profile validation, voice targeting/session expiry and win-streak sound mapping. `output/social-browser-qa.js` runs through Playwright CLI using `output/social-browser.config.json` with **fake microphone devices**, verifies inbound RTP bytes, mute and stopped tracks, escaped chat, photo synchronization and mobile/desktop overflow. Real Android hardware microphone behaviour and separate-carrier TURN connectivity require device testing.
