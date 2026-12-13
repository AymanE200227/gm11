# Community release 5.0

## Navigation update 5.1

Five bottom destinations: Lobby, Tables, Private, My Account, Global.
Private contains Chats and Player Search; Global contains Public Chat and Rankings.
Search exposes only public profiles, respects blocks/bans, and returns up to 20
matches after a query of at least two characters. Rankings use stored points,
then wins, with a deterministic tie-break; unplayed accounts are excluded.
Private and global unread badges are separate. Phone checks cover 320px/390px,
navigation between groups, profile search, rankings and returning to My Account.
52 server tests pass.

## Navigation and customization

The home screen has shortcuts to What's New, Collectibles and Wallet. The chat
entry opens a private inbox with a separate Public tab. Table chat remains in the
game. Profiles retain support, moderation, match history, rules, photo upload and
the previous gold/silver achievement requirements. Settings adds reduced effects.

Verified administrators can equip all collection cosmetics regardless of level.
In Collectibles, the admin-only self-frame selector offers automatic, gold, silver
and no frame. It only affects the authenticated administrator's appearance, is
audited, and cannot change statistics, coins, passwords or authorization.

## Real progression

XP is computed from persisted results: 30 per win and 10 per loss; draws grant no
XP. Each 100 XP increases level. Existing results count. Five deterministic
collectibles unlock at levels 1-5, with common through legendary rarity labels.
These are not randomized drops. Equipment is validated on the server. Existing
basic avatars remain available; selecting one clears the equipped bonus portrait.

## Chat privacy

DMs require authenticated membership on every message, typing, read and audio
request. They use existing mute, block, report and voice-note systems. Reports
permit existing admin moderation of the reported conversation; this is not
end-to-end encryption. Each user can participate in at most 100 direct threads.
The latest 50 messages are retained per thread, as with existing chat; audio uses
the existing 24-hour retention. Unread receipts are server-persisted and bounded
to messages the client fetched while visible.

## Wallet and payments

The existing atomic store commit now records balance deltas, preserving payout
rules. Existing balances receive an opening entry on their first subsequent
change; old transactions are not invented. Wallet shows the latest 200 entries.
Purchases and withdrawals remain unavailable because no approved provider has
been configured. Both endpoints reject requests; no payment or bank data is
collected, and virtual game coins do not imply redeemable money.

## Assets and verification

The two user-supplied GIFs are copied unchanged to web/images/fire-avatar.gif and
fire-message.gif. CSS masks preserve readable message interiors and circular
avatar presentation. Reduced effects replaces borders with static outlines.
The 18.6 MB message GIF loads online in Android rather than inflating the bundled
APK beyond the existing host's artifact limit. Its URL is the existing production
Worker. The avatar GIF is bundled. Locked items show static lock icons.

50 server tests cover existing behavior plus DM isolation, audio access, mutes,
blocks, collection validation, admin self customization and atomic wallet history.
Playwright checks exercise private sending, inbox navigation, wallet, feed,
collection, admin frames, effects settings and 320/390/1280px layouts against an
isolated local fixture. No real customer statistics were modified for previews.
Physical-device microphone quality has not been re-tested in this release.
