# Profile and Chat Assets

The user supplied the emerald background, spade coin, and gold/silver emblems in
web/images. The full emblems are retained; a CSS mask exposes the chosen portrait
inside each frame without clipping its crown or lower spade.

`web/images/portraits.png` was generated with the built-in image generation tool
for this project. It is a 1536x1024, three-column/two-row atlas of fictional adults.
Prompt: six equal square Moroccan fantasy cinematic portraits, emerald background,
warm gold rim light; black hood and cap, red hood, white cap, red fez, teal hood,
black hat; no gutters, frames, text or UI. CSS selects each square without changing
the existing validated avatar identifiers.

The reference screenshots guide composition, not player data. Statistics and award
states use server data; no fake levels, inventory totals or win counts are shown.

Release 4.9 verification: 45 server tests, Cloudflare dry run, Android debug build,
mobile gold and silver frame screenshots, 320px and 1280px profile layouts, avatar
selection and chat rendering with an admin message. Screenshots are in
output/playwright/premium-*.png. Physical-device microphone testing was not part of
this visual update.

## 5.9 Platform Artwork

Generated with the built-in image tool and saved in the project:

- `web/images/game-covers-v2.png`: 3-column/2-row atlas of Ronda, Hez Joj,
  draughts, XO, space deduction and runner cover art. CSS uses square source
  regions and crops without stretching. The runner tile uses a real game
  screenshot instead of its concept cell.
- `web/images/championship-hall.png`: panoramic Moroccan championship hall.
- `web/images/runner-preview.png`: screenshot of the actual Three.js runner,
  captured by Playwright, not generated concept gameplay.

Atlas prompt: exactly six self-contained square illustrations in a seamless
3-column by 2-row equal grid, no gutters or shared objects. Crisp polished 3D
materials, Moroccan geometric craftsmanship, cinematic lighting, dark jewel
backgrounds, recognizable game objects, no blur, no lettering or UI. Top row:
Ronda Spanish cards on emerald felt; Hez Joj cups/clubs on ruby felt; draughts
board with black/ivory gold-rim pieces on amethyst. Bottom row: exact 3x3 gold X
and silver O board; original red/cyan/violet astronaut crew in a spaceship;
fantasy runner on three railway lanes in a Moroccan city. Sharp thumbnail
silhouettes. Large 3:2 atlas with square cells.

Championship prompt: wide 3:1 Moroccan gaming hall banner, gold championship
cup with black spade medallion and emerald jewel on a carved pedestal at left,
emerald zellige, delicate gold inlay, brass lanterns and restrained amethyst.
Right half quiet dark emerald relief for separately rendered interface text.
Polished 3D materials, entire trophy visible, crisp lighting, no writing or UI.

MengTo skills applied: design-first-ui-prompting, 3d-retina-resolution,
optimize-web-animations and test-playable-web-games. Source checkout is
`reference/mengto-skills`, commit `398cd41c86ba42fbb30e944ae507f463648f08b7`.
Shared screen styling lives in `web/platform.css`. Coin WebGL sizes follow the
element and native DPR capped at 2; its RAF stops offscreen and while hidden.
New profile uploads use up to 256x256 pixels within the existing JPEG limits.

## Playable Table Materials

Generated with the built-in image tool, not an external API:

- `web/images/table-felt-v2.png`: sharp portrait felt for the real Ronda/Carta
  table, with matching material used on XO and draughts dark squares.
- `web/images/card-back-emerald-v2.png`: a dedicated classic-deck back, replacing
  the stretched avatar frame. Antique faces and backs remain selectable unchanged.

Felt prompt: production game asset, perfectly top-down flat rectangular Moroccan
emerald card-table surface, portrait 2:3. Crisp dark emerald woven felt with
subtle tonal zellige, quiet large playing center, thin engraved gold border,
tiny corner filigree, subtle eight-point central star and dark green leather
edges. Even lighting, realistic tactile materials, full bleed. No perspective,
text, cards, coins, UI, lanterns or people. Restrained gold for gameplay clarity.

Card-back prompt: single flat top-down portrait card-back texture, aspect 5:8,
full bleed. Deep emerald woven leather, precise thin double engraved gold
border, restrained zellige corner filigree, symmetrical eight-point gold-inlaid
medallion with emerald center. Crisp balanced rotational symmetry, realistic
printed material. No text, numbers, suits, people, scene, perspective or outer
shadows. Original generated files remain in the Codex generated-images folder.

Gameplay rules, card identities and betting logic were not changed. CSS materials
are in `web/emerald-play.css`; ship floors and hull use emerald steel and brass
in `web/among.js`, preserving all map coordinates and interaction zones.
QA evidence: `output/playwright/materials60-*.png` and the two corresponding
game-materials/ship-materials Playwright scripts. This is a local graphics pass,
not a newly published APK release.

## Amethyst Collectible Carpet

`web/images/table-amethyst.png`, generated with the built-in image tool and
used by the optional table collectible, is saved alongside all prior designs.

Prompt: production game texture, flat perfectly overhead portrait 2:3 Moroccan
playing carpet. Deep amethyst purple woven velvet center with extremely subtle
geometric relief, black emerald outer textile border, precise metallic gold
embroidered double edging and small zellige corner medallions. Quiet playing
center with subtle eight-point gold medallion. Crisp realistic fabric fibers,
restrained luxury, flat uniform lighting, full-bleed rectangle. No perspective,
text, UI, people, playing cards or chips.

Original: `C:/Users/ayman/.codex/generated_images/01a13a99-7493-7270-8787-87d0f8e7f742/exec-5d055ada-0416-43e8-82b0-a69da489e3be.png`.

## 6.0 Night Materials And Coin Banner

- `web/games/subway-runner/assets/medina-materials-v3.png`: generated four-quadrant
  orthographic plaster, zellige, cobble and carved cedar albedo atlas. Each
  material is cropped to its own texture at runtime, not stretched as a whole
  atlas onto geometry. Runtime resolution: 256/512/up to 1024 per quadrant.
- `assets/vehicle-materials-v1.png`: generated enamel/brass bus livery, tinted
  glass, tire and grille atlas. Enamel is applied to modeled vehicle body panels;
  glass/wheels/lamps remain independent geometry, not a bus-shaped billboard.
- `web/images/coin-medina-banner.png`: generated 3:1 coin product banner using
  the actual supplied emerald/gold 10 coin as reference. Native text is overlaid;
  the image contains no fake sale, reward or payment promise.
- `web/images/practice-badge.png`: user-supplied free-practice badge, unchanged.
- Updated runner and Arena cover PNGs are actual browser gameplay captures.
- The five newly supplied MP3 files are preserved under runner `assets/` as
  night-market, arabian-epic, arabian-dance, sahara and coin-pickup. Source names
  are the supplied kang_saif, nveravetyanmusic, alexguz and pwlpl filenames.
  No independent license verification or original composition claim is made.

Generated sources: `exec-d20b59e2-4800-4e97-9b99-a3e8139df571.png`,
`exec-74014bcc-3a75-4003-babf-edef2958e48b.png`, and
`exec-10a54abf-0eaf-4261-9325-cac8c89d1b59.png` in the task's generated-image
folder. Project copies are the runtime sources of truth.

## Gameplay And Shop Assets

All generated with the built-in image tool and copied into the project:

- `web/games/subway-runner/assets/city-atlas.png`: four equal UV regions for
  station facades, coral door facades, train panels and paving. Runtime atlas
  resolution is capped at 1024, or 512 in economy mode.
- `web/images/ship-deck.png`: cached metal deck material in the playable ship.
- `web/images/shop-collection-banner.png`: collection shop banner, with no
  rendered prices, fake promotions or generated UI controls.
- `web/images/runner-preview.png`: refreshed real gameplay screenshot.

City prompt: square game-environment atlas of four equal orthographic material
regions, no gaps. Polished stylized Moroccan railway runner, crisp hand-painted
PBR-like detail, jade/teal/coral/ivory/brass. Top left: ivory station facade with
blue arched brass-grille window and emerald zellige band. Top right: coral
facade with wooden arched brass-fitted door and mosaic band. Bottom left:
emerald commuter train panel with two dark blue windows and gold/ivory stripes.
Bottom right: gray worn railway paving blocks with subdued teal accents.
Even lighting, no perspective, text, logos, people, cards or UI.

Deck prompt: square seamless overhead spacecraft deck plate, emerald steel and
graphite, restrained brass seams, worn metal grain, screws, shallow bevels and
teal highlights. Fine detail readable at 128 pixels, even ambient illumination,
no perspective, text, people, furniture, interface, logos or symbols.

Shop prompt: panoramic 3:1 photoreal product banner. At left: emerald engraved
card deck, standing gold-rim eight-point zellige card back, folded amethyst
carpet with gold embroidery and purple faceted gold-mounted jewel. Right half:
quiet dark emerald textile for separately rendered title. Crisp tactile velvet,
paper and brushed gold, elegant studio lighting, restrained composition, safe
margins. No words, numbers, prices, logos, buttons or UI.
