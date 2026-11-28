# Art bible

References: `docs/design/reference/stage{1..4}-*.png` (owner art — authoritative).

## Rendering language
- **"Vinyl toy" companion** — custom `ToonGloss` shader (`src/game/pet/materials.ts`): vertical color gradient, soft
  two-tone wrap light, screen-space **oval gloss** (the white oval in every reference), fresnel rim, crisp specular,
  jelly bottom band (Sprout), star field (Starbloom), iridescent prism sheen (Prism), speckles + golden hatch cracks (seed).
- **Sticker ink** — inverted-hull outlines with smooth welded normals; Starbloom uses the reference's double ink (dark
  green inner + gold outer).
- **World** — soft PBR (`MeshStandardMaterial`) with vertex-color variation, flat-shaded rock strata, instanced
  wind-swayed grass/flowers, cloud shader, gradient sky dome with sun/moon/stars.
- **Post** — mipmap bloom (threshold 0.9: only emissive/sparkles), subtle vignette, small saturation lift, Neutral tone
  mapping (keeps pastel reference colors true).

## Palettes
| Stage | Body | Ink | Accent |
|---|---|---|---|
| Seed | #f3fbdf → #d3ecb0, speckles #9ccf72 | #2f5e2a | gold crack light |
| Sprout | #e9f8c2 → #c9e993, band #a5d36a | #2f5e2a | leaves #b6e27c/#93cb5c, vein #4a8a33, blush #f59a9a |
| Blossom | #ffe45e → #ffcb2a | #c98a0c | flowers pink #f48aa0, purple #a983e0, blue #7fd6f2, cream #fff6dc |
| Starbloom | #2a3c96 → #2d8bc2 + stars | #14402f + #d9a426 | crystals #b347d6 / #2c5ad6 / #1fb2d6, leaves #6cc05a |
| Prism | #ffda5e → #f4ac2a + rainbow sheen | #7a4a1a | crystals amber / pink-lavender / periwinkle, halo #fbffe8 @ 42% |

UI palette: cream #fff8ec surfaces, forest #244b3a ink accents, leaf #7bc043, sun #ffd23f, dew #4fb3e8 (tokens in
`src/index.css`). Fonts: Fredoka (display) + Nunito (body), bundled locally.

## Shapes
- Sprout: sphere (R 0.5), two pillow leaves in a V.
- Blossom/Starbloom/Prism: lathe "gumdrop" (wide dome head, soft waist, flared base), capsule arms, egg feet.
- Leaves: welded front/back "pillow" surfaces with thickness, cup, curl; two-tone + vein via `aLeaf` UVs.
- Crystals: 6-sided lathe with pointed tips, flat-shaded in shader, emissive core for bloom.

## Faces
Eyes: glossy ellipsoids + two highlights (Starbloom: light sclera + navy iris). Expressions: open, wide, half, happy ∩,
closed ∪, blink. Mouths: smile, small, open (with tongue kept inside), grin, "o". Blush strength varies with emotion.

## Naming
`pet__{stage}__{emotion}__{pose}__v{n}`, `fx__{type}__{variant}__v{n}`, `env__{scene}__layer-{depth}`,
`ui__icon__{name}`. Current assets are procedural (code) and SVG; generated assets (Tripo/Gemini) are not used because
credentials were not available (probe: TRIPO/GEMINI/ELEVENLABS = MISSING). Importing approved art later only requires a
loader wrapper exposing the same `PetRig` interface.

## 2D portraits
`src/features/home/StagePortrait.tsx` — sticker-style SVG of every stage for badges, gallery, avatars, and no-WebGL
fallback. Toddler art kit lives in `src/game/toddler/art/`.
