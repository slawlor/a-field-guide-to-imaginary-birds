/* A Field Guide to Imaginary Birds — core: seeded RNG, species generation, names & prose.
   Everything about a species derives deterministically from its seed code, so a
   shared link always finds the exact same bird. */
(function () {
  'use strict';
  const IB = (window.IB = window.IB || {});

  /* ---------- deterministic RNG ---------- */
  function hashString(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  class RNG {
    constructor(seedStr) {
      const h = hashString(String(seedStr));
      this.next = mulberry32(h % 4294967296);
      this.next2 = mulberry32(Math.floor(h / 4294967296) ^ 0x9e3779b9);
    }
    f() { return this.next(); }
    range(a, b) { return a + this.next() * (b - a); }
    int(a, b) { return Math.floor(this.range(a, b + 1)); }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    weighted(pairs) { // [[value, weight], ...]
      let total = 0; for (const p of pairs) total += p[1];
      let r = this.next() * total;
      for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; }
      return pairs[pairs.length - 1][0];
    }
    chance(p) { return this.next() < p; }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
  }
  IB.RNG = RNG;
  IB.hashString = hashString;

  /* ---------- seed codes ---------- */
  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alikes
  function randomCode(len) {
    len = len || 6;
    let s = '';
    const buf = new Uint32Array(len);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(buf) : buf.forEach((_, i) => buf[i] = Math.random() * 1e9);
    for (let i = 0; i < len; i++) s += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
    return s;
  }
  IB.randomCode = randomCode;
  IB.normalizeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

  /* ---------- colour helpers ---------- */
  function hexToHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function hsl(h, s, l, a) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)); l = Math.max(0, Math.min(100, l));
    return a == null ? `hsl(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%)`
                     : `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;
  }
  // shift a hex colour in HSL space: dh degrees, ds/dl percentage points
  function shift(hex, dh, ds, dl, a) {
    const [h, s, l] = hexToHsl(hex);
    return hsl(h + (dh || 0), s + (ds || 0), l + (dl || 0), a);
  }
  IB.colour = { hexToHsl, hsl, shift };

  /* ---------- plumage palettes, borrowed from real birds ---------- */
  // back, belly, wing, accent (bars/bib/cheek), cap, beak, leg
  const PALETTES = [
    { name: 'kingfisher', back: '#1b7f8e', belly: '#e07b39', wing: '#14616e', accent: '#f4e3c1', cap: '#155e6b', beak: '#2b2b30', leg: '#c65b2e' },
    { name: 'robin', back: '#7a6a5f', belly: '#d96f4e', wing: '#5f5148', accent: '#f2e8d8', cap: '#4c4038', beak: '#3a3230', leg: '#6b5546' },
    { name: 'goldfinch', back: '#e9c33c', belly: '#f2d86b', wing: '#2e2a26', accent: '#ffffff', cap: '#22201d', beak: '#d98e4a', leg: '#8a6a4f' },
    { name: 'cardinal', back: '#c1272d', belly: '#d64541', wing: '#9c1f24', accent: '#5e1418', cap: '#a81f26', beak: '#e07b39', leg: '#7a4a3a' },
    { name: 'bluebird', back: '#3d6fb4', belly: '#e08a5a', wing: '#2f5791', accent: '#f6efe2', cap: '#355f99', beak: '#33302e', leg: '#5a4a42' },
    { name: 'chickadee', back: '#9a9186', belly: '#f4efe4', wing: '#7c7468', accent: '#ffffff', cap: '#26221f', beak: '#26221f', leg: '#4a423c' },
    { name: 'oriole', back: '#e07f2e', belly: '#eda24f', wing: '#2b2724', accent: '#ffffff', cap: '#2b2724', beak: '#4a5a66', leg: '#5a6a72' },
    { name: 'jay', back: '#5b84c4', belly: '#e8ecf2', wing: '#3f66a3', accent: '#2b3a55', cap: '#4a72b0', beak: '#2e2c2a', leg: '#4a4642' },
    { name: 'magpie', back: '#23272e', belly: '#f2f2ee', wing: '#1d3a4a', accent: '#2e7d6b', cap: '#191d22', beak: '#1c1e20', leg: '#33302c' },
    { name: 'barn owl', back: '#c8a06a', belly: '#f6efdf', wing: '#a97f4e', accent: '#8a6a42', cap: '#e3c491', beak: '#d9c2a3', leg: '#cbb493' },
    { name: 'flamingo', back: '#f2a7b8', belly: '#f7c3cf', wing: '#e2708a', accent: '#33302e', cap: '#f4b8c6', beak: '#f2e3d5', leg: '#d96f8a' },
    { name: 'toucan', back: '#26262a', belly: '#f7d54d', wing: '#1c1c20', accent: '#e4572e', cap: '#26262a', beak: '#f0a13c', leg: '#5a7d8c' },
    { name: 'wren', back: '#8a6a4f', belly: '#e6d3b3', wing: '#6f5340', accent: '#f2e8d8', cap: '#75573f', beak: '#4a3a30', leg: '#7a5c44' },
    { name: 'hummingbird', back: '#2e9e6b', belly: '#e8f2e4', wing: '#5a4a6b', accent: '#d63d5e', cap: '#27875a', beak: '#2b2b30', leg: '#3a3a3a' },
    { name: 'puffin', back: '#2b2e33', belly: '#f7f5ef', wing: '#1f2226', accent: '#e8e2d4', cap: '#2b2e33', beak: '#e4572e', leg: '#e07b39' },
    { name: 'lavender waxbill', back: '#a8a3c7', belly: '#d9d4ea', wing: '#8b84b5', accent: '#e4572e', cap: '#9891bd', beak: '#d63d5e', leg: '#8a7a72' },
    { name: 'bee-eater', back: '#3fa7a0', belly: '#f2d86b', wing: '#c96a3b', accent: '#26262a', cap: '#b84a39', beak: '#2b2b30', leg: '#6b5a4a' },
    { name: 'snow bunting', back: '#e8e4da', belly: '#faf7f0', wing: '#3a3630', accent: '#c8a06a', cap: '#d9cbb2', beak: '#e0a83c', leg: '#4a423c' },
    { name: 'indigo bunting', back: '#2e4a9e', belly: '#4a6fc4', wing: '#243a7d', accent: '#7d9ede', cap: '#2a4390', beak: '#8a8f96', leg: '#4a4642' },
    { name: 'cedar waxwing', back: '#b39a7d', belly: '#e8d9a8', wing: '#8f7a5f', accent: '#26262a', cap: '#a38a6c', beak: '#33302e', leg: '#5a4a42' },
    { name: 'scarlet tanager', back: '#d63d2e', belly: '#e4572e', wing: '#26262a', accent: '#f2e8d8', cap: '#c93428', beak: '#d9cbb2', leg: '#6b5a4a' },
    { name: 'lilac roller', back: '#7d6bb5', belly: '#b8a8dd', wing: '#3fa7a0', accent: '#e8d9f2', cap: '#6b5aa3', beak: '#33302e', leg: '#7a6a5a' },
    { name: 'kestrel', back: '#b4713f', belly: '#f0e0c4', wing: '#7d8a96', accent: '#3a3630', cap: '#8a9aa8', beak: '#4a5a66', leg: '#e0a83c' },
    { name: 'midnight', back: '#2b3350', belly: '#8a94b8', wing: '#1f2640', accent: '#e8d9a8', cap: '#232a45', beak: '#c8a06a', leg: '#5a5f72' },
  ];
  IB.PALETTES = PALETTES;

  /* ---------- name parts ---------- */
  const COMMON_FIRST = ['Ember', 'Velvet', 'Amber', 'Cinder', 'Willow', 'Bramble', 'Harbour', 'Meadow', 'Copper', 'Silver', 'Golden', 'Russet', 'Indigo', 'Scarlet', 'Moss', 'Fern', 'Juniper', 'Alder', 'Sorrel', 'Tansy', 'Clover', 'Heather', 'Bracken', 'Thistledown', 'Moonlit', 'Dawn', 'Dusk', 'Storm', 'Mist', 'Frost', 'Honey', 'Plum', 'Ochre', 'Saffron', 'Violet', 'Coral', 'Pearl', 'Opal', 'Garnet', 'Topaz', 'Lapis', 'Quartz', 'Basalt', 'Slate', 'Flint', 'Driftwood', 'Seashell', 'Tidepool', 'Lantern', 'Candle', 'Emberglow', 'Starling', 'Comet', 'Aurora', 'Solstice', 'Equinox', 'Monsoon', 'Zephyr', 'Boreas', 'Sirocco', 'Tradewind', 'Lagoon', 'Estuary', 'Fenland', 'Moorland', 'Highland', 'Lowland', 'Woodland', 'Hedgerow', 'Orchard', 'Vineyard', 'Bakery', 'Clocktower', 'Lighthouse', 'Paper', 'Velour', 'Satin', 'Taffeta', 'Woolly', 'Downy', 'Tufted', 'Crested', 'Hooded', 'Masked', 'Bridled', 'Collared', 'Banded', 'Spotted', 'Speckled', 'Barred', 'Streaked', 'Painted', 'Gilded', 'Burnished', 'Iridescent', 'Opalescent', 'Whistling', 'Chiming', 'Murmuring', 'Laughing', 'Whispering', 'Singing', 'Dancing', 'Prancing', 'Somersaulting'];
  const COMMON_SECOND = ['crowned', 'throated', 'breasted', 'winged', 'tailed', 'backed', 'bellied', 'cheeked', 'capped', 'hooded', 'masked', 'collared', 'bibbed', 'mantled', 'shouldered', 'rumped', 'legged', 'billed', 'eyed', 'browed', 'eared', 'crested', 'tufted', 'plumed', 'feathered', 'footed', 'toed'];
  const BIRD_TYPES = [
    ['Finch', 'seed'], ['Warbler', 'insect'], ['Wren', 'insect'], ['Sparrow', 'seed'], ['Bunting', 'seed'],
    ['Flycatcher', 'insect'], ['Thrush', 'fruit'], ['Robin', 'insect'], ['Lark', 'seed'], ['Pipit', 'insect'],
    ['Wagtail', 'insect'], ['Chat', 'insect'], ['Vireo', 'insect'], ['Tanager', 'fruit'], ['Oriole', 'fruit'],
    ['Starling', 'omnivore'], ['Swallow', 'insect'], ['Martin', 'insect'], ['Tit', 'insect'], ['Chickadee', 'seed'],
    ['Nuthatch', 'seed'], ['Treecreeper', 'insect'], ['Reedling', 'seed'], ['Siskin', 'seed'], ['Redpoll', 'seed'],
    ['Crossbill', 'seed'], ['Grosbeak', 'seed'], ['Waxwing', 'fruit'], ['Shrike', 'predator'], ['Kestrel', 'predator'],
    ['Owl', 'predator'], ['Nightjar', 'insect'], ['Kingfisher', 'fish'], ['Heron', 'fish'], ['Egret', 'fish'],
    ['Sandpiper', 'insect'], ['Plover', 'insect'], ['Avocet', 'insect'], ['Stilt', 'insect'], ['Rail', 'omnivore'],
    ['Crake', 'omnivore'], ['Moorhen', 'omnivore'], ['Grebe', 'fish'], ['Auklet', 'fish'], ['Puffin', 'fish'],
    ['Sunbird', 'nectar'], ['Hummingbird', 'nectar'], ['Honeyeater', 'nectar'], ['Flowerpecker', 'nectar'],
    ['Lyrebird', 'insect'], ['Bowerbird', 'fruit'], ['Manakin', 'fruit'], ['Cotinga', 'fruit'], ['Quetzal', 'fruit'],
    ['Hoopoe', 'insect'], ['Bee-eater', 'insect'], ['Roller', 'insect'], ['Motmot', 'omnivore'], ['Trogon', 'fruit'],
    ['Pitta', 'insect'], ['Broadbill', 'insect'], ['Fairy-wren', 'insect'], ['Pardalote', 'insect'], ['Thornbill', 'insect'],
  ];
  const LATIN_GENUS_A = ['Aure', 'Velu', 'Mira', 'Cant', 'Lumi', 'Sylvi', 'Flori', 'Nocti', 'Astra', 'Zephy', 'Thala', 'Chryso', 'Leuco', 'Melano', 'Cyano', 'Rubro', 'Viridi', 'Argent', 'Somni', 'Vesper', 'Auror', 'Nebul', 'Pluvi', 'Saxi', 'Arund', 'Junip', 'Salic', 'Querc', 'Betul', 'Pini', 'Musc', 'Lichen', 'Coral', 'Margari', 'Opal', 'Topaz', 'Lapid', 'Vitre', 'Seric', 'Plum'];
  const LATIN_GENUS_B = ['avis', 'ornis', 'ala', 'penna', 'cantus', 'philus', 'cola', 'vagus', 'sonus', 'lux', 'umbra', 'flos', 'ventus', 'unda', 'stella'];
  const LATIN_SPECIES = ['mirabilis', 'cantans', 'lucidus', 'velutinus', 'aureus', 'nocturnus', 'diurnus', 'vagabundus', 'sylvestris', 'palustris', 'riparius', 'montanus', 'marinus', 'pratensis', 'hortensis', 'umbrosus', 'clarus', 'dulcis', 'sonorus', 'tremulus', 'saltans', 'volans', 'quietus', 'festivus', 'sollemnis', 'ridens', 'susurrans', 'argenteus', 'corallinus', 'violaceus', 'smaragdinus', 'rubinus', 'topazinus', 'opalicus', 'margaritaceus', 'sericeus', 'plumosus', 'cristatus', 'coronatus', 'velatus', 'pictus', 'gildatus', 'iridescens', 'crepuscularis', 'matutinus', 'vespertinus', 'borealis', 'australis', 'occidentalis', 'orientalis', 'insularis', 'lacustris', 'fluviatilis', 'arenosus', 'saxatilis', 'frondosus', 'floridus', 'mellitus', 'nectareus', 'piscivorus', 'insectivorus', 'granivorus', 'frugivorus'];

  const HABITATS = {
    marsh: { label: 'the Reedmarsh', short: 'Reedmarsh', blurb: 'cat-tails, slow water, and a sky the colour of apricot jam' },
    pine: { label: 'the Pinewood', short: 'Pinewood', blurb: 'resin, deep shade, and shafts of green-gold light' },
    alpine: { label: 'the High Meadow', short: 'High Meadow', blurb: 'thin bright air and flowers that shout in primary colours' },
    shore: { label: 'the Shoreline', short: 'Shoreline', blurb: 'wet sand, white foam, and gulls arguing in the distance' },
    night: { label: 'the Night Garden', short: 'Night Garden', blurb: 'moonlight, jasmine, and things that only sing after dark' },
  };
  IB.HABITATS = HABITATS;

  const DIETS = {
    seed: ['cracked seeds and the occasional stolen oat', 'grass seed, thistledown, and whatever the feeder spills', 'pine seeds pried open with great ceremony', 'seeds, buds, and the hearts of sunflowers'],
    insect: ['midges, mayflies, and other airborne small fry', 'beetles tapped out of bark like a tiny locksmith', 'caterpillars, crane flies, and one very unlucky moth', 'insects gleaned from the undersides of leaves'],
    fruit: ['berries in season and figs out of season', 'cherries, currants, and fermented windfalls (with consequences)', 'juniper berries and the soft parts of rose hips', 'fruit pulp, flower buds, and stolen jam'],
    nectar: ['nectar, sipped with improbable precision', 'flower nectar and the tiny insects that fall in', 'honeydew, blossom nectar, and sugar water left by kind humans'],
    fish: ['minnows, sticklebacks, and pond-skating invertebrates', 'small fish taken with a flash and a splash', 'shrimp, fry, and whatever the tide leaves behind'],
    predator: ['voles, large beetles, and the respect of smaller birds', 'mice and moths, mostly at dusk', 'grasshoppers, lizards, and unwary frogs'],
    omnivore: ['a bit of everything, including your sandwich', 'snails, seeds, scraps, and secrets', 'whatever is going, with particular enthusiasm for chips'],
  };
  const BEHAVIOURS = [
    'Sings from the highest available point, then pretends it was someone else.',
    'Hops twice, pauses, and looks at you as if you owe it money.',
    'Flicks its tail in strict time with its song, like a metronome with feathers.',
    'Freezes mid-step when watched, then resumes with exaggerated casualness.',
    'Preens after every song, as if applause were expected.',
    'Follows larger animals to catch whatever they startle.',
    'Bathes at dawn with tremendous splashing and no dignity whatsoever.',
    'Tilts its head at distant sounds, filing them away for later imitation.',
    'Dances in small circles before singing, for reasons known only to itself.',
    'Carries nesting material twice its own length and refuses all help.',
    'Sleeps with one eye open and strong opinions about owls.',
    'Greets the sunrise personally, by name, every single morning.',
    'Hides food in bark crevices and forgets at least half of it, planting trees by accident.',
    'Joins mixed flocks and immediately starts gossiping.',
    'Returns to the same perch for years, defending it with theatrical outrage.',
    'Sings duets with its mate, finishing each other’s phrases.',
    'Dives at reflections, then apologises to the water.',
    'Collects shiny things for the nest: foil, glass, one lost earring.',
    'Walks rather than hops, with the air of a tiny inspector.',
    'Vanishes for weeks, then reappears as if nothing happened.',
  ];
  const TEMPERAMENTS = ['bold', 'shy', 'inquisitive', 'serene', 'mischievous', 'dignified', 'restless', 'confiding', 'aloof', 'cheerful', 'solemn', 'impish'];
  const SONG_DESCRIPTIONS = [
    'a descending run of glassy chirps, like beads dropped on a xylophone',
    'a soft wooden tok-tok-tok, answered by its own echo',
    'a whistle that slides upward and dissolves into trills',
    'three clear notes, a pause, then a rush of chatter',
    'a fluting phrase repeated with tiny variations, never quite the same twice',
    'a buzzy trill that rises, breaks, and starts again',
    'clear bell-like pings at irregular intervals',
    'a hurried warble, as if the song were too long for the breath available',
    'a low cooing murmur under a bright, piping top line',
    'short chirps accelerating into a rattle, then silence',
    'a mournful two-note call that carries improbably far',
    'sparkling arpeggios, up and down, like light on water',
  ];

  /* ---------- species generation ---------- */
  const BODY_PLANS = [
    // name, weight, bodyW, bodyH, headR, legLen, tailLen, neck
    { plan: 'songbird', w: 34, bw: 1.0, bh: 0.82, head: 0.34, leg: 0.34, tail: 0.85, neck: 0.1 },
    { plan: 'floof', w: 14, bw: 0.92, bh: 0.95, head: 0.38, leg: 0.26, tail: 0.5, neck: 0.02 },
    { plan: 'wader', w: 10, bw: 1.05, bh: 0.78, head: 0.3, leg: 0.72, tail: 0.55, neck: 0.30 },
    { plan: 'raptor', w: 7, bw: 1.02, bh: 0.95, head: 0.36, leg: 0.4, tail: 0.8, neck: 0.06 },
    { plan: 'longtail', w: 12, bw: 0.95, bh: 0.78, head: 0.32, leg: 0.32, tail: 1.45, neck: 0.12 },
    { plan: 'swallow', w: 8, bw: 1.12, bh: 0.68, head: 0.3, leg: 0.22, tail: 1.15, neck: 0.06 },
    { plan: 'owl', w: 6, bw: 0.9, bh: 1.05, head: 0.46, leg: 0.3, tail: 0.45, neck: 0.0 },
    { plan: 'kingfisher', w: 9, bw: 1.0, bh: 0.88, head: 0.42, leg: 0.24, tail: 0.5, neck: 0.04 },
  ];
  const BEAKS = ['seed', 'probe', 'hooked', 'flat', 'crossed', 'dagger', 'chisel', 'spoon'];
  const PATTERNS = ['plain', 'wingbars', 'spots', 'barred', 'streaked', 'scalloped', 'iridescent'];
  const MARKINGS = ['cap', 'bib', 'eyestripe', 'cheek', 'collar', 'mask', 'brow', 'crest', 'none'];

  function generateSpecies(code) {
    code = IB.normalizeCode(code) || 'BIRD';
    const rng = new RNG('species:' + code);
    const plan = rng.weighted(BODY_PLANS.map(p => [p, p.w]));
    const paletteBase = rng.pick(PALETTES);
    const hueShift = rng.range(-14, 14);
    const satShift = rng.range(-6, 8);
    const pal = {};
    for (const k of ['back', 'belly', 'wing', 'accent', 'cap', 'beak', 'leg']) {
      pal[k] = shift(paletteBase[k], hueShift, satShift, rng.range(-3, 3));
    }
    pal.name = paletteBase.name;
    const rarityRoll = rng.f();
    const rarity = rarityRoll > 0.97 ? 'mythic' : rarityRoll > 0.88 ? 'rare' : rarityRoll > 0.62 ? 'uncommon' : 'common';
    const [typeName, dietKind] = rng.pick(BIRD_TYPES);
    // beak follows diet, loosely
    const beakByDiet = {
      seed: ['seed', 'seed', 'crossed', 'chisel'], insect: ['probe', 'probe', 'dagger', 'seed'],
      fruit: ['seed', 'flat', 'probe'], nectar: ['probe', 'dagger'], fish: ['dagger', 'dagger', 'spoon', 'flat'],
      predator: ['hooked', 'hooked', 'dagger'], omnivore: ['seed', 'probe', 'flat', 'chisel'],
    };
    const beak = rng.pick(beakByDiet[dietKind] || BEAKS);
    const markings = rng.shuffle(MARKINGS.filter(m => m !== 'none')).slice(0, rng.int(1, 3));
    if (rarity === 'mythic' && !markings.includes('crest')) markings.push('crest');
    const pattern = rng.weighted(PATTERNS.map(p => [p, p === 'plain' ? 3 : p === 'iridescent' ? (rarity === 'common' ? 0.4 : 1.6) : 1.4]));

    // common name: [First]-[second] Type  |  First Type  |  The First Type
    const first = rng.pick(COMMON_FIRST);
    const nameStyle = rng.f();
    let commonName;
    if (nameStyle < 0.45) commonName = `${first}-${rng.pick(COMMON_SECOND)} ${typeName}`;
    else if (nameStyle < 0.85) commonName = `${first} ${typeName}`;
    else commonName = `${rng.pick(['Little', 'Great', 'Lesser', 'Greater', 'Common', 'Northern', 'Southern', 'Eastern', 'Western'])} ${first} ${typeName}`;
    const latin = `${rng.pick(LATIN_GENUS_A)}${rng.pick(LATIN_GENUS_B)} ${rng.pick(LATIN_SPECIES)}`;

    const habitatKeys = Object.keys(HABITATS);
    const homeHabitat = rng.pick(habitatKeys);
    const sizeCm = Math.round((plan.plan === 'wader' || plan.plan === 'raptor' ? rng.range(24, 48)
      : plan.plan === 'floof' || plan.plan === 'owl' ? rng.range(9, 18) : rng.range(11, 26)) * 2) / 2;

    // stable pattern points (unit space, clipped at draw time)
    const spots = [];
    const spotRng = new RNG('spots:' + code);
    for (let i = 0; i < 46; i++) spots.push([spotRng.f(), spotRng.f(), spotRng.range(0.5, 1.4)]);

    // song parameters
    const songRng = new RNG('song:' + code);
    const songKind = songRng.weighted([['chirp', 3], ['whistle', 2.4], ['trill', 1.6], ['tok', 1.2], ['gliss', 1.4], ['bell', 1.1], ['warble', 1.8]]);
    const syllables = [];
    const nSyl = songRng.int(3, 7);
    let pitchWalk = 0;
    for (let i = 0; i < nSyl; i++) {
      pitchWalk += songRng.range(-0.22, 0.22);
      pitchWalk = Math.max(-0.45, Math.min(0.45, pitchWalk));
      syllables.push({
        kind: songRng.chance(0.78) ? songKind : songRng.pick(['chirp', 'whistle', 'tok', 'bell']),
        pitch: pitchWalk,
        dur: songRng.range(0.07, 0.22),
        gap: songRng.range(0.04, 0.16),
        slide: songRng.range(-0.5, 0.5),
      });
    }
    const song = {
      kind: songKind,
      baseFreq: Math.round(songRng.range(1800, 4600) * (plan.plan === 'owl' ? 0.32 : plan.plan === 'raptor' ? 0.55 : 1)),
      tempo: songRng.range(0.8, 1.35),
      syllables,
      repeats: songRng.int(1, 3),
      description: songRng.pick(SONG_DESCRIPTIONS),
    };

    const sp = {
      code, plan: plan.plan, dims: plan, palette: pal, rarity, typeName, dietKind, beak,
      markings, pattern, commonName, latin, homeHabitat, sizeCm, spots, song,
      crestSize: markings.includes('crest') ? rng.range(0.5, 1) : 0,
      tailShape: rng.pick(['fan', 'fork', 'pointed', 'rounded', 'paddle']),
      wingShape: rng.pick(['rounded', 'pointed', 'broad']),
      eyeRing: rng.chance(0.35),
      cheekPatch: markings.includes('cheek'),
      temperament: rng.pick(TEMPERAMENTS),
      diet: rng.pick(DIETS[dietKind]),
      behaviour: rng.pick(BEHAVIOURS),
      seed: code,
    };
    sp.fieldMarks = fieldMarks(sp, rng);
    sp.notes = composeNotes(sp, rng);
    return sp;
  }

  function colourWord(css) {
    const m = /hsl\(([\d.]+),([\d.]+)%,([\d.]+)%\)/.exec(css);
    if (!m) return 'softly coloured';
    const h = +m[1], s = +m[2], l = +m[3];
    if (s < 12) return l > 82 ? 'snow-white' : l < 22 ? 'soot-black' : 'soft grey';
    const names = [[15, 'rust-red'], [40, 'amber'], [65, 'golden'], [95, 'olive-green'], [150, 'emerald'], [185, 'teal'], [215, 'sky-blue'], [255, 'indigo'], [290, 'violet'], [330, 'rose'], [361, 'crimson']];
    for (const [lim, n] of names) if (h < lim) return (l > 72 ? 'pale ' : l < 30 ? 'deep ' : '') + n;
    return 'brightly coloured';
  }
  IB.colourWord = colourWord;

  function fieldMarks(sp, rng) {
    const marks = [];
    marks.push(`${colourWord(sp.palette.back)} upperparts over a ${colourWord(sp.palette.belly)} breast`);
    if (sp.markings.includes('cap')) marks.push(`a neat ${colourWord(sp.palette.cap)} cap`);
    if (sp.markings.includes('bib')) marks.push(`a ${colourWord(sp.palette.accent)} bib`);
    if (sp.markings.includes('eyestripe')) marks.push('a bold stripe through the eye');
    if (sp.markings.includes('mask')) marks.push('a bandit mask');
    if (sp.markings.includes('collar')) marks.push('a pale collar, worn like a scarf');
    if (sp.markings.includes('brow')) marks.push('a supercilium (eyebrow) of great expressiveness');
    if (sp.markings.includes('crest')) marks.push('a crest it raises when excited, which is often');
    if (sp.pattern === 'wingbars') marks.push('two crisp wing-bars, visible in flight');
    if (sp.pattern === 'spots') marks.push('fine spotting across the wing');
    if (sp.pattern === 'barred') marks.push('delicate barring on the flanks');
    if (sp.pattern === 'iridescent') marks.push('feathers that shift colour as the light moves');
    if (sp.tailShape === 'fork') marks.push('a deeply forked tail');
    if (sp.tailShape === 'paddle') marks.push('a tail tipped like a tiny paddle');
    return marks.slice(0, 4).join('; ') + '.';
  }

  function composeNotes(sp, rng) {
    const hab = HABITATS[sp.homeHabitat];
    const openers = [
      `A ${sp.temperament} little ${sp.typeName.toLowerCase()} of ${hab.label}, where there is ${hab.blurb}.`,
      `Found most reliably in ${hab.label} — ${hab.blurb}. ${sp.temperament[0].toUpperCase() + sp.temperament.slice(1)} by nature.`,
      `The ${sp.commonName.split(' ').pop().toLowerCase()} of ${hab.label}. ${sp.temperament[0].toUpperCase() + sp.temperament.slice(1)}, and aware of it.`,
    ];
    const middles = [
      `Feeds on ${sp.diet}.`,
      `Diet: ${sp.diet}.`,
      `Eats ${sp.diet}, and defends the patch fiercely.`,
    ];
    const closers = [
      `Song: ${sp.song.description}.`,
      `Listen for ${sp.song.description}.`,
      `Its voice is ${sp.song.description}.`,
    ];
    return `${rng.pick(openers)} ${rng.pick(middles)} ${sp.behaviour} ${rng.pick(closers)}`;
  }

  IB.generateSpecies = generateSpecies;
  IB.RARITY = {
    common: { label: 'Common', stars: '✦', colour: '#7a8a6a' },
    uncommon: { label: 'Uncommon', stars: '✦✦', colour: '#3f7d8c' },
    rare: { label: 'Rare', stars: '✦✦✦', colour: '#7d4a9e' },
    mythic: { label: 'Mythic', stars: '✦✦✦✦', colour: '#c9862b' },
  };
})();
