/* A Field Guide to Imaginary Birds — expedition logic, journal, sharing. */
(function () {
  'use strict';
  const IB = window.IB;
  const $ = (id) => document.getElementById(id);
  const HABITAT_ORDER = ['marsh', 'pine', 'alpine', 'shore', 'night'];
  const HABITAT_TIME = { marsh: 'dawn', pine: 'day', alpine: 'day', shore: 'dusk', night: 'night' };
  const JOURNAL_KEY = 'imaginary-birds-journal-v1';

  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  function seasonForDate(d) {
    const m = d.getMonth();
    return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  }
  const state = {
    habitat: 'marsh',
    season: seasonForDate(new Date()),
    expeditionSeed: IB.randomCode(6),
    species: [],
    selected: null, // agent
    entered: false,
    muted: false,
    journal: loadJournal(),
  };
  const audio = new IB.AudioEngine();
  let visitorCounter = 0;
  const scene = new IB.Scene($('scene'), {
    onSing: (agent, audible, opts) => {
      if (!state.entered || !audible || state.muted) return;
      const pan = scene.w ? (agent.x / scene.w) * 1.4 - 0.7 : 0;
      audio.sing(agent.sp, { gain: 0.75, pan, transpose: opts && opts.answer ? 5 : 0 });
    },
    onVisitorRequest: () => {
      // a rare visitor: search seeds until a rare/mythic species turns up
      let fallback = null;
      for (let i = 0; i < 600; i++) {
        const code = IB.normalizeCode('VISIT' + state.expeditionSeed + (visitorCounter++));
        const sp = IB.generateSpecies(code.slice(0, 8) + i);
        if (sp.rarity !== 'rare' && sp.rarity !== 'mythic') continue;
        if (sp.plan === 'emberwing' || sp.sizeCm >= 55 || sp.plan === 'mite') return sp;
        if (!fallback) fallback = sp;
      }
      return fallback;
      return null;
    },
    onVisitor: (sp) => toast(sp.sizeCm >= 70
      ? `✦ Something vast settles onto the perch — the ${sp.commonName}, ${sp.sizeCm} cm of ember and plume!`
      : sp.sizeCm < 10
        ? `✦ A rare visitor arrives — the ${sp.commonName}, barely ${sp.sizeCm} cm long! Sketch it before it leaves.`
        : `✦ A rare visitor arrives — the ${sp.commonName}! Sketch it before it leaves.`),
    onVisitorLeave: (sp) => toast(`The ${sp.commonName} slips away into the ${IB.HABITATS[state.habitat].label.replace(/^the /, '')}…`),
    onNestEggs: () => toast('🪺 There are eggs in the nest now.'),
  });
  scene.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- journal persistence ---------- */
  function loadJournal() {
    try {
      const raw = localStorage.getItem(JOURNAL_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(e => e && e.code) : [];
    } catch (e) { return []; }
  }
  function saveJournal() {
    try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(state.journal)); } catch (e) { /* private mode */ }
    $('journal-count').textContent = state.journal.length;
  }
  function inJournal(code) { return state.journal.some(e => e.code === code); }

  /* ---------- expedition generation ---------- */
  function speciesPool(expeditionSeed, habitat, featuredCode) {
    const rng = new IB.RNG('expedition:' + expeditionSeed + ':' + habitat);
    const candidates = [];
    const seen = new Set();
    for (let i = 0; i < 56; i++) {
      let code = '';
      for (let j = 0; j < 6; j++) code += 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(rng.f() * 31)];
      if (seen.has(code)) continue;
      seen.add(code);
      candidates.push(IB.generateSpecies(code));
    }
    // seasonal affinity: each species favours a season; the pool leans that way
    const affinity = (sp) => SEASONS[IB.hashString('season:' + sp.code) % 4];
    candidates.sort((a, b) =>
      (affinity(b) === state.season ? 1 : 0) - (affinity(a) === state.season ? 1 : 0));
    // choose six with variety of plan + palette, favouring one special bird
    const chosen = [];
    const usedPlans = new Set(), usedPals = new Set();
    const rarityRank = { common: 0, uncommon: 1, rare: 2, mythic: 3 };
    const sorted = candidates.slice().sort((a, b) => rarityRank[b.rarity] - rarityRank[a.rarity]);
    if (sorted[0] && rarityRank[sorted[0].rarity] >= 1) chosen.push(sorted[0]);
    for (const sp of rng.shuffle(candidates)) {
      if (chosen.length >= 6) break;
      if (chosen.includes(sp)) continue;
      if (usedPlans.has(sp.plan) && chosen.length < 5 && rng.chance(0.7)) continue;
      if (usedPals.has(sp.palette.name) && rng.chance(0.7)) continue;
      chosen.push(sp);
      usedPlans.add(sp.plan); usedPals.add(sp.palette.name);
    }
    while (chosen.length < 6) {
      const extra = IB.generateSpecies(IB.randomCode(6));
      if (!chosen.some(c => c.code === extra.code)) chosen.push(extra);
    }
    // scale contrast: a tiny bird among the reeds, and often a great one
    const swapIn = (pred) => {
      if (chosen.some(pred)) return;
      const cand = candidates.find(sp => pred(sp) && !chosen.includes(sp));
      if (!cand) return;
      let worst = chosen.length - 1;
      for (let i = chosen.length - 1; i >= 0; i--) {
        if (!pred(chosen[i]) && chosen[i].rarity === 'common') { worst = i; break; }
      }
      chosen[worst] = cand;
    };
    swapIn(sp => sp.sizeCm < 10);
    if (rng.chance(0.5) && !chosen.some(sp => sp.sizeCm >= 55)) {
      const greats = candidates.filter(sp => sp.sizeCm >= 55 && !chosen.includes(sp));
      const nonEmber = greats.filter(sp => sp.plan !== 'emberwing');
      const pick = (nonEmber.length && rng.chance(0.55)) ? rng.pick(nonEmber) : (greats.length ? rng.pick(greats) : null);
      if (pick) {
        let worst = chosen.length - 1;
        for (let i = chosen.length - 1; i >= 0; i--) {
          if (chosen[i].sizeCm < 55 && chosen[i].rarity === 'common' && chosen[i].sizeCm >= 10) { worst = i; break; }
        }
        chosen[worst] = pick;
      }
    }
    // but not a parliament of giants: at most two great birds, one colossal
    const capGreat = (min, max) => {
      let seen = 0;
      for (let i = 0; i < chosen.length; i++) {
        if (chosen[i].sizeCm < min) continue;
        seen++;
        if (seen <= max) continue;
        const repl = candidates.find(sp => sp.sizeCm >= 10 && sp.sizeCm < 45 && !chosen.includes(sp));
        if (repl) chosen[i] = repl;
      }
    };
    capGreat(90, 1);
    capGreat(55, 2);
    if (featuredCode) {
      const featured = IB.generateSpecies(featuredCode);
      const idx = chosen.findIndex(c => c.code === featured.code);
      if (idx >= 0) chosen.splice(idx, 1);
      chosen.unshift(featured);
      chosen.length = 6;
    }
    // one mated pair among the six: they duet, answering each other's phrases
    const entries = chosen.map(sp => ({ sp, mate: false }));
    const pairable = entries.map((e, i) => i).filter(i => entries[i].sp.sizeCm >= 10 && entries[i].sp.sizeCm <= 45);
    const pairIdx = pairable.length ? pairable[Math.floor(rng.f() * pairable.length)] : Math.floor(rng.f() * entries.length);
    entries.splice(pairIdx + 1, 0, { sp: entries[pairIdx].sp, mate: true });
    return entries.slice(0, 7);
  }

  function startExpedition(habitat, seed, featuredCode) {
    state.habitat = habitat;
    state.expeditionSeed = seed;
    state.species = speciesPool(seed, habitat, featuredCode);
    scene.season = state.season;
    scene.setExpedition(habitat, state.species, seed);
    scene.initParticles();
    scene.timeOfDay = HABITAT_TIME[habitat];
    const ts=$('time-select'); if(ts) ts.value = scene.timeOfDay;
    $('expedition-line').textContent =
      `an expedition in ${IB.HABITATS[habitat].label} · ${state.season} · seed ${seed}`;
    document.querySelectorAll('.habitat-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.habitat === habitat));
    if (state.entered && !state.muted) audio.startAmbient(habitat);
    const featured = featuredCode
      ? scene.agents.find(a => a.sp.code === IB.normalizeCode(featuredCode))
      : null;
    if (featured) selectAgent(featured, false);
    else closeCard();
  }

  /* ---------- selection & card ---------- */
  function selectAgent(agent, sing) {
    state.selected = agent;
    scene.selectedCode = agent.sp.code;
    const sp = agent.sp;
    const rarity = IB.RARITY[sp.rarity];
    $('card-rarity').textContent = `${rarity.stars} ${rarity.label}`;
    $('card-rarity').style.color = rarity.colour;
    $('card-name').textContent = sp.commonName;
    $('card-latin').textContent = sp.latin;
    $('card-marks').textContent = 'Field marks: ' + sp.fieldMarks;
    $('card-notes').textContent = sp.notes;
    $('fact-size').textContent = `${sp.sizeCm} cm (${(sp.sizeCm / 2.54).toFixed(sp.sizeCm < 20 ? 1 : 0)} in) · ${sp.sizeClass}`;
    const fw = $('fact-wing'); if (fw) fw.textContent = sp.wingspanCm + ' cm';
    $('fact-temp').textContent = sp.temperament;
    $('fact-home').textContent = IB.HABITATS[sp.homeHabitat].short;
    $('fact-seed').textContent = sp.code;
    drawPortrait(sp);
    updateSketchButton();
    // always open at the portrait, even if the last card was scrolled down
    $('bird-card').scrollTop = 0;
    $('bird-card').classList.add('open');
    if (sing) scene.makeSing(agent, true);
  }
  function closeCard() {
    state.selected = null;
    scene.selectedCode = null;
    $('bird-card').classList.remove('open');
  }
  function drawPortrait(sp) {
    const c = $('portrait');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = 360 * dpr; c.height = 300 * dpr;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // wash + sun disc + branch
    const wash = ctx.createRadialGradient(180, 150, 30, 180, 150, 210);
    wash.addColorStop(0, 'rgba(247,220,170,0.55)');
    wash.addColorStop(1, 'rgba(247,220,170,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 360, 300);
    ctx.fillStyle = 'rgba(240,200,120,0.5)';
    ctx.beginPath(); ctx.arc(268, 74, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4632';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(28, 252);
    ctx.quadraticCurveTo(180, 232, 336, 246);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(238, 240);
    ctx.quadraticCurveTo(268, 214, 298, 206);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,130,80,0.85)';
    const rng = new IB.RNG('portrait-leaves:' + sp.code);
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(rng.range(30, 330), rng.range(214, 258), rng.range(8, 16), rng.range(3.5, 6), rng.range(0, 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(sp.plan === 'emberwing' ? 196 : 168, 240);
    IB.sprite.drawSpriteBird(ctx, sp, sp.plan === 'emberwing' ? 158 : sp.sizeCm >= 70 ? 158 : 168, { crest: 0.9, headTilt: -0.08, phase: 1.3, tailBob: 0.3 });
    ctx.restore();
    // scale bar: 10 cm at portrait scale (bird drawn ~168px per 18cm reference)
    ctx.strokeStyle = 'rgba(90,80,55,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(28, 284); ctx.lineTo(28 + 93, 284); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, 279); ctx.lineTo(28, 289); ctx.moveTo(121, 279); ctx.lineTo(121, 289); ctx.stroke();
    ctx.fillStyle = 'rgba(90,80,55,0.9)'; ctx.font = '11px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('10 cm', 126, 288);
  }
  function updateSketchButton() {
    const btn = $('btn-sketch');
    if (!state.selected) return;
    const has = inJournal(state.selected.sp.code);
    btn.textContent = has ? '✓ In your journal' : '✎ Sketch into journal';
    btn.classList.toggle('done', has);
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* ---------- sharing ---------- */
  function birdLink(code) {
    return location.origin + location.pathname + '#bird=' + code;
  }
  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
    } catch (e) {
      window.prompt('Copy this link:', text);
    }
  }

  /* ---------- journal UI ---------- */
  function renderJournal() {
    const grid = $('journal-grid');
    grid.innerHTML = '';
    $('journal-empty').style.display = state.journal.length ? 'none' : 'block';
    const counts = {};
    for (const e of state.journal) {
      const sp = IB.generateSpecies(e.code);
      counts[sp.rarity] = (counts[sp.rarity] || 0) + 1;
    }
    $('journal-summary').textContent = state.journal.length
      ? `${state.journal.length} species sketched · ` +
        Object.entries(counts).map(([r, n]) => `${n} ${IB.RARITY[r].label.toLowerCase()}`).join(' · ')
      : 'Every bird you sketch will live here.';
    state.journal.slice().reverse().forEach((entry, i) => {
      const sp = IB.generateSpecies(entry.code);
      const rarity = IB.RARITY[sp.rarity];
      const div = document.createElement('div');
      div.className = 'journal-entry';
      div.style.setProperty('--tilt', ((i % 3) - 1) * 0.7 + 'deg');
      const date = entry.foundAt ? new Date(entry.foundAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      div.innerHTML = `
        <canvas width="320" height="230"></canvas>
        <h3></h3>
        <p class="latin"></p>
        <p class="meta"></p>
        <div class="entry-actions">
          <button class="action act-hear">♪ Song</button>
          <button class="action act-share">⧉ Seed</button>
          <button class="action act-card">↓ Card</button>
          <button class="action act-remove" title="Remove from journal">✕</button>
        </div>`;
      div.querySelector('h3').textContent = sp.commonName;
      div.querySelector('.latin').textContent = `${sp.latin} · ${rarity.stars} ${rarity.label}`;
      div.querySelector('.meta').textContent =
        `found in ${IB.HABITATS[entry.habitat] ? IB.HABITATS[entry.habitat].label : 'the wild'}${date ? ' · ' + date : ''} · seed ${sp.code}`;
      const c = div.querySelector('canvas');
      const ctx = c.getContext('2d');
      ctx.strokeStyle = '#5a4632'; ctx.lineCap = 'round'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(16, 196); ctx.quadraticCurveTo(160, 182, 308, 192); ctx.stroke();
      ctx.save(); ctx.translate(150, 188);
      IB.sprite.drawSpriteBird(ctx, sp, 138, { crest: 0.8, headTilt: -0.06, phase: 2.1 });
      ctx.restore();
      div.querySelector('.act-hear').addEventListener('click', () => {
        if (!state.entered) enter(false);
        audio.sing(sp, { gain: 0.95 });
      });
      div.querySelector('.act-share').addEventListener('click', () =>
        copyText(birdLink(sp.code), `Seed link copied — whoever opens it finds the ${sp.commonName}.`));
      div.querySelector('.act-card').addEventListener('click', () => exportCard(sp, entry));
      div.querySelector('.act-remove').addEventListener('click', () => {
        state.journal = state.journal.filter(e => e.code !== sp.code);
        saveJournal(); renderJournal(); updateSketchButton();
        toast(`${sp.commonName} released back into the wild.`);
      });
      grid.appendChild(div);
    });
  }

  function exportCard(sp, entry) {
    const c = document.createElement('canvas');
    c.width = 900; c.height = 1250;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f7f1de'; ctx.fillRect(0, 0, 900, 1250);
    const wash = ctx.createRadialGradient(450, 420, 60, 450, 420, 560);
    wash.addColorStop(0, 'rgba(247,220,170,0.6)');
    wash.addColorStop(1, 'rgba(247,220,170,0)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, 900, 1250);
    ctx.strokeStyle = 'rgba(90,80,55,0.6)'; ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 828, 1178);
    ctx.strokeStyle = 'rgba(90,80,55,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 48, 804, 1154);
    ctx.fillStyle = '#c9862b';
    ctx.font = '700 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('A  F I E L D  G U I D E  T O  I M A G I N A R Y  B I R D S', 450, 112);
    // branch + bird
    ctx.strokeStyle = '#5a4632'; ctx.lineCap = 'round'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(90, 660); ctx.quadraticCurveTo(450, 622, 816, 648); ctx.stroke();
    ctx.save(); ctx.translate(420, 640);
    IB.sprite.drawSpriteBird(ctx, sp, 430, { crest: 0.9, headTilt: -0.08, phase: 1.3 });
    ctx.restore();
    const rarity = IB.RARITY[sp.rarity];
    ctx.fillStyle = rarity.colour;
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText(`${rarity.stars}  ${rarity.label.toUpperCase()}`, 450, 748);
    ctx.fillStyle = '#2e4a3a';
    ctx.font = '700 64px Georgia, serif';
    wrapText(ctx, sp.commonName, 450, 822, 760, 70, 2);
    ctx.fillStyle = '#55604c';
    ctx.font = 'italic 38px Georgia, serif';
    ctx.fillText(sp.latin, 450, 900);
    ctx.fillStyle = '#2c3428';
    ctx.font = '32px Georgia, serif';
    wrapText(ctx, sp.notes, 450, 962, 720, 44, 4);
    ctx.fillStyle = '#7a6a4a';
    ctx.font = 'italic 28px Georgia, serif';
    const date = entry && entry.foundAt ? new Date(entry.foundAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '';
    ctx.fillText(`seed ${sp.code}${date ? ' · sketched ' + date : ''}`, 450, 1172);
    const a = document.createElement('a');
    a.download = sp.commonName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + sp.code + '.png';
    a.href = c.toDataURL('image/png');
    a.click();
    toast('Journal card saved as a PNG.');
  }
  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, maxLines || 99).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
    return Math.min(lines.length, maxLines || 99);
  }

  /* ---------- printable field-guide PDF ---------- */
  function plateCanvas(sp, entry, pageNum, totalPages) {
    const c = document.createElement('canvas');
    c.width = 1240; c.height = 1754; // A4 @150dpi
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f7f1de'; ctx.fillRect(0, 0, 1240, 1754);
    const wash = ctx.createRadialGradient(620, 560, 80, 620, 560, 760);
    wash.addColorStop(0, 'rgba(247,220,170,0.55)');
    wash.addColorStop(1, 'rgba(247,220,170,0)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, 1240, 1754);
    ctx.strokeStyle = 'rgba(90,80,55,0.6)'; ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, 1144, 1658);
    ctx.strokeStyle = 'rgba(90,80,55,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 64, 1112, 1626);
    ctx.textAlign = 'center';
    if (!sp) { // title page
      ctx.fillStyle = '#c9862b';
      ctx.font = '700 34px Georgia, serif';
      ctx.fillText('A  F I E L D  G U I D E  T O', 620, 420);
      ctx.fillStyle = '#2e4a3a';
      ctx.font = '700 118px Georgia, serif';
      ctx.fillText('Imaginary', 620, 560);
      ctx.fillText('Birds', 620, 690);
      ctx.fillStyle = '#55604c';
      ctx.font = 'italic 40px Georgia, serif';
      ctx.fillText('species sketched on expedition,', 620, 800);
      ctx.fillText('none of which exist', 620, 858);
      ctx.font = '34px Georgia, serif';
      ctx.fillStyle = '#7a6a4a';
      ctx.fillText(`${totalPages - 1} species · printed ${new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}`, 620, 1500);
      return c;
    }
    ctx.fillStyle = '#c9862b';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText('A  F I E L D  G U I D E  T O  I M A G I N A R Y  B I R D S', 620, 140);
    ctx.strokeStyle = '#5a4632'; ctx.lineCap = 'round'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(140, 880); ctx.quadraticCurveTo(620, 838, 1104, 868); ctx.stroke();
    ctx.save(); ctx.translate(590, 862);
    IB.sprite.drawSpriteBird(ctx, sp, 560, { crest: 0.9, headTilt: -0.08, phase: 1.3 });
    ctx.restore();
    const rarity = IB.RARITY[sp.rarity];
    ctx.fillStyle = rarity.colour;
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText(`${rarity.stars}  ${rarity.label.toUpperCase()}`, 620, 990);
    ctx.fillStyle = '#2e4a3a';
    ctx.font = '700 76px Georgia, serif';
    wrapText(ctx, sp.commonName, 620, 1080, 980, 84, 2);
    ctx.fillStyle = '#55604c';
    ctx.font = 'italic 44px Georgia, serif';
    ctx.fillText(sp.latin, 620, 1170);
    ctx.fillStyle = '#2c3428';
    ctx.font = '38px Georgia, serif';
    wrapText(ctx, 'Field marks: ' + sp.fieldMarks, 620, 1252, 940, 52, 2);
    wrapText(ctx, sp.notes, 620, 1370, 940, 52, 4);
    ctx.fillStyle = '#7a6a4a';
    ctx.font = 'italic 32px Georgia, serif';
    const date = entry && entry.foundAt ? new Date(entry.foundAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '';
    ctx.fillText(`${sp.sizeCm} cm long · wingspan ${sp.wingspanCm} cm · ${sp.sizeClass}`, 620, 1568);
    ctx.fillText(`seed ${sp.code}${date ? ' · sketched ' + date : ''} · plate ${pageNum} of ${totalPages - 1}`, 620, 1620);
    return c;
  }
  function exportJournalPdf() {
    if (!state.journal.length) { toast('Sketch a bird first — then the guide can be printed.'); return; }
    const entries = state.journal.slice();
    const pages = [{ canvas: plateCanvas(null, null, 0, entries.length + 1) }];
    entries.forEach((entry, i) => {
      pages.push({ canvas: plateCanvas(IB.generateSpecies(entry.code), entry, i + 1, entries.length + 1) });
    });
    const blob = IB.buildPdf(pages, 'A Field Guide to Imaginary Birds — my journal');
    const a = document.createElement('a');
    a.download = 'imaginary-birds-field-guide.pdf';
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('📖 Your field guide is ready to print.');
  }

  /* ---------- entry ---------- */
  function enter(quiet) {
    if (state.entered) return;
    state.entered = true;
    state.muted = !!quiet;
    audio.setMuted(state.muted);
    $('btn-sound').textContent = state.muted ? '🔇' : '🔊';
    $('btn-sound').setAttribute('aria-pressed', String(!state.muted));
    $('entry').classList.add('gone');
    if (!state.muted) {
      audio.ensure();
      audio.startAmbient(state.habitat);
      setTimeout(() => scene.startChorus(12), 650);
    }
  }

  /* ---------- wiring ---------- */
  function buildHabitatNav() {
    const nav = $('habitats');
    for (const key of HABITAT_ORDER) {
      const b = document.createElement('button');
      b.className = 'habitat-btn';
      b.dataset.habitat = key;
      b.textContent = { marsh: '🌾 Reedmarsh', pine: '🌲 Pinewood', alpine: '🏔 High Meadow', shore: '🌊 Shoreline', night: '🌙 Night Garden' }[key];
      b.addEventListener('click', () => {
        if (state.habitat === key) return;
        startExpedition(key, state.expeditionSeed);
        toast(`You wander into ${IB.HABITATS[key].label} — ${IB.HABITATS[key].blurb}.`);
      });
      nav.appendChild(b);
    }
  }

  function parseHash() {
    const hash = location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    return {
      bird: IB.normalizeCode(params.get('bird') || ''),
      expedition: IB.normalizeCode(params.get('expedition') || ''),
      habitat: HABITAT_ORDER.includes(params.get('habitat')) ? params.get('habitat') : null,
    };
  }

  async function init() {
    if (IB.sprite) { try { await IB.sprite.loadAssets(); } catch (e) { /* procedural fallback */ } }
    buildHabitatNav();
    const seasonSel = $('season-select');
    if (seasonSel) seasonSel.value = state.season;
    saveJournal();
    const { bird, expedition, habitat } = parseHash();
    let startHabitat = habitat || 'marsh';
    if (bird) startHabitat = IB.generateSpecies(bird).homeHabitat;
    scene.resize();
    startExpedition(startHabitat, expedition || state.expeditionSeed, bird || null);
    scene.start();
    if (bird) {
      const sp = IB.generateSpecies(bird);
      $('btn-enter').textContent = `Step in and meet the ${sp.commonName} →`;
    }

    window.addEventListener('resize', () => scene.resize());
    $('btn-enter').addEventListener('click', () => enter(false));
    $('btn-enter-quiet').addEventListener('click', () => enter(true));
    $('card-close').addEventListener('click', closeCard);
    $('btn-hear').addEventListener('click', () => {
      if (!state.selected) return;
      if (!state.entered) enter(false);
      scene.makeSing(state.selected, true);
    });
    $('btn-sketch').addEventListener('click', () => {
      if (!state.selected) return;
      const sp = state.selected.sp;
      if (inJournal(sp.code)) { openJournal(); return; }
      state.journal.push({ code: sp.code, habitat: state.habitat, foundAt: new Date().toISOString() });
      saveJournal(); updateSketchButton();
      toast(`✎ The ${sp.commonName} is sketched into your journal.`);
    });
    $('btn-share').addEventListener('click', () => {
      if (!state.selected) return;
      copyText(birdLink(state.selected.sp.code),
        `Seed link copied — whoever opens it finds the ${state.selected.sp.commonName}.`);
    });
    $('btn-chorus').addEventListener('click', () => {
      if (!state.entered) enter(false);
      scene.startChorus(16);
      toast('♪ The whole habitat answers…');
    });
    $('btn-new').addEventListener('click', () => {
      const seed = IB.randomCode(6);
      startExpedition(state.habitat, seed);
      history.replaceState(null, '', '#expedition=' + seed + '&habitat=' + state.habitat);
      toast(`A new expedition begins in ${IB.HABITATS[state.habitat].label} (seed ${seed}).`);
      if (state.entered && !state.muted) setTimeout(() => scene.startChorus(10), 500);
    });
    $('btn-sound').addEventListener('click', () => {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      $('btn-sound').textContent = state.muted ? '🔇' : '🔊';
      $('btn-sound').setAttribute('aria-pressed', String(!state.muted));
      if (!state.muted && state.entered) { audio.ensure(); audio.startAmbient(state.habitat); }
      if (state.muted) audio.stopAmbient();
    });
    $('time-select').addEventListener('change', (e) => { scene.timeOfDay = e.target.value; });
    $('season-select').addEventListener('change', (e) => {
      state.season = e.target.value;
      scene.season = state.season;
      scene.initParticles();
      startExpedition(state.habitat, state.expeditionSeed);
      toast(`The ${IB.HABITATS[state.habitat].label.replace(/^the /, '')} turns to ${state.season}.`);
    });
    $('btn-record').addEventListener('click', async () => {
      const btn = $('btn-record');
      btn.disabled = true;
      btn.textContent = '● Rendering chorus…';
      try {
        const unique = [...new Map(state.species.map(e => [e.sp.code, e.sp])).values()];
        const blob = await audio.renderChorusWav(unique, 24);
        if (!blob) throw new Error('no offline audio');
        const a = document.createElement('a');
        a.download = `dawn-chorus-${state.habitat}-${state.expeditionSeed}.wav`;
        a.href = URL.createObjectURL(blob);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast('♪ Dawn chorus saved as a WAV.');
      } catch (e) {
        toast('This browser could not render the chorus.');
      } finally {
        btn.disabled = false;
        btn.textContent = '● Record chorus';
      }
    });
    $('btn-pdf').addEventListener('click', exportJournalPdf);
    $('btn-journal').addEventListener('click', openJournal);
    $('journal-close').addEventListener('click', closeJournal);
    $('journal').addEventListener('click', (e) => { if (e.target === $('journal')) closeJournal(); });

    const canvas = $('scene');
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const agent = scene.pick(e.clientX - rect.left, e.clientY - rect.top);
      scene.hoverCode = agent ? agent.sp.code : null;
      canvas.style.cursor = agent ? 'pointer' : 'default';
    });
    canvas.addEventListener('click', (e) => {
      if (!state.entered) return;
      const rect = canvas.getBoundingClientRect();
      const agent = scene.pick(e.clientX - rect.left, e.clientY - rect.top);
      if (agent) selectAgent(agent, true);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeJournal(); closeCard(); }
      if (!state.entered && (e.key === 'Enter' || e.key === ' ')) { enter(false); return; }
      if (!state.entered) return;
      const agents = scene.agents;
      const idx = state.selected ? agents.indexOf(state.selected) : -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const next = agents[(idx + (e.key === 'ArrowRight' ? 1 : -1) + agents.length) % agents.length];
        selectAgent(next, false);
      } else if (e.key === 'Enter' && state.selected) scene.makeSing(state.selected, true);
      else if (e.key.toLowerCase() === 'j') openJournal();
      else if (e.key.toLowerCase() === 'c') { scene.startChorus(16); }
      else if (e.key.toLowerCase() === 'm') $('btn-sound').click();
      else if (/^[1-5]$/.test(e.key)) startExpedition(HABITAT_ORDER[+e.key - 1], state.expeditionSeed);
    });
    window.addEventListener('hashchange', () => {
      const { bird: b, expedition: ex, habitat: h } = parseHash();
      if (b) startExpedition(IB.generateSpecies(b).homeHabitat, state.expeditionSeed, b);
      else if (ex) startExpedition(h || state.habitat, ex);
    });
  }
  function openJournal() { renderJournal(); $('journal').hidden = false; }
  function closeJournal() { $('journal').hidden = true; }

  // small handle for curious naturalists (and automated checks)
  window.__imaginaryBirds = { state, scene, audio, generateSpecies: IB.generateSpecies, selectAgent, renderJournal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
