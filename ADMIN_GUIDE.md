# Game11 Admin Guide

## Customize Your Own Account (5.0)

Open **حسابي → المقتنيات والمستوى**, or **الدار → المقتنيات**.
Verified admins can equip any cosmetic without XP requirements. The top section
**إطار حساب الإدارة** switches your own frame between automatic, gold, silver or
none. This is audited and does not alter wins, level, coins or account privileges.
Use the existing profile editor for your name, bio, portrait or uploaded photo.
Selecting a basic avatar clears the equipped bonus portrait; frame effects remain
independent. Settings offers **نقص الحركة والمؤثرات** for static effects.

Private chats have their own inbox under **الدردشة → الخاصة**; public chat is
under **العامة**. Private messages remain visible only to participants unless a
participant reports the conversation for admin review. They are not end-to-end
encrypted. Existing report review, message deletion and audio review also work
for reported private conversations.

## Access

The old “account reserved by administration” message was caused by the username being reserved before a password existed. Use the private one-time setup link supplied with this release, choose a password of at least 12 characters, then return to the app and choose **عندك حساب؟ دخل من هنا**. After signing in as **MasterOgway999**, open **حسابي → الإدارة**. The same entry is in Settings. Use a strong unique password; never share your account. Two-factor authentication is not implemented.

Admin rights are checked on the server against the immutable login username in `wrangler.jsonc` (`ADMIN_USERS`), not the editable profile name. Other players cannot grant themselves access. The configured username is reserved against new registration: this must be your existing account. No password has been created or changed for you.

## Accounts: الحسابات

Search by login or display name and open the account control. Choose:

- **نكتم الدردشة**: mute text, voice messages and live voice without blocking play.
- **نحظر الحساب**: revoke sessions and block login. Active games are forfeited; waiting tables release the seat.
- **نحيد الكتم** / **نحيد الحظر**: remove the corresponding restriction.

Choose one hour, one day, one week or indefinite; enter a reason, review, and confirm. Admin accounts are protected. Unbanned players must log in again.

## Reports: البلاغات

Players use the flag beside another player's chat message. Reports are private from the reported player. Review the saved text, reason and context. Open the account if a restriction is justified, then record a review note and mark the report reviewed, resolved or dismissed. Changing report status alone does not ban anyone.

The chat tab permits deleting messages with a recorded reason. A private table's chat is accessible to admins only when a report references that table. Removed messages become tombstones and their voice recordings cannot be fetched through the app. Deletion cannot recall content already downloaded by a recipient. Text evidence remains in the report; audio content itself is not archived as report evidence.

## Private Support: الدعم

Players open **الدعم الخاص** from their profile or Settings, create a ticket and reply privately. In the admin Support tab, read the conversation, reply, and choose open, answered or closed. Refresh to retrieve new replies. No public phone number or email is displayed; tickets are access-controlled, not end-to-end encrypted.

Banned accounts cannot sign in to submit support tickets. There is no external appeal channel configured.

## Audio and Test Lab: الصوت والمختبر

In **الدردشة**, a non-deleted global voice message has a private **Play audio** control. A table voice message can be played only when that table has a report, so routine private conversations stay private. Deleted or expired recordings return no media. Playback is available to admins for review and is not copied into reports.

Open **المختبر** to create a bot-filled internal session. Choose **1v1** for any game, **2v2** for Carta or Among, or **many** for an eight-seat Among session. The lab does not charge coins, write player wins or losses, or create real user accounts. Select any seat to act as that player; in Among, use **طام** or **مخرب** to switch the selected bot's role. Use the game controls to test cards, board moves, and role movement. Reset or delete a session when finished. This is a controlled admin testing surface, separate from live tables.

## Audit: السجل

Review who performed an action, its target, reason and time. The latest 500 actions are retained. Reports and support each have a 1,000-record capacity; new submissions are rejected at capacity rather than silently deleting old records. Players may have five open tickets and submit five reports per hour.

## Release 4.8

The app and Android package include moderation, private support, chat reporting, the supplied glossy spade coin, automatic achievement badges, admin badge gifting/removal, premium chat styling, coin adjustments, expiring password reset links, photo removal, preset avatar awards, read-only game spectating, game suspension, admin audio review, bot-filled multi-seat game testing, tap sounds, screen transitions and coin transaction animations. Among-style gameplay and soft lobby music remain available. Use the app's update control to check for the new Android package.
# Release 5.2: Test Lab and Chat

Test seats are controlled manually, not AI opponents. Seat changes and moves now persist across refreshes. In draughts, select a piece and then a highlighted destination. Card tests show the table, legal cards, draw action and the suit selector for sevens. Four-player Carta uses the existing free-for-all rules, not a new 2v2 team mode.

Among test sessions expose the map, roles, tasks, reports, votes, sabotage, repair and vent actions. Normal distance and cooldown checks still apply. The +15 seconds control advances only the isolated test clock. No test action changes real coins or rankings.

Global opens the conversation directly; rankings are available from its trophy button. The bell lists unread messages. Private messages show sent/read indicators and expiring online status. Owners can delete their messages for everyone; deleted audio is no longer retrievable through chat.

The collection contains level 2 jade, level 3 sapphire, level 6 ruby and level 10 VIP frames. Admins can equip them without changing their statistics. Equipping a cosmetic frame replaces the displayed achievement frame; removing it reveals the gold/silver achievement frame again. Coins remain virtual.

