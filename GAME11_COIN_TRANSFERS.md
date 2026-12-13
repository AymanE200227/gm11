# Game11 shop, admin credit, and chat reactions

## Scope and acceptance

1. Chat. One emoji reaction per player per message. Selecting another emoji replaces it. Selecting the active emoji removes it. The shared route respects conversation membership, blocked accounts, deleted messages, and chat restrictions.
2. Administrator self-credit. The authenticated Game11 administrator can add to their own balance through **الإدارة → الأداء والرصيد**. Each currency has a cumulative self-credit allowance of 10,000 per administrator. Each grant needs a reason and produces an audit entry. Successful requests keep their retry IDs.
3. Shop. **المتجر → نشري كوينز** and **المحفظة → نشري كوينز** offer 100, 300, 500 and 1,000 coins at the same number of dirhams. The server determines both amounts. The order captures the signed-in game account and the payer’s full name.
4. Review. The buyer creates an order, receives its locked recipient details, and uploads the receipt. An administrator checks the received funds in the provider account, then approves with the actual transaction reference or holds/rejects with a reason. The buyer can attach a replacement receipt or submit a written appeal with their previous receipt. Only approval credits the wallet. Order revisions prevent approval of an outdated submission. An administrator’s own order needs a different administrator.

## Enable verified recipients

Buyer checkout starts disabled. In the local server environment or the Worker’s existing secret/variable configuration, set `COIN_TRANSFER_RECIPIENTS` to a JSON object with provider keys `cih`, `cashplus`, and `orange` as applicable. Each entry contains `name` (beneficiary name), `kind` (`rib` or `wallet`), and `account` (the 24-digit Moroccan RIB or the Moroccan mobile-wallet number). CIH accepts a RIB. Confirm each destination is the operator’s intended receiving account in the provider’s own channel. Set `COIN_TRANSFERS_ENABLED=true` once the receiving accounts and operating process are ready. Deactivate a provider by removing its entry. Existing orders retain their original quote and can be reviewed while new orders are disabled.

The receipt is corroborating evidence. Before approving, reconcile the amount, destination and transaction reference with the actual received transfer. Provider confirmations are manual. Handle refunds, disputed transactions and data-access or deletion requests through the operator’s existing support process. Limit access to the admin queue to authorized staff. Confirm the applicable provider terms and privacy/retention obligations before taking real payments.

The browser converts screenshots to bounded JPEGs while preserving aspect ratio. Receipts are stored separately in SQLite and require the order owner’s or an admin’s authenticated API request. Images stop being available after 180 days and expired stored blobs are pruned on later uploads. Order details remain in the transaction history. This release limits the checkout to 300 stored requests. Plan an archive with replay protection before increasing the limit.

## Logos and verification

- CIH Bank logo comes from the [CIH Bank website](https://www.cihbank.ma/).
- Cash Plus logo comes from the [Cash Plus website](https://www.cashplus.ma/services/compte-cash-plus), rasterized for the provider card.
- Orange Money uses the icon published by Orange Maroc on its [official app listing](https://play.google.com/store/apps/details?id=com.orange.orangemoney).

Run `npm test` for the shared server regression suite. New coverage is in `server/coin-payments.test.js`. The isolated browser fixture at `output/playwright/commerce-flow.js` uses fictional accounts and references. This code change did not configure a real recipient or publish a release.
