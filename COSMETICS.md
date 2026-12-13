# Playable Cosmetics

Local preview: http://localhost:3111/

## Inventory And Shop

The gem shop links to card packs and carpets in the existing collection. The
table's palette button opens the same inventory without leaving the match.
Deck and table slots equip independently. Equipment and finish/motion/quality
preferences persist on the account; no match or stake data is modified.

Existing classic, antique and emerald designs plus the heritage and emerald
surfaces are starter-owned. They have not been removed or put behind a paywall.
Optional additions are the royal card-edge finish (25 gems) and amethyst carpet
(30 gems). Both use the existing atomic collectible purchase and gem ledger.
Royal uses the existing Spanish card faces; it is a cosmetic finish, not a new
rule set or a claim of additional illustrated cards.

## Rendering

- Three.js uses two InstancedMesh batches for a deck: edges and textured faces.
  Real game stock uses two draw calls; the shop preview adds one felt surface.
- Cannon-es handles the optional bounded preview drop with fixed 1/60-second
  simulation steps. Gameplay decisions remain server-authoritative.
- Playable card buttons stay in accessible DOM. Their motion uses a sampled
  parabolic path, center-to-center transforms, preserved rotation, and explicit
  cancellation/visibility cleanup across updates.
- Stock canvases survive table rerenders. The renderer loads only on demand,
  stops while idle/offscreen/hidden, caps texture sizes at 768 pixels, and frees
  textures/geometries/contexts on removal. Auto DPR caps at 1 on lower-budget
  hardware, otherwise 1.5; explicit High caps at 2.
- Auto preview motion stops after four frames above 50 ms and keeps a crisp
  static 3D view. A session-wide budget flag avoids repeatedly starting an
  expensive animation. Low uses ordinary images and allocates no preview WebGL.
- Context loss retains the image fallback. Reduced motion and account motion
  preferences disable the drop and card-flight effects.
- `npm run build:graphics` builds coin and pack entries against one shared Three
  chunk. Cannon stays in the lazily loaded preview entry. No new package was
  installed for this work.

## Verification

- 84 backend tests pass, including old-account defaults, free legacy ownership,
  paid ownership enforcement, one-time debit, durable settings/equipment, and
  unchanged match state while switching.
- Playwright exercises real purchases/equipment, nonblank canvas pixels,
  two/three draw-call budgets, live canvas retention, card-flight visibility,
  320/390/768-pixel layouts, reduced motion, low mode, context loss, and four
  preview open/close cycles returning to the baseline canvas count.
- A 4x CPU-throttled desktop test exposed 84 ms p95 during the original physics
  preview. A later run measured 50 ms p95; that is still not a 60-fps guarantee.
  A bounded overload fixture verifies the automatic still-view fallback and
  disabled replay control. Economy mode also pauses the existing coin renderer.
  This is not a physical low-end Android benchmark and does not prove universal
  zero flicker.
- Android debug assembly and Cloudflare deployment dry-run pass. This work has
  not been published as a new APK or Worker release; the existing live release
  and APK download are unchanged.

Evidence/scripts: `output/playwright/cosmetics-*.png`,
`output/playwright/cosmetics-check.js`, and
`output/playwright/cosmetics-performance.js`.
