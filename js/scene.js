/* The living diorama: habitats, perches, weather-light, particles, and the
   birds themselves hopping, preening, fluttering and singing. */
(function () {
  'use strict';
  const IB = window.IB;
  const { shift, hsl } = IB.colour;

  const HABITAT_ART = {
    marsh: {
      sky: ['#f9dcb0', '#f4b183', '#d98a94', '#8d7aa8'], sun: [0.72, 0.34], sunColour: '#fff3d6',
      far: '#b08ca8', mid: '#7a7588', ground: '#3e5a52', water: '#7d8fa8', waterHi: '#f7c98b',
      particle: 'mist', perchKind: 'reed',
      perches: [[0.16, 0.62, 1.0], [0.30, 0.55, 0.9], [0.46, 0.66, 1.1], [0.62, 0.52, 0.85], [0.76, 0.63, 1.0], [0.88, 0.56, 0.8], [0.38, 0.76, 1.15]],
    },
    pine: {
      sky: ['#cfe3c0', '#9db98a', '#5d7d5a', '#33513c'], sun: [0.24, 0.16], sunColour: '#fff8dc',
      far: '#4a6b4e', mid: '#33513c', ground: '#243d2a', water: null, waterHi: null,
      particle: 'pollen', perchKind: 'branch',
      perches: [[0.14, 0.48, 0.95], [0.30, 0.62, 1.05], [0.47, 0.44, 0.85], [0.61, 0.60, 1.1], [0.76, 0.46, 0.9], [0.88, 0.64, 1.0], [0.40, 0.78, 1.15]],
    },
    alpine: {
      sky: ['#bfe3f2', '#8ec8e8', '#6aa8d8', '#4a7fb8'], sun: [0.82, 0.14], sunColour: '#ffffff',
      far: '#7d94b8', mid: '#5d7d6a', ground: '#6a9e5a', water: null, waterHi: null,
      particle: 'petals', perchKind: 'shrub',
      perches: [[0.15, 0.66, 1.0], [0.31, 0.58, 0.9], [0.47, 0.70, 1.1], [0.63, 0.56, 0.85], [0.77, 0.67, 1.0], [0.89, 0.60, 0.8], [0.55, 0.80, 1.15]],
    },
    shore: {
      sky: ['#f2b8a0', '#e88a7d', '#b86a8a', '#5d5a8e'], sun: [0.30, 0.40], sunColour: '#ffe9c9',
      far: '#7d6a9e', mid: '#5d6a8e', ground: '#e3c9a3', water: '#6a8aa8', waterHi: '#f2b8a0',
      particle: 'spray', perchKind: 'post',
      perches: [[0.15, 0.60, 1.0], [0.30, 0.70, 1.05], [0.46, 0.56, 0.85], [0.62, 0.68, 1.1], [0.77, 0.58, 0.9], [0.88, 0.72, 1.0], [0.38, 0.82, 1.15]],
    },
    night: {
      sky: ['#1d2440', '#232c52', '#2e3866', '#1a2038'], sun: [0.80, 0.16], sunColour: '#f4ecd8',
      far: '#232c47', mid: '#1c2740', ground: '#16213a', water: null, waterHi: null,
      particle: 'fireflies', perchKind: 'branch',
      perches: [[0.15, 0.52, 0.95], [0.31, 0.64, 1.05], [0.47, 0.48, 0.85], [0.62, 0.62, 1.1], [0.77, 0.50, 0.9], [0.89, 0.66, 1.0], [0.42, 0.79, 1.15]],
    },
  };
  IB.HABITAT_ART = HABITAT_ART;

  const TIME_TINTS = {
    dawn: 'rgba(247,160,90,0.10)', day: 'rgba(255,255,240,0.00)',
    dusk: 'rgba(216,110,80,0.16)', night: 'rgba(24,32,72,0.34)',
  };

  class Scene {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts || {};
      this.agents = [];
      this.particles = [];
      this.notes = [];
      this.flyers = [];
      this.habitat = 'marsh';
      this.timeOfDay = 'dawn';
      this.seed = 'EXPEDITION';
      this.selectedCode = null;
      this.hoverCode = null;
      this.reducedMotion = false;
      this.running = false;
      this.lastT = 0;
      this.elapsed = 0;
      this.chorusUntil = 0;
      this.w = 0; this.h = 0; this.dpr = 1;
      this.bg = document.createElement('canvas');
      this.fg = document.createElement('canvas');
    }

    setExpedition(habitat, speciesList, seed) {
      this.habitat = habitat;
      this.seed = seed;
      const art = HABITAT_ART[habitat];
      const rng = new IB.RNG('scene:' + seed + ':' + habitat);
      const perchOrder = rng.shuffle(art.perches.map((_, i) => i));
      this.agents = speciesList.map((sp, i) => ({
        sp, perch: perchOrder[i % perchOrder.length],
        x: 0, y: 0, facing: rng.chance(0.5) ? 1 : -1,
        state: 'idle', stateT: rng.range(0.5, 3), phase: rng.range(0, 10),
        headTilt: 0, headTarget: 0, tailBob: 0, sing: 0, wing: 0, hopY: 0,
        from: null, to: null, moveT: 0, blinkT: rng.range(1, 5), blink: 0,
        crest: 0, scaleJitter: rng.range(0.92, 1.08),
      }));
      this.notes = []; this.flyers = [];
      this.initParticles();
      this.renderBackdrop();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.dpr = Math.min(1.75, window.devicePixelRatio || 1);
      this.w = Math.max(320, rect.width);
      this.h = Math.max(320, rect.height);
      for (const c of [this.canvas, this.bg, this.fg]) {
        c.width = this.w * this.dpr; c.height = this.h * this.dpr;
      }
      this.canvas.style.width = this.w + 'px';
      this.canvas.style.height = this.h + 'px';
      this.initParticles();
      this.renderBackdrop();
    }

    initParticles() {
      const art = HABITAT_ART[this.habitat];
      const rng = new IB.RNG('particles:' + this.seed + this.habitat);
      const count = this.reducedMotion ? 14 : Math.min(90, Math.round(this.w / 14));
      this.particles = [];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: rng.f(), y: rng.f(), r: rng.range(0.8, 2.6),
          vx: rng.range(-0.006, 0.006), vy: rng.range(-0.004, 0.004),
          ph: rng.range(0, Math.PI * 2), kind: art.particle,
        });
      }
    }

    /* ---------- backdrop painting ---------- */
    renderBackdrop() {
      if (!this.w) return;
      const art = HABITAT_ART[this.habitat];
      const rng = new IB.RNG('backdrop:' + this.seed + ':' + this.habitat);
      const ctx = this.bg.getContext('2d');
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const W = this.w, H = this.h;
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      art.sky.forEach((c, i) => sky.addColorStop(i / (art.sky.length - 1), c));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      // stars (night habitat always; others faint)
      if (this.habitat === 'night') {
        for (let i = 0; i < 190; i++) {
          const x = rng.f() * W, y = rng.f() * H * 0.62, r = rng.range(0.5, 1.7);
          ctx.fillStyle = `rgba(255,250,230,${rng.range(0.35, 0.95)})`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      // sun / moon with halo
      const [sx, sy] = [art.sun[0] * W, art.sun[1] * H];
      const sunR = Math.min(W, H) * (this.habitat === 'night' ? 0.045 : 0.062);
      const halo = ctx.createRadialGradient(sx, sy, sunR * 0.4, sx, sy, sunR * 6);
      halo.addColorStop(0, this.habitat === 'night' ? 'rgba(244,236,216,0.35)' : 'rgba(255,240,200,0.55)');
      halo.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sx - sunR * 6, sy - sunR * 6, sunR * 12, sunR * 12);
      ctx.fillStyle = art.sunColour;
      ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.fill();
      if (this.habitat === 'night') { // crescent shadow + craters
        ctx.fillStyle = 'rgba(190,185,170,0.35)';
        for (const [ox, oy, orr] of [[-0.3, 0.1, 0.18], [0.25, -0.3, 0.13], [0.1, 0.35, 0.1]]) {
          ctx.beginPath(); ctx.arc(sx + ox * sunR, sy + oy * sunR, orr * sunR, 0, Math.PI * 2); ctx.fill();
        }
      }
      // clouds
      ctx.fillStyle = this.habitat === 'night' ? 'rgba(60,70,110,0.28)' : 'rgba(255,248,238,0.34)';
      for (let i = 0; i < 7; i++) {
        const cx = rng.f() * W, cy = rng.range(0.04, 0.30) * H, cw = rng.range(55, 140);
        for (let j = 0; j < 5; j++) {
          ctx.beginPath();
          ctx.ellipse(cx + (j - 2) * cw * 0.22, cy + Math.sin(j * 1.7) * 5, cw * rng.range(0.20, 0.30), cw * 0.075, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const horizon = H * (this.habitat === 'shore' ? 0.52 : this.habitat === 'marsh' ? 0.58 : 0.62);
      // far layer
      if (this.habitat === 'alpine') this.paintPeaks(ctx, rng, horizon, art.far);
      else if (this.habitat === 'pine' || this.habitat === 'night') this.paintTreeline(ctx, rng, horizon, art.far, 0.16);
      else this.paintHills(ctx, rng, horizon, art.far, 0.10);
      // mid layer
      if (this.habitat === 'pine') this.paintPines(ctx, rng, horizon + H * 0.10, art.mid, 1);
      else if (this.habitat === 'night') this.paintTreeline(ctx, rng, horizon + H * 0.08, art.mid, 0.22);
      else if (this.habitat === 'alpine') this.paintHills(ctx, rng, horizon + H * 0.12, art.mid, 0.08);
      else this.paintTreeline(ctx, rng, horizon + H * 0.05, art.mid, 0.065);

      // ground / water
      const groundY = H * (this.habitat === 'marsh' ? 0.70 : this.habitat === 'shore' ? 0.66 : 0.74);
      if (art.water) {
        const wg = ctx.createLinearGradient(0, groundY, 0, H);
        wg.addColorStop(0, shift(art.water, 0, 0, 8));
        wg.addColorStop(1, shift(art.water, 0, 6, -16));
        ctx.fillStyle = wg;
        ctx.fillRect(0, groundY, W, H - groundY);
        // sun glitter path
        ctx.fillStyle = art.waterHi;
        for (let i = 0; i < 60; i++) {
          const y = groundY + rng.f() * (H - groundY);
          const spread = 20 + (y - groundY) * 0.55;
          const x = sx + rng.range(-spread, spread);
          ctx.globalAlpha = rng.range(0.10, 0.4);
          ctx.fillRect(x, y, rng.range(8, 42), 1.8);
        }
        ctx.globalAlpha = 1;
        if (this.habitat === 'shore') { // sand foreground
          ctx.fillStyle = art.ground;
          ctx.beginPath();
          ctx.moveTo(0, H * 0.86);
          ctx.quadraticCurveTo(W * 0.5, H * 0.80, W, H * 0.88);
          ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.moveTo(0, H * 0.855);
          ctx.quadraticCurveTo(W * 0.5, H * 0.795, W, H * 0.875);
          ctx.quadraticCurveTo(W * 0.5, H * 0.825, 0, H * 0.885);
          ctx.closePath(); ctx.fill();
        }
      } else {
        const gg = ctx.createLinearGradient(0, groundY, 0, H);
        gg.addColorStop(0, shift(art.ground, 0, 0, 7));
        gg.addColorStop(1, shift(art.ground, 0, 4, -12));
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.moveTo(0, groundY + H * 0.03);
        ctx.quadraticCurveTo(W * 0.35, groundY - H * 0.035, W * 0.62, groundY + H * 0.015);
        ctx.quadraticCurveTo(W * 0.85, groundY + H * 0.05, W, groundY + H * 0.02);
        ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        if (this.habitat === 'alpine') this.paintFlowers(ctx, rng, groundY, W, H);
        if (this.habitat === 'pine') this.paintFerns(ctx, rng, groundY, W, H, '#2c4a32');
        if (this.habitat === 'night') {
          this.paintFerns(ctx, rng, groundY, W, H, '#1c2c4a');
          this.paintFlowers(ctx, rng, groundY, W, H, true);
        }
      }

      // perches (drawn into bg so birds sit on them)
      for (const [px, py] of art.perches) this.paintPerch(ctx, rng, px * W, py * H, art.perchKind);

      // foreground silhouettes (drawn over birds for depth)
      const fg = this.fg.getContext('2d');
      fg.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      fg.clearRect(0, 0, W, H);
      this.paintForeground(fg, rng, W, H);
    }

    paintHills(ctx, rng, baseY, colour, amp) {
      const W = this.w, H = this.h;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const x = (W / n) * i;
        const y = baseY - Math.abs(Math.sin(i * 1.9 + rng.f())) * H * amp - rng.f() * H * 0.03;
        if (i === 0) ctx.lineTo(x, y);
        else ctx.quadraticCurveTo(x - W / n / 2, y - H * amp * 0.5, x, y);
      }
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    }
    paintPeaks(ctx, rng, baseY, colour) {
      const W = this.w, H = this.h;
      const peaks = [];
      for (let i = 0; i < 6; i++) peaks.push([rng.range(0, 1) * W, baseY - rng.range(0.16, 0.34) * H, rng.range(0.16, 0.3) * W]);
      peaks.sort((a, b) => a[0] - b[0]);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-40, baseY);
      for (const [x, y, w] of peaks) { ctx.lineTo(x - w / 2, baseY); ctx.lineTo(x, y); ctx.lineTo(x + w / 2, baseY); }
      ctx.lineTo(W + 40, baseY); ctx.lineTo(W + 40, H); ctx.lineTo(-40, H); ctx.closePath(); ctx.fill();
      // snow caps
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [x, y, w] of peaks) {
        const capH = (baseY - y) * 0.26, capW = w * 0.115;
        ctx.beginPath();
        ctx.moveTo(x - capW, y + capH);
        ctx.lineTo(x, y); ctx.lineTo(x + capW, y + capH);
        ctx.lineTo(x + capW * 0.45, y + capH * 0.78);
        ctx.lineTo(x, y + capH * 1.05);
        ctx.lineTo(x - capW * 0.45, y + capH * 0.78);
        ctx.closePath(); ctx.fill();
      }
    }
    paintTreeline(ctx, rng, baseY, colour, heightFrac) {
      const W = this.w, H = this.h;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      let x = -20;
      while (x < W + 20) {
        const tw = rng.range(34, 84), th = H * heightFrac * rng.range(0.6, 1.2);
        ctx.quadraticCurveTo(x + tw * 0.5, baseY - th * 1.25, x + tw, baseY - th * rng.range(0.35, 0.6));
        x += tw * rng.range(0.62, 0.92);
      }
      ctx.lineTo(W, baseY); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    }
    paintPines(ctx, rng, baseY, colour, scale) {
      const W = this.w, H = this.h;
      for (let i = 0; i < 15; i++) {
        const x = rng.f() * W, hgt = H * rng.range(0.34, 0.56) * scale;
        const wdt = hgt * 0.30;
        ctx.fillStyle = '#3a2c20';
        ctx.fillRect(x - 3.5, baseY - hgt * 0.30, 7, hgt * 0.32);
        for (let tier = 0; tier < 6; tier++) {
          const ty = baseY - hgt * (0.10 + tier * 0.145);
          const tw = wdt * (1 - tier * 0.135);
          ctx.fillStyle = shift(colour, 0, 0, rng.range(-5, 6) + tier * 1.2);
          ctx.beginPath();
          ctx.moveTo(x - tw / 2, ty + hgt * 0.035);
          ctx.quadraticCurveTo(x - tw * 0.28, ty - hgt * 0.10, x, ty - hgt * 0.20);
          ctx.quadraticCurveTo(x + tw * 0.28, ty - hgt * 0.10, x + tw / 2, ty + hgt * 0.035);
          ctx.quadraticCurveTo(x + tw * 0.22, ty + hgt * 0.005, x, ty + hgt * 0.045);
          ctx.quadraticCurveTo(x - tw * 0.22, ty + hgt * 0.005, x - tw / 2, ty + hgt * 0.035);
          ctx.fill();
        }
      }
    }
    paintFlowers(ctx, rng, groundY, W, H, pale) {
      const cols = pale ? ['#e8e4f2', '#f2d9e8', '#d9e8f2', '#f2ecd9'] : ['#e4572e', '#f2c94c', '#e88ab8', '#ffffff', '#8a6fc9', '#e63d5e'];
      for (let i = 0; i < 260; i++) {
        const x = rng.f() * W;
        const y = groundY + Math.pow(rng.f(), 0.7) * (H - groundY) * 0.96;
        const r = 1 + ((y - groundY) / (H - groundY)) * 3.2;
        ctx.strokeStyle = pale ? 'rgba(90,110,90,0.7)' : 'rgba(60,110,60,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y + r * 2.2); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = rng.pick(cols);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f7d54d';
        ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    paintFerns(ctx, rng, groundY, W, H, colour) {
      ctx.strokeStyle = colour;
      ctx.lineCap = 'round';
      for (let i = 0; i < 70; i++) {
        const x = rng.f() * W;
        const y = groundY + Math.pow(rng.f(), 0.8) * (H - groundY);
        const s = 8 + ((y - groundY) / (H - groundY)) * 30;
        ctx.lineWidth = Math.max(1, s * 0.05);
        for (let f = -2; f <= 2; f++) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + f * s * 0.32, y - s * 0.75, x + f * s * 0.55, y - s * (0.75 - Math.abs(f) * 0.13));
          ctx.stroke();
        }
      }
    }
    paintPerch(ctx, rng, x, y, kind) {
      ctx.save();
      ctx.lineCap = 'round';
      if (kind === 'reed') {
        ctx.strokeStyle = '#55755c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x - 64, y + 7);
        ctx.quadraticCurveTo(x, y - 3, x + 64, y + 5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(140,175,130,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 64, y + 5);
        ctx.quadraticCurveTo(x, y - 5, x + 64, y + 3);
        ctx.stroke();
        for (let i = -2; i <= 2; i++) {
          const rx = x + i * 9 + rng.range(-3, 3);
          ctx.strokeStyle = i === 0 ? '#4a6b52' : 'rgba(74,107,82,0.75)';
          ctx.lineWidth = i === 0 ? 4.5 : 3;
          ctx.beginPath();
          ctx.moveTo(rx, this.h);
          ctx.quadraticCurveTo(rx + rng.range(-8, 8), (y + this.h) / 2, rx + (i === 0 ? 0 : i * 4), y + (i === 0 ? 2 : rng.range(6, 40)));
          ctx.stroke();
          if (i !== 0 && rng.chance(0.55)) { // cat-tail head on its own stem
            const hx2 = rx + i * 4, hy2 = y + rng.range(-34, -12);
            ctx.strokeStyle = 'rgba(74,107,82,0.8)';
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(hx2, hy2 + 16); ctx.lineTo(hx2, y + 46); ctx.stroke();
            ctx.fillStyle = '#6b4a33';
            ctx.beginPath();
            ctx.ellipse(hx2, hy2, 3.6, 12, i * 0.06, 0, Math.PI * 2);
            ctx.fill();
          }
          // leaf blade
          ctx.strokeStyle = 'rgba(90,130,90,0.8)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(rx, y + 60);
          ctx.quadraticCurveTo(rx + (i >= 0 ? 26 : -26), y + 26, rx + (i >= 0 ? 40 : -40), y + 52);
          ctx.stroke();
        }
      } else if (kind === 'branch') {
        const dir = x < this.w / 2 ? 1 : -1;
        // trunk the branch grows from
        ctx.fillStyle = this.habitat === 'night' ? '#10182c' : '#3d2f22';
        const trunkX = x - dir * 138;
        ctx.beginPath();
        ctx.moveTo(trunkX - 17, this.h);
        ctx.quadraticCurveTo(trunkX - 8, y + 90, trunkX - 5, y + 24);
        ctx.lineTo(trunkX + 9, y + 28);
        ctx.quadraticCurveTo(trunkX + 10, y + 130, trunkX + 19, this.h);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,14,8,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(trunkX - 8 + i * 7, this.h);
          ctx.quadraticCurveTo(trunkX - 4 + i * 6, y + 110, trunkX - 2 + i * 5, y + 34);
          ctx.stroke();
        }
        ctx.strokeStyle = this.habitat === 'night' ? '#141d33' : '#4a3a2c';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(x - dir * 130, y + 34);
        ctx.quadraticCurveTo(x - dir * 40, y + 8, x + dir * 52, y - 2);
        ctx.stroke();
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(x - dir * 30, y + 12);
        ctx.quadraticCurveTo(x + dir * 6, y - 22, x + dir * 34, y - 40);
        ctx.stroke();
        // leaves / needles
        const leafCol = this.habitat === 'night' ? 'rgba(38,54,84,0.9)' : 'rgba(70,110,70,0.9)';
        ctx.fillStyle = leafCol;
        for (let i = 0; i < 16; i++) {
          const lx = x + rng.range(-90, 60) * dir, ly = y + rng.range(-34, 16);
          ctx.beginPath();
          ctx.ellipse(lx, ly, rng.range(7, 15), rng.range(3.5, 6), rng.range(0, 3), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'shrub') {
        // rocky outcrop the shrub grows from, down to the meadow
        ctx.fillStyle = '#7d8a96';
        ctx.beginPath();
        ctx.moveTo(x - 34, this.h);
        ctx.quadraticCurveTo(x - 30, y + 40, x - 16, y + 16);
        ctx.lineTo(x + 20, y + 14);
        ctx.quadraticCurveTo(x + 34, y + 60, x + 38, this.h);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 16); ctx.lineTo(x + 2, y + 14); ctx.lineTo(x - 6, this.h); ctx.lineTo(x - 26, this.h);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4a7d4e';
        for (let i = 0; i < 12; i++) {
          ctx.beginPath();
          ctx.ellipse(x + rng.range(-38, 38), y + rng.range(2, 30), rng.range(16, 30), rng.range(10, 18), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.arc(x + rng.range(-36, 36), y + rng.range(-2, 22), rng.range(1.6, 3), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#5a4632';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x - 30, y + 3); ctx.quadraticCurveTo(x, y - 3, x + 30, y + 2); ctx.stroke();
      } else if (kind === 'post') {
        ctx.fillStyle = '#7a6248';
        ctx.fillRect(x - 6, y, 12, this.h - y);
        ctx.fillStyle = '#8f7455';
        ctx.fillRect(x - 6, y, 5, this.h - y);
        ctx.strokeStyle = 'rgba(60,45,30,0.55)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(x - 4 + i * 3, y + 8);
          ctx.lineTo(x - 4 + i * 3 + rng.range(-2, 2), this.h);
          ctx.stroke();
        }
        ctx.fillStyle = '#6b543d';
        ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3.4, 0, 0, Math.PI * 2); ctx.fill();
        // rope
        ctx.strokeStyle = 'rgba(120,100,75,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 26);
        ctx.quadraticCurveTo(x, y + 34, x + 6, y + 26);
        ctx.stroke();
      }
      ctx.restore();
    }
    paintForeground(ctx, rng, W, H) {
      const dark = { marsh: 'rgba(38,58,50,0.92)', pine: 'rgba(22,38,26,0.94)', alpine: 'rgba(52,92,52,0.9)', shore: 'rgba(90,74,58,0.9)', night: 'rgba(12,18,36,0.95)' }[this.habitat];
      ctx.fillStyle = dark;
      ctx.strokeStyle = dark;
      ctx.lineCap = 'round';
      // bottom corner grasses / reeds
      for (const side of [0, 1]) {
        for (let i = 0; i < 26; i++) {
          const x = side ? W - rng.f() * W * 0.16 : rng.f() * W * 0.16;
          const hgt = H * rng.range(0.10, 0.30);
          ctx.lineWidth = rng.range(2.5, 5);
          ctx.beginPath();
          ctx.moveTo(x, H + 4);
          ctx.quadraticCurveTo(x + rng.range(-14, 14), H - hgt * 0.6, x + rng.range(-30, 30), H - hgt);
          ctx.stroke();
        }
      }
      // top corner leaves
      if (this.habitat === 'pine' || this.habitat === 'night') {
        for (const side of [0, 1]) {
          for (let i = 0; i < 22; i++) {
            const x = side ? W - rng.f() * W * 0.20 : rng.f() * W * 0.20;
            const y = rng.f() * H * 0.14;
            ctx.beginPath();
            ctx.ellipse(x, y, rng.range(14, 34), rng.range(6, 12), rng.range(0, 3), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // vignette
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(20,16,10,0)');
      vg.addColorStop(1, 'rgba(20,16,10,0.30)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    /* ---------- agents ---------- */
    perchPos(i) {
      const [px, py, ps] = HABITAT_ART[this.habitat].perches[i];
      return { x: px * this.w, y: py * this.h, scale: ps };
    }
    birdSize(agent) {
      const base = Math.min(this.w, this.h) * 0.128;
      const sizeFactor = Math.max(0.74, Math.min(1.30, agent.sp.sizeCm / 17));
      return base * sizeFactor * agent.scaleJitter * (agent.perchScale || 1);
    }
    startChorus(seconds) {
      this.chorusUntil = this.elapsed + (seconds || 14);
      for (const a of this.agents) {
        if (a.state === 'idle') { a.state = 'sing'; a.stateT = 0.2 + Math.random() * 2.4; a.chorusSing = true; }
      }
    }
    makeSing(agent, audible) {
      agent.state = 'sing';
      agent.stateT = 2.6;
      agent.audible = !!audible;
      if (this.opts.onSing) this.opts.onSing(agent, audible);
      for (let i = 0; i < 5; i++) {
        this.notes.push({
          x: agent.x + agent.facing * this.birdSize(agent) * 0.55,
          y: agent.y - this.birdSize(agent) * 0.95,
          vx: agent.facing * (6 + Math.random() * 14), vy: -22 - Math.random() * 20,
          t: -i * 0.28, glyph: ['♪', '♫', '♩'][Math.floor(Math.random() * 3)],
          colour: agent.sp.palette.accent,
        });
      }
    }
    updateAgent(a, dt) {
      a.phase += dt;
      a.stateT -= dt;
      a.blinkT -= dt;
      if (a.blinkT < 0) { a.blinkT = 1.6 + Math.random() * 4; a.blink = 1; }
      a.blink = Math.max(0, a.blink - dt * 7);
      a.headTilt += (a.headTarget - a.headTilt) * Math.min(1, dt * 7);
      a.tailBob = Math.sin(a.phase * 2.2) * 0.4 + (a.state === 'sing' ? Math.sin(a.phase * 9) * 0.5 : 0);
      a.crest += (((a.state === 'sing' || this.selectedCode === a.sp.code) ? 1 : 0.25) - a.crest) * dt * 3;

      const pos = this.perchPos(a.perch);
      a.perchScale = pos.scale;

      switch (a.state) {
        case 'idle': {
          a.x = pos.x; a.y = pos.y; a.wing = Math.max(0, a.wing - dt * 6);
          a.sing = Math.max(0, a.sing - dt * 5); a.hopY = 0;
          if (Math.random() < dt * 0.35) a.headTarget = (Math.random() - 0.5) * 0.85;
          if (a.stateT <= 0) {
            const inChorus = this.elapsed < this.chorusUntil;
            const roll = Math.random();
            if (inChorus && roll < 0.62) this.makeSing(a, true);
            else if (roll < 0.16) this.makeSing(a, Math.random() < 0.4);
            else if (roll < 0.38) { a.state = 'preen'; a.stateT = 1.6 + Math.random() * 1.8; }
            else if (roll < 0.52 && !this.reducedMotion) { a.state = 'hop'; a.stateT = 0.42; a.hopDir = Math.random() < 0.5 ? -1 : 1; }
            else if (roll < 0.66 && !this.reducedMotion) this.startFlutter(a);
            else { a.stateT = 1.2 + Math.random() * 3.2; if (Math.random() < 0.4) a.facing *= -1; }
          }
          break;
        }
        case 'preen': {
          a.x = pos.x; a.y = pos.y;
          a.headDown = Math.min(1, (a.headDown || 0) + dt * 3.2) * (a.stateT < 0.4 ? Math.max(0, a.stateT / 0.4) : 1);
          a.wing = 0.12 + Math.sin(a.phase * 7) * 0.05;
          if (a.stateT <= 0) { a.state = 'idle'; a.stateT = 1 + Math.random() * 2.5; a.headDown = 0; }
          break;
        }
        case 'hop': {
          const t = 1 - Math.max(0, a.stateT) / 0.42;
          a.hopY = Math.sin(t * Math.PI) * this.birdSize(a) * 0.16;
          a.x = pos.x + a.hopDir * Math.sin(t * Math.PI * 0.5) * this.birdSize(a) * 0.14;
          a.y = pos.y;
          a.wing = Math.sin(t * Math.PI) * 0.35;
          if (a.stateT <= 0) { a.state = 'idle'; a.stateT = 0.8 + Math.random() * 2.4; a.hopY = 0; }
          break;
        }
        case 'sing': {
          a.x = pos.x; a.y = pos.y;
          a.sing = Math.min(1, (a.sing || 0) + dt * 6) * (0.72 + Math.sin(a.phase * 11) * 0.28);
          a.headTarget = -0.22 + Math.sin(a.phase * 3.1) * 0.1;
          a.crest = Math.min(1, a.crest + dt * 2);
          if (a.stateT <= 0) {
            a.state = 'idle';
            a.stateT = this.elapsed < this.chorusUntil ? 0.4 + Math.random() * 1.6 : 1.4 + Math.random() * 3;
            a.sing = 0;
          }
          break;
        }
        case 'flutter': {
          a.moveT += dt / a.moveDur;
          const t = Math.min(1, a.moveT);
          const ease = t * t * (3 - 2 * t);
          a.x = a.from.x + (a.to.x - a.from.x) * ease;
          a.y = a.from.y + (a.to.y - a.from.y) * ease - Math.sin(t * Math.PI) * this.h * 0.13;
          a.wing = 0.55 + Math.sin(a.phase * 34) * 0.45;
          a.facing = a.to.x >= a.from.x ? 1 : -1;
          if (t >= 1) {
            a.perch = a.toPerch; a.state = 'idle'; a.stateT = 1 + Math.random() * 2.5; a.wing = 0;
            const p = this.perchPos(a.perch); a.x = p.x; a.y = p.y;
          }
          break;
        }
      }
    }
    startFlutter(a) {
      const occupied = new Set(this.agents.map(o => o.perch));
      const art = HABITAT_ART[this.habitat];
      const free = art.perches.map((_, i) => i).filter(i => !occupied.has(i));
      if (!free.length) { a.stateT = 1.5; return; }
      const target = free[Math.floor(Math.random() * free.length)];
      a.from = { x: a.x, y: a.y };
      a.to = this.perchPos(target);
      a.toPerch = target;
      a.moveT = 0;
      a.moveDur = 0.9 + Math.random() * 0.7;
      a.state = 'flutter';
    }

    pick(x, y) {
      let best = null, bestD = 1e9;
      for (const a of this.agents) {
        const size = this.birdSize(a);
        const cx = a.x + a.facing * size * 0.08, cy = a.y - size * 0.52;
        const d = Math.hypot(x - cx, y - cy);
        if (d < size * 0.62 && d < bestD) { best = a; bestD = d; }
      }
      return best;
    }

    /* ---------- frame ---------- */
    start() {
      if (this.running) return;
      this.running = true;
      this.lastT = performance.now();
      const frame = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - this.lastT) / 1000);
        this.lastT = now;
        this.elapsed += dt;
        this.update(dt);
        this.draw();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
    stop() { this.running = false; }

    update(dt) {
      for (const a of this.agents) this.updateAgent(a, dt);
      // particles
      for (const p of this.particles) {
        p.ph += dt * (p.kind === 'fireflies' ? 1.6 : 0.7);
        p.x += (p.vx + Math.sin(p.ph) * 0.004) * dt * 8;
        p.y += (p.vy + Math.cos(p.ph * 0.8) * 0.003) * dt * 8;
        if (p.kind === 'petals') { p.y += dt * 0.016; p.x += Math.sin(p.ph * 2) * dt * 0.01; }
        if (p.kind === 'mist') { p.x += dt * 0.008; }
        if (p.x < -0.05) p.x = 1.05; if (p.x > 1.05) p.x = -0.05;
        if (p.y < -0.05) p.y = 1.02; if (p.y > 1.05) p.y = -0.02;
      }
      // song notes
      for (const n of this.notes) {
        n.t += dt;
        if (n.t > 0) { n.x += n.vx * dt; n.y += n.vy * dt; n.vy -= 6 * dt; }
      }
      this.notes = this.notes.filter(n => n.t < 2.1);
      // distant flyers
      if (!this.reducedMotion && Math.random() < dt * 0.05 && this.flyers.length < 2) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        this.flyers.push({
          x: dir > 0 ? -40 : this.w + 40, y: this.h * (0.12 + Math.random() * 0.2),
          vx: dir * (36 + Math.random() * 30), ph: Math.random() * 9, s: 9 + Math.random() * 10,
          n: 2 + Math.floor(Math.random() * 4),
        });
      }
      for (const f of this.flyers) { f.x += f.vx * dt; f.y += Math.sin(this.elapsed * 1.4 + f.ph) * 9 * dt; }
      this.flyers = this.flyers.filter(f => f.x > -90 && f.x < this.w + 90);
    }

    draw() {
      const ctx = this.ctx, W = this.w, H = this.h;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.drawImage(this.bg, 0, 0, W, H);

      // animated water shimmer
      const art = HABITAT_ART[this.habitat];
      if (art.water) {
        ctx.strokeStyle = 'rgba(255,248,235,0.35)';
        ctx.lineWidth = 1.4;
        const groundY = H * (this.habitat === 'marsh' ? 0.70 : 0.66);
        for (let i = 0; i < 16; i++) {
          const y = groundY + 8 + i * (H - groundY) / 16;
          const x = ((i * 173 + this.elapsed * (9 + i * 1.7)) % (W + 160)) - 80;
          ctx.globalAlpha = 0.10 + 0.14 * Math.abs(Math.sin(this.elapsed * 1.3 + i));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 26, y - 2.5, x + 52, y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // distant flyers (simple flapping silhouettes)
      ctx.strokeStyle = this.habitat === 'night' ? 'rgba(200,210,240,0.5)' : 'rgba(50,45,60,0.55)';
      ctx.lineCap = 'round';
      for (const f of this.flyers) {
        for (let i = 0; i < f.n; i++) {
          const ox = (i % 3) * f.s * 2.4 - f.s * 2.4, oy = Math.floor(i / 3) * f.s * 1.3 + (i % 2) * 5;
          const flap = Math.sin(this.elapsed * 9 + f.ph + i) * f.s * 0.55;
          ctx.lineWidth = Math.max(1.4, f.s * 0.16);
          ctx.beginPath();
          ctx.moveTo(f.x + ox - f.s, f.y + oy - flap);
          ctx.quadraticCurveTo(f.x + ox - f.s * 0.3, f.y + oy + f.s * 0.22, f.x + ox, f.y + oy);
          ctx.quadraticCurveTo(f.x + ox + f.s * 0.3, f.y + oy + f.s * 0.22, f.x + ox + f.s, f.y + oy - flap);
          ctx.stroke();
        }
      }

      // mist bands
      if (art.particle === 'mist' && !this.reducedMotion) {
        for (let i = 0; i < 4; i++) {
          const y = H * (0.60 + i * 0.09);
          const x = ((this.elapsed * (7 + i * 3) + i * 340) % (W + 520)) - 260;
          const g = ctx.createRadialGradient(x, y, 10, x, y, 260);
          g.addColorStop(0, 'rgba(255,244,230,0.20)');
          g.addColorStop(1, 'rgba(255,244,230,0)');
          ctx.fillStyle = g;
          ctx.save();
          ctx.translate(x, y); ctx.scale(1, 0.16); ctx.translate(-x, -y);
          ctx.beginPath(); ctx.arc(x, y, 260, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // birds, back perches first
      const sorted = this.agents.slice().sort((a, b) => a.y - b.y);
      for (const a of sorted) this.drawAgent(ctx, a);

      // song notes
      ctx.textAlign = 'center';
      for (const n of this.notes) {
        if (n.t < 0) continue;
        const alpha = Math.max(0, 1 - n.t / 2.1);
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = n.colour;
        ctx.font = `${15 + n.t * 7}px Georgia, serif`;
        ctx.fillText(n.glyph, n.x + Math.sin(n.t * 5) * 5, n.y);
      }
      ctx.globalAlpha = 1;

      // particles
      for (const p of this.particles) {
        const x = p.x * W, y = p.y * H;
        if (p.kind === 'fireflies') {
          const glow = Math.max(0, Math.sin(p.ph * 2.2));
          if (glow < 0.15) continue;
          const g = ctx.createRadialGradient(x, y, 0, x, y, p.r * 6);
          g.addColorStop(0, `rgba(255,240,170,${0.85 * glow})`);
          g.addColorStop(1, 'rgba(255,240,170,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, p.r * 6, 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'petals') {
          ctx.fillStyle = 'rgba(255,240,245,0.85)';
          ctx.save();
          ctx.translate(x, y); ctx.rotate(p.ph * 1.7);
          ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.9, p.r, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.kind === 'mist') {
          ctx.fillStyle = `rgba(255,246,235,${0.045 + 0.035 * Math.sin(p.ph)})`;
          ctx.beginPath(); ctx.arc(x, y, p.r * 5, 0, Math.PI * 2); ctx.fill();
        } else { // pollen / spray sparkle
          ctx.fillStyle = `rgba(255,248,220,${0.35 + 0.4 * Math.abs(Math.sin(p.ph * 1.8))})`;
          ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // foreground + time tint
      ctx.drawImage(this.fg, 0, 0, W, H);
      const tint = TIME_TINTS[this.timeOfDay];
      if (tint && this.timeOfDay !== 'day') {
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawAgent(ctx, a) {
      const size = this.birdSize(a);
      // soft shadow on perch
      ctx.fillStyle = 'rgba(20,24,18,0.22)';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 4, size * 0.34, size * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      // selection / hover ring
      const isSel = this.selectedCode === a.sp.code;
      const isHover = this.hoverCode === a.sp.code;
      if (isSel || isHover) {
        ctx.save();
        ctx.strokeStyle = isSel ? 'rgba(201,134,43,0.95)' : 'rgba(255,250,235,0.8)';
        ctx.lineWidth = isSel ? 2.4 : 1.6;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -this.elapsed * 14;
        ctx.beginPath();
        ctx.ellipse(a.x + a.facing * size * 0.06, a.y - size * 0.50, size * 0.54, size * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (isHover && !isSel) {
          ctx.font = 'italic 14px Georgia, serif';
          ctx.textAlign = 'center';
          const label = a.sp.commonName;
          const tw = ctx.measureText(label).width + 18;
          const lx = Math.max(tw / 2 + 6, Math.min(this.w - tw / 2 - 6, a.x));
          const ly = a.y - size * 1.32;
          ctx.fillStyle = 'rgba(38,44,36,0.88)';
          ctx.beginPath();
          ctx.roundRect(lx - tw / 2, ly - 15, tw, 24, 12);
          ctx.fill();
          ctx.fillStyle = '#f7f1de';
          ctx.fillText(label, lx, ly + 2);
        }
      }
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing, 1);
      const breathe = Math.sin(a.phase * 2.6) * 0.008;
      ctx.scale(1 + breathe, 1 - breathe);
      IB.drawBird(ctx, a.sp, size, {
        tilt: a.state === 'sing' ? -0.10 : Math.sin(a.phase * 1.7) * 0.03,
        headTilt: a.headTilt,
        headDown: a.headDown || 0,
        wing: a.wing,
        tailBob: a.tailBob,
        sing: a.sing || 0,
        crest: a.crest,
        blink: a.blink,
        hopY: a.hopY || 0,
        phase: a.phase,
      });
      ctx.restore();
    }
  }

  IB.Scene = Scene;
})();
