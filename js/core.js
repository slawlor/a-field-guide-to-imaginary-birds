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
    // dramatic forms, reached through the morphology overlay below
    { plan: 'emberwing', w: 0, bw: 1.05, bh: 0.95, head: 0.30, leg: 0.38, tail: 2.3, neck: 0.34 },
    { plan: 'mite', w: 0, bw: 0.88, bh: 0.92, head: 0.48, leg: 0.30, tail: 0.95, neck: 0.02 },
    { plan: 'crane', w: 0, bw: 1.0, bh: 0.80, head: 0.26, leg: 0.95, tail: 0.5, neck: 0.55 },
    { plan: 'hornbill', w: 0, bw: 1.02, bh: 0.95, head: 0.50, leg: 0.34, tail: 1.25, neck: 0.10 },
  ];
  const PLAN_BY_NAME = Object.fromEntries(BODY_PLANS.map(p => [p.plan, p]));
  // ember/gold palettes for the great plume-birds
  const EMBER_PALETTES = [
    { name: 'ember', back: '#b84a26', belly: '#f2c063', wing: '#8c2f1d', accent: '#ffd98a', cap: '#d96f2e', beak: '#5a3a26', leg: '#8a5a3a' },
    { name: 'solar', back: '#d98a2e', belly: '#f7e3ae', wing: '#b85f26', accent: '#fff3d0', cap: '#e8a83c', beak: '#6b4a2e', leg: '#96703f' },
    { name: 'cinder', back: '#5a3a34', belly: '#e8a05a', wing: '#3d2a2e', accent: '#ffb84d', cap: '#7d4030', beak: '#2e2226', leg: '#6b4a3a' },
    { name: 'dawnfire', back: '#c94a4a', belly: '#f7d9a8', wing: '#9c3550', accent: '#ffe9b8', cap: '#e07b4a', beak: '#5a3a30', leg: '#8a5f4a' },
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
    applyMorphology(sp, code);
    sp.fieldMarks = fieldMarks(sp, rng);
    sp.notes = composeNotes(sp, rng);
    return sp;
  }

  /* ---------- morphology: size & shape variety ----------
     A separate seeded stream, so a species keeps its name, palette and song
     pattern; what changes is how big and how dramatically proportioned it is.
     Rarity correlates with drama: mythic birds are colossal plume-birds or
     jewel-tiny mites; commons stay believable. */
  function applyMorphology(sp, code) {
    const m = new RNG('morph:v2:' + code);
    const roll = m.f();
    let plan = sp.plan;
    if (sp.rarity === 'mythic') {
      if (roll < 0.62) plan = 'emberwing';
      else if (roll < 0.80) plan = 'mite';
    } else if (sp.rarity === 'rare') {
      if (roll < 0.16) plan = 'emberwing';
      else if (roll < 0.32) plan = 'mite';
      else if (roll < 0.40) plan = 'crane';
      else if (roll < 0.48) plan = 'hornbill';
    } else if (sp.rarity === 'uncommon') {
      if (roll < 0.06) plan = 'mite';
      else if (roll < 0.11) plan = 'crane';
      else if (roll < 0.16) plan = 'hornbill';
    } else {
      if (roll < 0.03) plan = 'mite';
      else if (roll < 0.045) plan = 'crane';
      else if (roll < 0.06) plan = 'hornbill';
    }
    if (plan !== sp.plan) {
      const typeByPlan = { emberwing: 'Emberwing', mite: 'Mite-warbler', crane: 'Crane', hornbill: 'Hornbill' };
      if (sp.commonName.endsWith(sp.typeName)) {
        sp.commonName = sp.commonName.slice(0, -sp.typeName.length) + typeByPlan[plan];
      }
      sp.typeName = typeByPlan[plan];
      sp.plan = plan;
      sp.dims = PLAN_BY_NAME[plan];
      if (plan === 'emberwing') {
        const base = m.pick(EMBER_PALETTES);
        const pal = {};
        for (const k of ['back', 'belly', 'wing', 'accent', 'cap', 'beak', 'leg']) {
          pal[k] = shift(base[k], m.range(-8, 8), m.range(-4, 6), m.range(-3, 3));
        }
        pal.name = base.name;
        sp.palette = pal;
        sp.pattern = m.chance(0.45) ? 'iridescent' : (sp.pattern === 'wingbars' ? 'plain' : sp.pattern);
        if (!sp.markings.includes('crest')) sp.markings.push('crest');
      }
      if (plan === 'mite' && m.chance(0.35)) {
        // the occasional evocative absurdity, false-tongue energy
        const epithets = ['False-tongue', 'Thimble', 'Pea-sized', 'Button', 'Dewdrop', 'Crumbsnatcher', 'Pocket', 'Half-ounce'];
        sp.commonName = sp.commonName.replace(/^\S+(?:-\S+)?/, m.pick(epithets));
      }
    }

    // --- length (cm), by plan and rarity ---
    const ranges = {
      mite: [4.5, 8.5], emberwing: sp.rarity === 'mythic' ? [105, 165] : [78, 115],
      crane: [82, 125], hornbill: [55, 95], wader: [34, 78], raptor: [32, 72],
      owl: [14, 38], kingfisher: [16, 34], swallow: [12, 24], longtail: [16, 38],
      songbird: [10, 28], floof: [7.5, 16],
    };
    const [lo, hi] = ranges[plan] || [10, 26];
    let size = m.range(lo, hi);
    if (plan !== 'emberwing' && plan !== 'mite' && plan !== 'crane' && plan !== 'hornbill') {
      if (sp.rarity === 'mythic') size *= m.range(1.5, 2.2);
      else if (sp.rarity === 'rare') size *= m.range(1.12, 1.5);
      else if (sp.rarity === 'uncommon') size *= m.range(0.9, 1.2);
      else size *= m.range(0.85, 1.08);
      const variant = m.f();
      if (variant < 0.04) size *= 0.55;        // dwarf variant
      else if (variant > 0.97) size *= 1.7;     // giant variant
    }
    sp.sizeCm = Math.round(Math.min(175, size) * 2) / 2;

    // --- proportions ---
    const drama = { common: 0.35, uncommon: 0.55, rare: 0.8, mythic: 1 }[sp.rarity];
    const spread = (base, amt) => base + (m.f() * 2 - 1) * amt * (0.45 + drama);
    const morph = {
      headScale: plan === 'mite' ? m.range(1.2, 1.45)
        : plan === 'emberwing' || plan === 'crane' ? m.range(0.82, 0.96)
        : plan === 'hornbill' ? m.range(1.02, 1.18)
        : Math.max(0.8, Math.min(1.32, spread(1, 0.16))),
      tailScale: plan === 'emberwing' ? m.range(1.1, 1.55)
        : plan === 'longtail' ? m.range(1.05, 1.6)
        : plan === 'swallow' || plan === 'hornbill' ? m.range(0.95, 1.45)
        : plan === 'mite' ? m.range(0.9, 1.5)
        : plan === 'owl' || plan === 'floof' ? m.range(0.65, 1.05)
        : Math.max(0.6, Math.min(1.9, spread(1, 0.34))),
      tailWidth: m.range(0.72, 1.3),
      bodyScaleX: plan === 'mite' || plan === 'floof' ? m.range(0.94, 1.08) : Math.max(0.86, Math.min(1.16, spread(1, 0.1))),
      bodyScaleY: plan === 'mite' || plan === 'floof' ? m.range(0.95, 1.1) : Math.max(0.88, Math.min(1.14, spread(1, 0.09))),
      neckScale: plan === 'crane' || plan === 'emberwing' || plan === 'wader' ? m.range(1.05, 1.32) : Math.max(0.9, Math.min(1.16, spread(1, 0.1))),
      beakScale: plan === 'hornbill' ? m.range(1.0, 1.28)
        : plan === 'kingfisher' || plan === 'wader' || plan === 'crane' ? m.range(1.0, 1.22)
        : Math.max(0.82, Math.min(1.26, spread(1, 0.16))),
      legScale: plan === 'crane' || plan === 'wader' ? m.range(1.05, 1.3) : Math.max(0.84, Math.min(1.18, spread(1, 0.12))),
      crestScale: sp.rarity === 'mythic' ? m.range(1.3, 2.3) : sp.rarity === 'rare' ? m.range(0.9, 1.7) : m.range(0.7, 1.25),
      wingScale: plan === 'emberwing' || plan === 'raptor' || plan === 'crane' ? m.range(1.05, 1.3)
        : plan === 'swallow' ? m.range(1.0, 1.25) : Math.max(0.85, Math.min(1.22, spread(1, 0.13))),
    };
    if ((sp.rarity === 'rare' || sp.rarity === 'mythic') && sp.crestSize === 0 && m.chance(0.55)) {
      sp.crestSize = m.range(0.45, 0.95);
      if (!sp.markings.includes('crest')) sp.markings.push('crest');
    }
    if (plan === 'emberwing' || plan === 'crane') sp.crestSize = Math.max(sp.crestSize, 0.65);
    sp.morph = morph;

    const wingFactor = { emberwing: 2.15, crane: 1.9, raptor: 2.0, swallow: 1.85, wader: 1.7,
      hornbill: 1.55, songbird: 1.55, longtail: 1.35, kingfisher: 1.45, owl: 1.6, floof: 1.35, mite: 1.5 }[plan] || 1.55;
    sp.wingspanCm = Math.round(sp.sizeCm * wingFactor * morph.wingScale);
    sp.sizeClass = sp.sizeCm < 9 ? 'mite-sized' : sp.sizeCm < 16 ? 'small' : sp.sizeCm < 30 ? 'medium'
      : sp.sizeCm < 55 ? 'large' : sp.sizeCm < 90 ? 'great' : 'colossal';
    // movement/song tempo: tiny = quick and high, giant = slow and deep
    sp.tempo = Math.max(0.42, Math.min(2.1, Math.sqrt(18 / sp.sizeCm)));
    sp.song.baseFreq = Math.round(Math.max(280, Math.min(7600,
      sp.song.baseFreq * Math.pow(18 / sp.sizeCm, 0.8))));
    if (sp.sizeCm >= 90) sp.song.baseFreq = Math.min(sp.song.baseFreq, 560);
    else if (sp.sizeCm >= 55) sp.song.baseFreq = Math.min(sp.song.baseFreq, 900);
    if (sp.sizeCm < 9) sp.song.baseFreq = Math.max(sp.song.baseFreq, 5200);
    sp.song.tempo = Math.max(0.45, Math.min(2.2, sp.song.tempo * Math.pow(18 / sp.sizeCm, 0.35)));
    if (sp.sizeCm >= 70) sp.song.description = 'a deep, resonant tolling that you feel in your ribs as much as hear';
    else if (sp.sizeCm < 9) sp.song.description = 'a thread of high, thin notes, almost too fine to hear, delivered at great speed';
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
    if (sp.plan === 'emberwing') marks.push('tail plumes longer than its body, trailing like ribbons of ember-light');
    if (sp.plan === 'mite') marks.push('an oversized head and a needle-fine bill on a body barely two inches long');
    if (sp.plan === 'crane') marks.push('stilt legs and a neck like a question mark');
    if (sp.plan === 'hornbill') marks.push('a casqued bill of frankly architectural ambition');
    if (sp.morph && sp.morph.tailScale > 1.45 && sp.plan !== 'emberwing') marks.push('a tail of unreasonable length');
    if (sp.morph && sp.morph.crestScale > 1.6 && sp.crestSize > 0) marks.push('a crest like a small banner');
    return marks.slice(0, 4).join('; ') + '.';
  }

  function composeNotes(sp, rng) {
    const hab = HABITATS[sp.homeHabitat];
    const openers = [
      `A ${sp.temperament} ${sp.sizeCm >= 70 ? 'great' : sp.sizeCm < 10 ? 'minute' : 'little'} ${sp.typeName.toLowerCase()} of ${hab.label}, where there is ${hab.blurb}.`,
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
    const scaleLine = sp.sizeCm >= 90
      ? ` At ${sp.sizeCm} cm with a ${sp.wingspanCm} cm wingspan, it does not so much perch as occupy.`
      : sp.sizeCm < 9
        ? ` Barely ${sp.sizeCm} cm long — it weighs less than the seeds it argues about.`
        : '';
    return `${rng.pick(openers)} ${rng.pick(middles)} ${sp.behaviour} ${rng.pick(closers)}${scaleLine}`;
  }

  IB.generateSpecies = generateSpecies;
  IB.RARITY = {
    common: { label: 'Common', stars: '✦', colour: '#7a8a6a' },
    uncommon: { label: 'Uncommon', stars: '✦✦', colour: '#3f7d8c' },
    rare: { label: 'Rare', stars: '✦✦✦', colour: '#7d4a9e' },
    mythic: { label: 'Mythic', stars: '✦✦✦✦', colour: '#c9862b' },
  };
})();
