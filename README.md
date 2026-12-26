# A Field Guide to Imaginary Birds

*A procedurally generated birdwatching expedition.*

Beyond this page lies a marsh that does not exist, populated by birds that have
never been. Each species is grown from a seed — body plan, plumage, beak,
temperament, field-guide prose, and a song of its own. Listen closely. Sketch
the ones you love into your field journal. Share their seeds, and a friend
will find the very same bird.

![Dawn in the Reedmarsh](docs/marsh.jpg)

## The expedition

- **Five habitats** to wander: the Reedmarsh at dawn, the Pinewood, the High
  Meadow, the Shoreline at dusk, and the Night Garden (fireflies included).
  Each has its own painterly backdrop, light, ambience, and species pool.
- **Four seasons.** Spring blossom, summer pollen, autumn leaves, winter
  snow — the grading, particles, and species pool all turn with the season
  (it starts on whatever season it actually is).
- **Living birds.** They hop, preen, flick their tails, flutter between
  perches, blink, and sing, notes drifting up. A mated pair **duets**,
  answering each other's phrases. One bird is usually **building a nest**,
  ferrying twigs until there are eggs. And now and then a **rare visitor**
  — something vast, or something two inches long — flies in, sings, and
  slips away. Sketch it before it leaves.
- **Every bird sings its own song.** Songs are synthesized live with WebAudio
  from the species seed: glassy chirps, wooden *tok-tok-tok*, trills,
  whistles, bells, descending glissandi. Click a bird to hear it, press
  **Dawn chorus** and let the whole habitat answer, or **Record chorus** to
  render the chorus to a WAV file you can keep. Ambient beds — water, wind,
  surf, frogs, crickets, a distant owl — are synthesized too. No audio
  files anywhere.
- **A field journal.** Sketch species into your journal (kept in
  `localStorage`), replay their songs, export a printable journal card as a
  PNG, print the whole journal as a **field-guide PDF** (one plate per
  species), or copy a seed link.

![A species card](docs/card.jpg)

## Size and shape, dramatically

Species vary in morphology, not just colour. Lengths run from **4.5 cm
mite-warblers** — oversized heads, needle bills, songs like threads of
glass — to **colossal emberwings** over 150 cm long with three-metre
wingspans, banner crests, and tail plumes longer than their bodies,
tolling like distant bells. In between: stilt-legged cranes, casqued
hornbills, heron-like waders, owls, swallows, kingfishers, raptors, and
round little floofs. Proportions are seeded per species — head, tail,
neck, beak, legs, crest, and wing all vary — and rarity correlates with
drama: mythic birds are giants or jewels, commons stay believable. Song
pitch and movement tempo scale with size, and the species card states
length, wingspan, and size class. Expeditions are composed for contrast:
a tiny bird among the reeds, and often a great one occupying a branch.

![Emberwings](docs/emberwings.jpg)
![Mite-warblers](docs/mite-warblers.jpg)

## Seeds

Everything about a species derives deterministically from a six-character
seed code. A link like `index.html#bird=K7X2P9` always finds the Chiming
Finch — same plumage, same song, same opinions. Expeditions are seeded too:
`#expedition=MARSH1&habitat=marsh`.

Species are generated across twelve body plans, eight beak shapes,
twenty-four plumage palettes borrowed from real birds (kingfisher,
goldfinch, magpie, bee-eater, lilac roller…) plus ember-and-gold palettes
for the great plume-birds, patterns from wing-bars to iridescence, and
four rarity tiers — common, uncommon, rare, and the occasional mythic.

![Twenty-four imaginary species](docs/species-sheet.jpg)

## Running it

No build step, no dependencies, no network. Serve the folder (recommended,
for full-fidelity rendering):

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

Opening `index.html` directly from disk also works; if the browser blocks
pixel access to the local artwork, the birds fall back to the procedural
renderer. Best with headphones. Keyboard: `←`/`→` look between birds,
`Enter` sing, `C` chorus, `J` journal, `M` mute, `1`–`5` habitats.
Respects `prefers-reduced-motion`.

![The Night Garden](docs/night-garden.jpg)

## How it's made

Plain HTML/CSS/JS, canvas for the diorama, WebAudio for every sound. The
birds and backdrops began as generated painterly base plates — one per
body plan (perched and in flight) and one per habitat — committed under
`assets/` (~3 MB of WebP). At runtime each species is recoloured from its
seed by a small software shader that blends palette zones (back, belly,
wing, cap, bib, mask, cheek, beak) and patterns over the base painting's
luminance, so every feather barb of the original survives in every
species. Head and tail are separated into layers for tilts, preening,
tail flicks, and blinks; morphology transforms stretch tails, heads,
necks, and crests per species.

| File | What lives there |
| --- | --- |
| `js/core.js` | Seeded RNG, species generation, morphology, names, prose |
| `js/sprite.js` | Base-plate colourizer and layered bird renderer |
| `js/birdart.js` | Procedural bird renderer (fallback) |
| `js/audio.js` | Birdsong + ambience synthesis, chorus WAV rendering |
| `js/scene.js` | Habitats, perches, seasons, duets, visitors, nests, behaviour |
| `js/pdf.js` | Minimal dependency-free PDF writer for the printed guide |
| `js/main.js` | Expedition logic, journal, sharing, card/PDF/WAV export |
| `sheet.html` | Species sheet — every plan at relative scale |

## Version notes

- **v2** — Painterly generated base plates + per-species colourizer;
  twelve body plans including emberwings, mite-warblers, cranes, and
  hornbills; dramatic seeded morphology and real scale contrast; seasons;
  duets; rare visitors; nest-building; dawn-chorus WAV export; printable
  field-guide PDF.
- **v1** — Procedural birds and habitats, seeded species and song, field
  journal, seed sharing.

## License

MIT. The birds, being imaginary, belong to everyone.
