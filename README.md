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
  Each has its own light, ambience, and species pool.
- **Living birds.** They hop, preen, flick their tails, flutter between
  perches, blink, and sing — with beaks open and notes drifting up. Distant
  flocks cross the sky. Mist drifts over the water.
- **Every bird sings its own song.** Songs are synthesized live with WebAudio
  from the species seed: glassy chirps, wooden *tok-tok-tok*, trills,
  whistles, bells, descending glissandi. Click a bird to hear it, or press
  **Dawn chorus** and let the whole habitat answer. Ambient beds — water,
  wind, surf, frogs, crickets, a distant owl — are synthesized too. No audio
  files anywhere.
- **A field journal.** Sketch species into your journal (kept in
  `localStorage`), replay their songs, export a printable journal card as a
  PNG, or copy a seed link.

![A species card](docs/card.jpg)

## Seeds

Everything about a species derives deterministically from a six-character
seed code. A link like `index.html#bird=K7X2P9` always finds the Chiming
Finch — same plumage, same song, same opinions. Expeditions are seeded too:
`#expedition=MARSH1&habitat=marsh`.

Species are generated across eight body plans (songbird, floof, wader, raptor,
long-tail, swallow, owl, kingfisher), eight beak shapes, twenty-four plumage
palettes borrowed from real birds (kingfisher, goldfinch, magpie, bee-eater,
lilac roller…), patterns from wing-bars to iridescence, and four rarity tiers
— common, uncommon, rare, and the occasional mythic.

![Twenty-four imaginary species](docs/species-sheet.jpg)

## Running it

No build step, no dependencies, no network. Either open `index.html` in a
browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

Best with headphones. Keyboard: `←`/`→` look between birds, `Enter` sing,
`C` chorus, `J` journal, `M` mute, `1`–`5` habitats. Respects
`prefers-reduced-motion`.

![The Night Garden](docs/night-garden.jpg)

## How it's made

Plain HTML/CSS/JS, canvas for the diorama and the birds, WebAudio for every
sound. A few files, no framework:

| File | What lives there |
| --- | --- |
| `js/core.js` | Seeded RNG, species generation, names, field-guide prose |
| `js/birdart.js` | Procedural bird portraiture (body plans, plumage, poses) |
| `js/audio.js` | Birdsong + ambience synthesis |
| `js/scene.js` | Habitats, perches, particles, bird behaviour |
| `js/main.js` | Expedition logic, journal, sharing, card export |

## License

MIT. The birds, being imaginary, belong to everyone.
