# Villa Photograph Inventory

All 38 original photographs in `/Images` were reviewed. Originals are never modified; web copies (max 2400 px, EXIF/GPS metadata removed) are generated into `/public/images/villa` by `npm run images`. Alt text and categories live in `src/data/photo-manifest.json`.

## Observations

- **Two shoots:** an evening interior set (Aug 2026, warm artificial light) and a daylight set (Nov 2026: exteriors, pool and a professionally lit interior series). Daylight images lead the site; evening images add atmosphere in the gallery.
- **Watermarks:** most photos carry the logo (top-left) and “Jay Ville Grove · Gampaha” (bottom-right). They were left intact. Hero crops are positioned to keep watermarks out of key areas where possible. Unwatermarked originals would give cleaner full-bleed crops.
- **Near-duplicates:** `bedroom-crimson-throw` / `bedroom-crimson-throw-angle`; `living-day-wide` / `living-day-media-wall` / `living-day-lounge`; `bedroom-agate-portrait` / `bedroom-agate-headboard`. All are kept in the gallery but not repeated in editorial sections.
- **Hero choice:** `pool-lawn-palms` (pool, lawn, coconut palms, strongest nature + luxury story, least architectural distortion risk for AI motion). `veranda-pool-view` was the second film source.
- **Weaker for large use:** evening portrait kitchen shots have a pink cast and are used only in the gallery.
- **Rooms:** the owner has confirmed **4 bedrooms and 4 bathrooms**. The photos show at least five bathroom designs (tropical, white marble, grey glass-shower, stone & wood, pebble-mirror vanity), so one may be a powder room.
- **Not yet photographed:** the BBQ, hopper station and koththu station. They appear only as text on the site until real photos are supplied.

## Inventory

| # | Original | Resolution | Orientation | Category | Light | Hero | Mobile | Featured on | Notes | Web slug |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `Images/20260826_203108.jpg (1) copy.jpg` | 3923×2802 | landscape | living | evening |  |  |  |  | `living-evening-doorway` |
| 2 | `Images/20260826_203253.jpg (1) copy.jpg` | 4000×2858 | landscape | living | evening |  |  |  |  | `living-evening-media-wall` |
| 3 | `Images/20260826_203524.jpg copy.jpg` | 3534×2524 | landscape | living | evening |  |  | editorial |  | `living-evening-lounge` |
| 4 | `Images/20260826_204326.jpg copy.jpg` | 4000×2858 | landscape | kitchen | evening |  |  |  |  | `kitchen-evening-open-plan` |
| 5 | `Images/20260826_204608.jpg copy.jpg` | 4000×2858 | landscape | bedroom | evening |  |  |  |  | `bedroom-evening-garden-door` |
| 6 | `Images/20260826_204812.jpg copy.jpg` | 3874×2767 | landscape | bedroom | evening |  |  |  |  | `bedroom-evening-botanical-runner` |
| 7 | `Images/20260826_204834.jpg copy.jpg` | 3776×2697 | landscape | bedroom | evening |  |  | villa |  | `bedroom-agate-wide` |
| 8 | `Images/20260826_205157.jpg copy 2.jpg` | 4000×2858 | landscape | bedroom | evening |  |  | villa |  | `bedroom-crimson-throw` |
| 9 | `Images/20260826_205201.jpg copy.jpg` | 3943×2816 | landscape | bedroom | evening |  |  |  | Near-duplicate of bedroom-crimson-throw | `bedroom-crimson-throw-angle` |
| 10 | `Images/20260826_205512.jpg copy.jpg` | 3868×2763 | landscape | dining | evening |  |  |  |  | `dining-evening-artwork` |
| 11 | `Images/20260826_205602.jpg (1) copy.jpg` | 2858×4000 | portrait | bathroom | evening |  | ✓ | mobile |  | `bathroom-tropical-vanity` |
| 12 | `Images/20260826_205704.jpg copy.jpg` | 2790×3906 | portrait | living | evening |  | ✓ | mobile |  | `living-evening-chandelier` |
| 13 | `Images/20260826_205754.jpg copy.jpg` | 2831×3963 | portrait | dining | evening |  | ✓ | villa, mobile |  | `dining-evening-portrait` |
| 14 | `Images/20260826_205808.jpg copy.jpg` | 2824×3953 | portrait | kitchen | evening |  | ✓ | villa, mobile |  | `kitchen-island-pendants` |
| 15 | `Images/20260826_205845.jpg copy.jpg` | 2800×3920 | portrait | kitchen | evening |  | ✓ | mobile |  | `kitchen-lounge-chandelier` |
| 16 | `Images/20260826_205942.jpg copy.jpg` | 2789×3905 | portrait | details | evening |  | ✓ | editorial, mobile |  | `detail-orchid-hallway` |
| 17 | `Images/20260826_210047.jpg copy.jpg` | 2826×3957 | portrait | bedroom | evening |  | ✓ | mobile |  | `bedroom-agate-portrait` |
| 18 | `Images/20260826_210100.jpg copy.jpg` | 2858×4000 | portrait | bedroom | evening |  | ✓ | mobile |  | `bedroom-agate-headboard` |
| 19 | `Images/20260826_210311.jpg copy.jpg` | 2809×3933 | portrait | bathroom | evening |  | ✓ | mobile |  | `bathroom-pebble-mirror` |
| 20 | `Images/20260826_210352.jpg copy.jpg` | 2759×3863 | portrait | kitchen | evening |  | ✓ | mobile |  | `kitchen-breakfast-bar` |
| 21 | `Images/20260827_081522.jpg copy.jpg` | 4000×2857 | landscape | exterior | day | ✓ |  | villa, hero |  | `exterior-villa-courtyard` |
| 22 | `Images/20261101_113534.jpg copy.jpg` | 5530×3950 | landscape | exterior | day | ✓ |  | home, villa, hero |  | `exterior-villa-pool-terrace` |
| 23 | `Images/20261101_113612.jpg copy.jpg` | 4891×3494 | landscape | garden | day |  |  | villa |  | `garden-driveway` |
| 24 | `Images/20261101_113901.jpg copy.jpg` | 4986×3561 | landscape | garden | day |  |  | villa, editorial |  | `garden-entrance-gate` |
| 25 | `Images/20261101_114214.jpg copy.jpg` | 4000×2857 | landscape | pool | day |  |  | villa |  | `pool-garden-edge` |
| 26 | `Images/20261101_114643.jpg copy.jpg` | 5712×4080 | landscape | pool | day | ✓ |  | home, villa, hero, og |  | `pool-lawn-palms` |
| 27 | `Images/20261101_115058.jpg copy.jpg` | 3000×2143 | landscape | pool | day |  |  | home, editorial |  | `veranda-pool-view` |
| 28 | `Images/20261108_105003.jpg.png` | 3000×2143 | landscape | bedroom | day |  |  | home, villa |  | `bedroom-velvet-blue` |
| 29 | `Images/20261108_110458.jpg.png` | 3000×2143 | landscape | living | day |  |  | home, villa |  | `living-day-wide` |
| 30 | `Images/20261108_110511.jpg.png` | 3000×2143 | landscape | living | day |  |  |  |  | `living-day-media-wall` |
| 31 | `Images/20261108_110538.jpg.png` | 3000×2143 | landscape | living | day |  |  | villa |  | `living-day-lounge` |
| 32 | `Images/20261108_110731.jpg.png` | 3000×2143 | landscape | bathroom | day |  |  | villa |  | `bathroom-glass-shower` |
| 33 | `Images/20261108_110924.jpg.png` | 3000×2143 | landscape | living | day |  |  | villa |  | `living-day-kitchen-view` |
| 34 | `Images/20261108_110947.jpg.png` | 3000×2250 | landscape | bathroom | day |  |  | villa |  | `bathroom-tropical-wide` |
| 35 | `Images/20261108_111004.jpg.png` | 3000×2143 | landscape | bathroom | day |  |  |  |  | `bathroom-tropical-shower` |
| 36 | `Images/20261108_111236.jpg.png` | 3000×2143 | landscape | bathroom | day |  |  | villa |  | `bathroom-marble` |
| 37 | `Images/20261108_111247.jpg.png` | 3000×2143 | landscape | bathroom | day |  |  |  |  | `bathroom-marble-vanity` |
| 38 | `Images/20261108_111406.jpg.png` | 2500×1786 | landscape | bathroom | day |  |  | villa |  | `bathroom-stone-wood` |

## Illustrative experience imagery (AI-generated with Higgsfield)

Generated with `gpt_image_2_6` and upscaled to 2K with ByteDance Upscale. Raw files are in `assets/higgsfield` and `assets/experiences`; web copies are in `public/images/experiences`. Every one is labelled **Illustrative** on the site, has alt text beginning “Illustrative image:”, and is disclosed in the footer and at the foot of the Experiences page.

| File | Subject |
|---|---|
| paddy-dawn | Misty paddy fields at sunrise (Experiences hero) |
| ayurveda-oils | Brass oil bowls, herbal poultices (pinda sweda), betel leaves |
| ayurveda-herbal | Mortar & pestle, cinnamon, turmeric, herbal decoction |
| yoga-garden | Guest meditating on a lawn among coconut palms |
| paddy-walk | Guests with a local guide on a paddy bund |
| cooking-pol-roti | Pol roti on a clay pan over wood fire, coconut sambol |
| cooking-rice-curry | Red rice and curries in clay pots on banana leaf |
| coconut-harvest | Harvested coconuts and king coconuts in a grove |

## Hero film (Higgsfield, Kling 3.0 Pro image-to-video)

| File | Source photo | Notes |
|---|---|---|
| `public/video/hero-pool-lawn-{1080,720}.mp4` | pool-lawn-palms (watermark cropped out) | Slow dolly forward; architecture checked frame-by-frame against the original. 10 s seamless ping-pong loop, silent, H.264, ~5.1 MB / ~2.5 MB |
| `public/video/hero-veranda-{1080,720}.mp4` | veranda-pool-view | Gentle lateral slide; used on The Villa page |
