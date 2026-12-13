# Supplied palace backgrounds — 2026-11-15

Priority from user: apply complete supplied images and accurate interaction layers, test and publish, then resume Hyper3D generation. Chess and Parcheesi are authorized as local same-device practice; existing online games remain.

## Requirements

1. PASS — Preserve six original PNGs byte-for-byte in `web/images/palace`; SHA-256 provenance in `output/palace-boards-20261115/assets.json`. No cropping, resampling, replacement or destructive edits.
2. NOT TESTED — Shared image-space coordinate layer: full image width and natural aspect ratio, measured cell boundaries, independent hitboxes/pieces, resizing and scrolling handled by the same transform.
3. NOT TESTED — Real Chess local practice with legal moves, check/mate/draw, promotion, castling/en passant, restart and local save. Board artwork must be a true 8×8.
4. NOT TESTED — Four-color Parcheesi local practice; calibrated paths and bases, legal die movement, capture/safe cells, exact finish, turn changes and win condition.
5. NOT TESTED — 4×4 XO with independent dimensional X/O pieces, while retaining existing 3×3 online mode and saved matches.
6. NOT TESTED — Dama supplied 8×8 board, both seats aligned, legal source/target selection and existing rules unchanged.
7. NOT TESTED — Red velvet card background complete and undistorted; current cards, chat and multiplayer preserved.
8. NOT TESTED — Gem shop uses supplied chest and original purple gems; actual exchange/confirmation/transaction logic retained.
9. NOT TESTED — Mathematical regression tests across viewport sizes and orientation, functional game tests, actual browser portrait/landscape screenshots and input checks.
10. NOT TESTED — Build/resource manifest/native release consistency, authenticated target check, Cloudflare publish and public hash/runtime checks.
11. NOT TESTED — After publication resume remaining Hyper3D kit. Existing three jobs completed and archived; no automatic duplicate submissions.

## Discovery and defects

- This checkout has no root Git repository. Before-files are under `output/palace-boards-20261115/before`.
- Existing games: Dama/3×3 XO server logic in `server/boards.js`, presentation in `web/app.js`. No actual Chess/Parcheesi source existed.
- Pixel scan of `Échiquier marocain…` at x254 found row boundaries around 735,788,838,891,948,1008,1072,1139,1211,1285: nine painted rows. This cannot be truthfully overlaid as eight rows. User choice pending: valid supplied 8×8 shared by Chess/Dama, or separately correct malformed artwork.
- Correct 8×8 image: 941×1672; horizontal boundaries y≈688,758,831,905,979,1053,1127,1202,1278. Store measured image-space geometry; CSS percentages must derive from it.
- Chess dependency chosen: pinned chess.js 1.4.0 (BSD-2-Clause), authoritative legal move engine. No custom partial chess rules.
- Existing all-in-one GLB generations are not part of this release until accepted in the game; original files remain archived.
