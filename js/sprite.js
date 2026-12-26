/* Sprite bird renderer v2.
   Base illustrations (one per body plan, perched + flight) are recoloured
   per-species with a small software shader: palette zones (back / belly /
   wing / cap / bib / mask / cheek / beak / leg) are blended over the base
   painting's luminance, so every feather barb of the original survives.
   Head and tail are separated into layers so the bird can tilt its head,
   preen, flick its tail and blink. Falls back to the procedural renderer
   (birdart.js) if assets or pixel access are unavailable (e.g. file://). */
(function () {
  'use strict';
  const IB = window.IB;
  const { hexToHsl } = IB.colour;

  /* Anchor geometry per body plan, normalised to the trimmed sprite.
     eye/head/breast/wing/beak: [x, y] (+r / radii in x-units, aspect-corrected
     at use). feet: perch contact point. neck: head pivot. tailBase/tailTip. */
  const ANCHORS = {
    songbird: { eye:[0.70,0.09], head:[0.64,0.12], headR:0.17, breast:[0.66,0.52], breastR:[0.24,0.30],
      wing:[0.38,0.46], wingR:[0.32,0.26], wingRot:-0.62, beakBase:[0.82,0.10], beakTip:[0.97,0.11],
      neck:[0.56,0.26], tailBase:[0.30,0.64], tailTip:[0.06,0.95], feet:[0.54,0.89], legY:0.74 },
    floof: { eye:[0.66,0.15], head:[0.60,0.17], headR:0.20, breast:[0.68,0.54], breastR:[0.26,0.30],
      wing:[0.36,0.48], wingR:[0.32,0.28], wingRot:-0.55, beakBase:[0.80,0.17], beakTip:[0.93,0.185],
      neck:[0.52,0.32], tailBase:[0.26,0.72], tailTip:[0.09,0.93], feet:[0.56,0.93], legY:0.82 },
    wader: { eye:[0.67,0.055], head:[0.63,0.065], headR:0.085, breast:[0.62,0.44], breastR:[0.15,0.18],
      wing:[0.36,0.43], wingR:[0.30,0.24], wingRot:-0.60, beakBase:[0.71,0.06], beakTip:[0.98,0.075],
      neck:[0.59,0.19], tailBase:[0.28,0.56], tailTip:[0.07,0.66], feet:[0.52,0.97], legY:0.60 },
    raptor: { eye:[0.83,0.10], head:[0.76,0.13], headR:0.16, breast:[0.74,0.46], breastR:[0.22,0.30],
      wing:[0.46,0.48], wingR:[0.34,0.30], wingRot:-0.65, beakBase:[0.90,0.125], beakTip:[0.98,0.17],
      neck:[0.66,0.28], tailBase:[0.34,0.74], tailTip:[0.12,0.98], feet:[0.70,0.89], legY:0.79 },
    longtail: { eye:[0.79,0.105], head:[0.73,0.125], headR:0.145, breast:[0.69,0.39], breastR:[0.20,0.24],
      wing:[0.42,0.39], wingR:[0.30,0.24], wingRot:-0.60, beakBase:[0.87,0.12], beakTip:[0.97,0.13],
      neck:[0.63,0.24], tailBase:[0.29,0.54], tailTip:[0.34,0.96], feet:[0.59,0.615], legY:0.52 },
    swallow: { eye:[0.77,0.125], head:[0.71,0.145], headR:0.155, breast:[0.70,0.43], breastR:[0.20,0.26],
      wing:[0.44,0.44], wingR:[0.34,0.28], wingRot:-0.70, beakBase:[0.86,0.145], beakTip:[0.96,0.155],
      neck:[0.61,0.27], tailBase:[0.32,0.66], tailTip:[0.09,0.98], feet:[0.62,0.655], legY:0.60 },
    owl: { eye:[0.59,0.21], eye2:[0.76,0.21], head:[0.67,0.23], headR:0.23, breast:[0.67,0.62], breastR:[0.30,0.30],
      wing:[0.34,0.58], wingR:[0.30,0.32], wingRot:-0.45, beakBase:[0.675,0.29], beakTip:[0.675,0.34],
      neck:[0.67,0.40], tailBase:[0.30,0.82], tailTip:[0.16,0.99], feet:[0.62,0.955], legY:0.86 },
    kingfisher: { eye:[0.66,0.175], head:[0.56,0.19], headR:0.23, breast:[0.69,0.60], breastR:[0.24,0.30],
      wing:[0.39,0.56], wingR:[0.32,0.30], wingRot:-0.55, beakBase:[0.76,0.20], beakTip:[0.995,0.215],
      neck:[0.49,0.36], tailBase:[0.27,0.79], tailTip:[0.15,0.98], feet:[0.60,0.895], legY:0.83 },
    emberwing: { eye:[0.63,0.07], head:[0.58,0.09], headR:0.11, breast:[0.60,0.42], breastR:[0.18,0.24],
      wing:[0.30,0.42], wingR:[0.28,0.26], wingRot:-0.60, beakBase:[0.68,0.08], beakTip:[0.80,0.10],
      neck:[0.52,0.22], tailBase:[0.28,0.62], tailTip:[0.30,0.97], feet:[0.42,0.76], legY:0.66 },
    mite: { eye:[0.76,0.24], head:[0.68,0.27], headR:0.20, breast:[0.66,0.58], breastR:[0.24,0.26],
      wing:[0.38,0.48], wingR:[0.30,0.24], wingRot:-0.45, beakBase:[0.86,0.27], beakTip:[0.99,0.28],
      neck:[0.58,0.42], tailBase:[0.30,0.52], tailTip:[0.06,0.20], feet:[0.56,0.86], legY:0.72 },
    crane: { eye:[0.72,0.035], head:[0.68,0.045], headR:0.07, breast:[0.62,0.38], breastR:[0.16,0.20],
      wing:[0.36,0.42], wingR:[0.28,0.24], wingRot:-0.60, beakBase:[0.78,0.045], beakTip:[0.97,0.07],
      neck:[0.64,0.16], tailBase:[0.30,0.54], tailTip:[0.16,0.68], feet:[0.50,0.98], legY:0.56 },
    hornbill: { eye:[0.66,0.17], head:[0.62,0.18], headR:0.20, breast:[0.68,0.56], breastR:[0.22,0.28],
      wing:[0.38,0.55], wingR:[0.30,0.30], wingRot:-0.55, beakBase:[0.74,0.20], beakTip:[0.98,0.24],
      neck:[0.54,0.36], tailBase:[0.28,0.76], tailTip:[0.08,0.99], feet:[0.60,0.86], legY:0.78 },
  };
  const FLIGHT_ANCHORS = {
    songbird: { eye:[0.80,0.60], head:[0.76,0.61], headR:0.13, breast:[0.64,0.78], breastR:[0.22,0.20],
      wing:[0.36,0.36], wingR:[0.30,0.36], wingRot:-0.5, beakBase:[0.89,0.62], beakTip:[0.98,0.63],
      neck:[0.68,0.69], tailBase:[0.22,0.76], tailTip:[0.04,0.86], feet:[0.55,0.86], legY:0.82 },
    floof: { eye:[0.83,0.59], head:[0.77,0.60], headR:0.17, breast:[0.68,0.82], breastR:[0.24,0.20],
      wing:[0.42,0.38], wingR:[0.30,0.38], wingRot:-0.45, beakBase:[0.92,0.62], beakTip:[0.99,0.635],
      neck:[0.67,0.70], tailBase:[0.26,0.76], tailTip:[0.07,0.82], feet:[0.60,0.92], legY:0.88 },
    wader: { eye:[0.76,0.69], head:[0.73,0.70], headR:0.08, breast:[0.62,0.82], breastR:[0.20,0.14],
      wing:[0.44,0.38], wingR:[0.26,0.38], wingRot:-0.4, beakBase:[0.82,0.71], beakTip:[0.99,0.75],
      neck:[0.66,0.76], tailBase:[0.26,0.82], tailTip:[0.03,0.92], feet:[0.50,0.88], legY:0.84 },
    raptor: { eye:[0.92,0.69], head:[0.87,0.71], headR:0.13, breast:[0.72,0.84], breastR:[0.24,0.16],
      wing:[0.46,0.36], wingR:[0.36,0.36], wingRot:-0.55, beakBase:[0.97,0.72], beakTip:[1.0,0.76],
      neck:[0.78,0.78], tailBase:[0.28,0.82], tailTip:[0.06,0.88], feet:[0.60,0.88], legY:0.84 },
    longtail: { eye:[0.82,0.55], head:[0.78,0.56], headR:0.11, breast:[0.66,0.73], breastR:[0.20,0.18],
      wing:[0.46,0.38], wingR:[0.28,0.36], wingRot:-0.5, beakBase:[0.89,0.565], beakTip:[0.97,0.575],
      neck:[0.70,0.63], tailBase:[0.34,0.70], tailTip:[0.04,0.86], feet:[0.60,0.78], legY:0.76 },
    swallow: { eye:[0.83,0.59], head:[0.79,0.60], headR:0.12, breast:[0.66,0.76], breastR:[0.22,0.18],
      wing:[0.42,0.38], wingR:[0.34,0.38], wingRot:-0.6, beakBase:[0.91,0.61], beakTip:[0.99,0.62],
      neck:[0.71,0.68], tailBase:[0.32,0.78], tailTip:[0.07,0.97], feet:[0.60,0.82], legY:0.80 },
    owl: { eye:[0.86,0.61], head:[0.82,0.63], headR:0.15, breast:[0.68,0.78], breastR:[0.24,0.20],
      wing:[0.42,0.36], wingR:[0.36,0.38], wingRot:-0.45, beakBase:[0.93,0.66], beakTip:[0.96,0.70],
      neck:[0.74,0.72], tailBase:[0.34,0.84], tailTip:[0.18,0.98], feet:[0.64,0.86], legY:0.84 },
    kingfisher: { eye:[0.81,0.65], head:[0.75,0.66], headR:0.16, breast:[0.64,0.84], breastR:[0.24,0.16],
      wing:[0.40,0.40], wingR:[0.30,0.38], wingRot:-0.5, beakBase:[0.89,0.68], beakTip:[1.0,0.70],
      neck:[0.66,0.74], tailBase:[0.26,0.82], tailTip:[0.07,0.88], feet:[0.56,0.89], legY:0.85 },
    emberwing: { eye:[0.88,0.42], head:[0.85,0.43], headR:0.07, breast:[0.72,0.62], breastR:[0.20,0.16],
      wing:[0.42,0.34], wingR:[0.34,0.38], wingRot:-0.5, beakBase:[0.92,0.44], beakTip:[0.99,0.46],
      neck:[0.78,0.52], tailBase:[0.36,0.66], tailTip:[0.04,0.92], feet:[0.60,0.72], legY:0.68 },
    mite: { eye:[0.72,0.54], head:[0.66,0.55], headR:0.16, breast:[0.60,0.76], breastR:[0.24,0.20],
      wing:[0.38,0.36], wingR:[0.28,0.38], wingRot:-0.5, beakBase:[0.82,0.56], beakTip:[0.98,0.57],
      neck:[0.58,0.66], tailBase:[0.26,0.76], tailTip:[0.03,0.86], feet:[0.54,0.88], legY:0.84 },
    crane: { eye:[0.84,0.72], head:[0.81,0.73], headR:0.06, breast:[0.66,0.80], breastR:[0.20,0.12],
      wing:[0.42,0.36], wingR:[0.28,0.38], wingRot:-0.45, beakBase:[0.89,0.74], beakTip:[0.99,0.78],
      neck:[0.74,0.78], tailBase:[0.30,0.82], tailTip:[0.03,0.92], feet:[0.50,0.86], legY:0.82 },
    hornbill: { eye:[0.82,0.66], head:[0.78,0.66], headR:0.13, breast:[0.64,0.80], breastR:[0.24,0.16],
      wing:[0.44,0.36], wingR:[0.34,0.38], wingRot:-0.5, beakBase:[0.88,0.68], beakTip:[0.99,0.78],
      neck:[0.70,0.74], tailBase:[0.28,0.82], tailTip:[0.06,0.96], feet:[0.54,0.88], legY:0.84 },
  };

  const images = {};   // plan -> {perch: Image, flight: Image}
  const cache = new Map();
  let assetsReady = false;
  let pixelAccess = null; // null unknown, true/false

  function loadAssets() {
    const plans = Object.keys(ANCHORS);
    const jobs = [];
    for (const plan of plans) {
      images[plan] = {};
      for (const pose of ['perch', 'flight']) {
        const img = new Image();
        img.src = `assets/${plan}${pose === 'flight' ? '-flight' : ''}.webp`;
        images[plan][pose] = img;
        jobs.push(new Promise(res => { img.onload = () => res(true); img.onerror = () => res(false); }));
      }
    }
    const nest = new Image();
    nest.src = 'assets/nest.webp';
    images.nest = nest;
    jobs.push(new Promise(res => { nest.onload = () => res(true); nest.onerror = () => res(false); }));
    return Promise.all(jobs).then(() => {
      assetsReady = plans.some(p => images[p].perch.complete && images[p].perch.naturalWidth > 0);
      return assetsReady;
    });
  }

  function canPixels() {
    if (pixelAccess !== null) return pixelAccess;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 4;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const img = images.songbird && images.songbird.perch;
      if (img && img.naturalWidth) ctx.drawImage(img, 0, 0, 4, 4);
      ctx.getImageData(0, 0, 1, 1);
      pixelAccess = true;
    } catch (e) { pixelAccess = false; }
    return pixelAccess;
  }

  /* ---------- colour helpers ---------- */
  function cssToRgb(css) {
    const m = /hsl\(([\d.]+),([\d.]+)%,([\d.]+)%\)/.exec(css);
    if (!m) { // hex fallback
      const n = parseInt(css.slice(1), 16);
      return [(n >> 16 & 255), (n >> 8 & 255), (n & 255)];
    }
    const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
    const f = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
  }
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function hash2(x, y) {
    let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  /* ---------- the colourizer ---------- */
  function colourize(sp, pose, mate) {
    const plan = sp.plan;
    const img = images[plan] && images[plan][pose];
    const A = (pose === 'flight' ? (FLIGHT_ANCHORS[plan] || ANCHORS[plan]) : ANCHORS[plan]);
    if (!img || !img.naturalWidth || !A) return null;
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    let data;
    try { data = ctx.getImageData(0, 0, W, H); } catch (e) { pixelAccess = false; return null; }
    const px = data.data;
    const pal = {};
    for (const k of ['back', 'belly', 'wing', 'accent', 'cap', 'beak', 'leg']) {
      pal[k] = cssToRgb(sp.palette[k]);
      if (k === 'back' || k === 'wing' || k === 'cap') {
        const g = (pal[k][0] + pal[k][1] + pal[k][2]) / 3;
        pal[k] = pal[k].map(v => v * 0.88 + g * 0.12);
      }
      if (mate) { // mates wear a slightly softer version of the same colours
        const g = (pal[k][0] + pal[k][1] + pal[k][2]) / 3;
        pal[k] = pal[k].map(v => v * 0.78 + g * 0.22 + 14);
      }
    }
    const aspect = H / W;
    const eye = A.eye, head = A.head, headR = A.headR;
    const cosW = Math.cos(A.wingRot), sinW = Math.sin(A.wingRot);
    const marks = sp.markings;
    const spots = sp.spots;
    // iridescent sheen hue base
    const iriHue = sp.plan === 'emberwing'
      ? 12 + hash2(sp.code.charCodeAt(0), sp.code.length) * 38
      : 165 + (hash2(sp.code.charCodeAt(0), sp.code.length) * 60);

    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const a = px[i + 3];
        if (a < 8) continue;
        const u = x / W;
        const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2];
        const L = (0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0) / 255;

        // --- zone weights (aspect-corrected distances) ---
        const dHead = Math.hypot(u - head[0], (v - head[1]) * aspect) / headR;
        const headW = 1 - smooth(0.82, 1.18, dHead);
        const dBreast = Math.hypot((u - A.breast[0]) / A.breastR[0], ((v - A.breast[1]) * aspect) / (A.breastR[1] * aspect));
        const breastW = (1 - smooth(0.55, 1.05, dBreast)) * (1 - headW * 0.85);
        // wing ellipse, rotated
        const wx = u - A.wing[0], wy = (v - A.wing[1]) * aspect;
        const wrx = wx * cosW + wy * sinW, wry = -wx * sinW + wy * cosW;
        const dWing = Math.hypot(wrx / A.wingR[0], wry / (A.wingR[1] * aspect));
        const wingW = (1 - smooth(0.72, 1.08, dWing)) * (1 - headW);
        // tail: beyond tailBase away from body centre
        const tailDirX = A.tailTip[0] - A.tailBase[0], tailDirY = (A.tailTip[1] - A.tailBase[1]) * aspect;
        const tailLen2 = tailDirX * tailDirX + tailDirY * tailDirY;
        const tt = ((u - A.tailBase[0]) * tailDirX + (v - A.tailBase[1]) * aspect * tailDirY) / tailLen2;
        const tailPerp = Math.abs((u - A.tailBase[0]) * tailDirY - (v - A.tailBase[1]) * aspect * tailDirX) / Math.sqrt(tailLen2);
        const tailW = smooth(0.02, 0.30, tt) * (1 - smooth(0.10, 0.20, tailPerp)) * (1 - wingW * 0.6);
        // beak: capsule from base to tip
        const bkT = clamp01(((u - A.beakBase[0]) * (A.beakTip[0] - A.beakBase[0]) +
          (v - A.beakBase[1]) * aspect * (A.beakTip[1] - A.beakBase[1]) * aspect) /
          ((A.beakTip[0] - A.beakBase[0]) ** 2 + ((A.beakTip[1] - A.beakBase[1]) * aspect) ** 2));
        const bkX = A.beakBase[0] + (A.beakTip[0] - A.beakBase[0]) * bkT;
        const bkY = A.beakBase[1] + (A.beakTip[1] - A.beakBase[1]) * bkT;
        const dBeak = Math.hypot(u - bkX, (v - bkY) * aspect);
        const beakW = 1 - smooth(0.028, 0.055, dBeak);
        // legs: low in frame, right of tail, thin structures (dark-ish in base)
        const legW = smooth(A.legY, A.legY + 0.06, v) * smooth(0.24, 0.34, u) * (1 - tailW) * (1 - breastW);
        // eye: keep original
        const dEye = Math.hypot(u - eye[0], (v - eye[1]) * aspect);
        let eyeW = 1 - smooth(0.020, 0.034, dEye);
        if (A.eye2) {
          const dEye2 = Math.hypot(u - A.eye2[0], (v - A.eye2[1]) * aspect);
          eyeW = Math.max(eyeW, 1 - smooth(0.020, 0.034, dEye2));
        }

        // --- base colour blend ---
        let col = pal.back;
        const blend = (target, w) => {
          if (w <= 0.003) return;
          col = [col[0] + (target[0] - col[0]) * w,
                 col[1] + (target[1] - col[1]) * w,
                 col[2] + (target[2] - col[2]) * w];
        };
        blend(pal.wing, wingW * 0.92);
        blend(pal.wing, tailW * 0.85);
        blend(pal.belly, breastW * 0.95);
        // head zones
        if (headW > 0.003) {
          const crownW = headW * (1 - smooth(-0.55, 0.05, ((v - head[1]) * aspect) / headR));
          if (marks.includes('cap')) blend(pal.cap, crownW * 0.95);
          else blend(pal.cap, crownW * 0.38);
          if (sp.cheekPatch && !['emberwing', 'crane'].includes(plan)) {
            const dCheek = Math.hypot(u - (eye[0] - headR * 0.25), (v - (eye[1] + headR * 0.55 / aspect)) * aspect) / (headR * 0.62);
            blend(pal.accent, headW * (1 - smooth(0.05, 1.15, dCheek)) * 0.30);
          } else {
            const dCheek = Math.hypot(u - (eye[0] - headR * 0.2), (v - (eye[1] + headR * 0.6 / aspect)) * aspect) / (headR * 0.7);
            blend(pal.belly, headW * (1 - smooth(0.3, 1.0, dCheek)) * 0.55);
          }
          if (marks.includes('bib') && !['owl', 'emberwing', 'crane'].includes(plan)) {
            const dBib = Math.hypot(u - (head[0] + headR * 0.55), (v - (head[1] + headR * 0.95 / aspect)) * aspect) / (headR * 0.72);
            blend(pal.accent, (1 - smooth(0.1, 1.05, dBib)) * 0.62);
          }
          if (marks.includes('mask') && plan !== 'owl') {
            const band = Math.abs(((v - eye[1]) * aspect) - (u - eye[0]) * 0.35);
            blend(pal.cap, headW * (1 - smooth(headR * 0.30, headR * 0.52, band)) * smooth(-headR * 1.15, -headR * 0.2, u - eye[0]) * 0.92);
          }
          if (marks.includes('eyestripe') && plan !== 'owl') {
            const band = Math.abs(((v - eye[1]) * aspect) - (u - eye[0]) * 0.22);
            blend(pal.cap, headW * (1 - smooth(headR * 0.06, headR * 0.16, band)) * 0.85);
          }
          if (marks.includes('brow') && plan !== 'owl') {
            const band = Math.abs(((v - (eye[1] - headR * 0.34 / aspect)) * aspect) - (u - eye[0]) * 0.18);
            blend(pal.accent, headW * (1 - smooth(headR * 0.04, headR * 0.13, band)) * 0.85);
          }
          if (marks.includes('collar') && !['emberwing', 'crane'].includes(plan)) {
            const dNeck = Math.hypot(u - A.neck[0], (v - A.neck[1]) * aspect);
            blend(pal.accent, (1 - smooth(0.035, 0.075, Math.abs(dNeck - headR * 0.95))) * 0.85);
          }
        }
        blend(pal.beak, beakW * 0.88);
        blend(pal.leg, legW * 0.75);

        // --- patterns ---
        const pat = sp.pattern;
        if (pat === 'wingbars' && wingW > 0.05) {
          const along = wrx / A.wingR[0]; // -1..1 along wing
          const bar = Math.max(
            1 - smooth(0.025, 0.075, Math.abs(along + 0.05)),
            1 - smooth(0.025, 0.075, Math.abs(along + 0.42)));
          blend(pal.accent, bar * wingW * wingW * (1 - breastW) * 0.55);
        } else if (pat === 'spots' && (wingW > 0.05 || breastW > 0.1)) {
          // seeded spots mapped into wing+flank space
          let s = 0;
          for (let k = 0; k < 20; k++) {
            const [sx, sy, sr] = spots[k];
            const px2 = A.wing[0] + (sx - 0.5) * A.wingR[0] * 1.7;
            const py2 = A.wing[1] + (sy - 0.5) * A.wingR[1] * 1.7;
            const d = Math.hypot(u - px2, (v - py2) * aspect);
            s = Math.max(s, 1 - smooth(sr * 0.010, sr * 0.022, d));
          }
          blend(pal.accent, s * Math.max(wingW, breastW * 0.8) * 0.62);
        } else if (pat === 'barred' && (wingW > 0.05 || tailW > 0.05)) {
          const along = wingW > tailW ? wrx / A.wingR[0] : tt;
          const stripe = 0.5 + 0.5 * Math.sin(along * 30);
          blend(pal.accent, smooth(0.74, 0.96, stripe) * Math.max(wingW, tailW) * 0.20);
        } else if (pat === 'streaked' && (breastW > 0.08 || wingW > 0.08)) {
          const streak = 0.5 + 0.5 * Math.sin((u + v * 0.35) * 210 + hash2(Math.floor(u * 40), 3) * 9);
          const m = smooth(0.55, 0.85, streak) * Math.max(breastW, wingW * 0.7);
          col = col.map(ch => ch * (1 - m * 0.11));
        } else if (pat === 'scalloped' && breastW > 0.08) {
          const rowH = 0.060, colW = 0.072;
          const row = Math.floor(v / rowH);
          const fx = ((u / colW) + (row % 2) * 0.5) % 1 - 0.5;
          const fy = (v / rowH) % 1;
          const d = Math.hypot(fx * colW, (fy - 0.15) * rowH * aspect);
          const edge = 1 - smooth(0.004, 0.011, Math.abs(d - 0.026));
          col = col.map(ch => ch * (1 - edge * breastW * 0.16));
        }

        // --- shading from the painting itself ---
        // L in base ~0.25 (dark feathers) .. 0.85 (cream breast).
        // Map to a multiplier that keeps feather detail without blowing out.
        let shade = 0.34 + 1.10 * L;
        shade *= 0.97 + hash2(x >> 1, y >> 1) * 0.06; // grain
        let r = col[0] * shade, g = col[1] * shade, b = col[2] * shade;

        if (pat === 'iridescent' && (wingW > 0.05 || headW > 0.05)) {
          const hue = iriHue + (sp.plan === 'emberwing' ? (u * 34 + v * 18) : (u * 130 + v * 60));
          const sheen = cssToRgb(`hsl(${hue},72%,56%)`);
          const m = Math.max(wingW, headW * 0.8) * (0.30 + 0.35 * L);
          r += (sheen[0] - r) * m; g += (sheen[1] - g) * m; b += (sheen[2] - b) * m;
        }
        // keep the living eye and a whisper of the original painting
        const keep = Math.max(eyeW, beakW * 0.25, legW * 0.3);
        r += (r0 - r) * keep; g += (g0 - g) * keep; b += (b0 - b) * keep;

        px[i] = Math.max(0, Math.min(255, r));
        px[i + 1] = Math.max(0, Math.min(255, g));
        px[i + 2] = Math.max(0, Math.min(255, b));
      }
    }
    ctx.putImageData(data, 0, 0);
    return c;
  }

  /* Split colourized sprite into body / head / tail layers. */
  function layered(sp, pose, mate) {
    const key = `${sp.code}:${pose}:${mate ? 'm' : ''}`;
    if (cache.has(key)) return cache.get(key);
    const A = (pose === 'flight' ? (FLIGHT_ANCHORS[sp.plan] || ANCHORS[sp.plan]) : ANCHORS[sp.plan]);
    const full = colourize(sp, pose, mate);
    if (!full || !A) { cache.set(key, null); return null; }
    const W = full.width, H = full.height, aspect = H / W;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

    // head mask shape: feathered circle + capsule out to the beak tip,
    // so the whole head (beak included) moves as one piece
    const headMask = (ctx) => {
      const hx = A.head[0] * W, hy = A.head[1] * H, hr = A.headR * W * 1.30;
      const g = ctx.createRadialGradient(hx, hy, hr * 0.55, hx, hy, hr);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.80, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      // beak capsule
      const bx = A.beakBase[0] * W, by = A.beakBase[1] * H;
      const tx = A.beakTip[0] * W, ty = A.beakTip[1] * H;
      const mx = (bx + tx) / 2, my = (by + ty) / 2;
      const bl = Math.hypot(tx - bx, ty - by);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.atan2(ty - by, tx - bx));
      const bg2 = ctx.createRadialGradient(0, 0, 2, 0, 0, bl * 0.72);
      bg2.addColorStop(0, 'rgba(0,0,0,1)');
      bg2.addColorStop(0.75, 'rgba(0,0,0,1)');
      bg2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg2;
      ctx.beginPath();
      ctx.ellipse(0, 0, bl * 0.72, Math.max(A.headR * W * 0.62, bl * 0.30), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // neck capsule: head layer carries the neck with it
      const nx = A.neck[0] * W, ny = A.neck[1] * H;
      const nl = Math.hypot(nx - hx, ny - hy);
      if (nl > hr * 0.6) {
        ctx.save();
        ctx.translate((hx + nx) / 2, (hy + ny) / 2);
        ctx.rotate(Math.atan2(ny - hy, nx - hx));
        const ng = ctx.createRadialGradient(0, 0, 2, 0, 0, nl * 0.62);
        ng.addColorStop(0, 'rgba(0,0,0,1)');
        ng.addColorStop(0.8, 'rgba(0,0,0,1)');
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.ellipse(0, 0, nl * 0.62, Math.max(A.headR * W * 0.52, nl * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };
    const headC = mk(); {
      const ctx = headC.getContext('2d');
      ctx.drawImage(full, 0, 0);
      const mask = mk();
      headMask(mask.getContext('2d'));
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0);
    }
    // tail layer: feathered wedge from tailBase toward tailTip
    const tailC = mk(); {
      const ctx = tailC.getContext('2d');
      ctx.drawImage(full, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      const bx = A.tailBase[0] * W, by = A.tailBase[1] * H;
      const tx = A.tailTip[0] * W, ty = A.tailTip[1] * H;
      const dx = tx - bx, dy = ty - by, len = Math.hypot(dx, dy);
      const pxn = -dy / len, pyn = dx / len, half = W * 0.16;
      const g = ctx.createLinearGradient(bx, by, tx, ty);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.22, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx + pxn * half * 0.4, by + pyn * half * 0.4);
      ctx.lineTo(tx + pxn * half, ty + pyn * half);
      ctx.lineTo(tx - pxn * half, ty - pyn * half);
      ctx.lineTo(bx - pxn * half * 0.4, by - pyn * half * 0.4);
      ctx.closePath(); ctx.fill();
    }
    // body: full minus head/tail (soft erase), with underpaint so rotation
    // never reveals a hole
    const bodyC = mk(); {
      const ctx = bodyC.getContext('2d');
      ctx.drawImage(full, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      headMask(ctx);
      let g;
      const bx = A.tailBase[0] * W, by = A.tailBase[1] * H;
      const tx = A.tailTip[0] * W, ty = A.tailTip[1] * H;
      const dx = tx - bx, dy = ty - by, len = Math.hypot(dx, dy);
      const pxn = -dy / len, pyn = dx / len, half = W * 0.15;
      g = ctx.createLinearGradient(bx, by, tx, ty);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.25, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx + pxn * half * 0.4, by + pyn * half * 0.4);
      ctx.lineTo(tx + pxn * half, ty + pyn * half);
      ctx.lineTo(tx - pxn * half, ty - pyn * half);
      ctx.lineTo(bx - pxn * half * 0.4, by - pyn * half * 0.4);
      ctx.closePath(); ctx.fill();
      // underpaint neck/shoulder blob behind head
      ctx.globalCompositeOperation = 'destination-over';
      const back = cssToRgb(sp.palette.back), belly = cssToRgb(sp.palette.belly);
      const ug = ctx.createRadialGradient(A.neck[0] * W, A.neck[1] * H, 4, A.neck[0] * W, A.neck[1] * H, A.headR * W * (['emberwing','crane','wader'].includes(sp.plan) ? 0.55 : 1.08));
      ug.addColorStop(0, `rgba(${back[0]|0},${back[1]|0},${back[2]|0},1)`);
      ug.addColorStop(0.55, `rgba(${back[0]|0},${back[1]|0},${back[2]|0},1)`);
      ug.addColorStop(1, `rgba(${back[0]|0},${back[1]|0},${back[2]|0},0)`);
      ctx.fillStyle = ug;
      ctx.beginPath(); ctx.arc(A.neck[0] * W, A.neck[1] * H, A.headR * W * (['emberwing','crane','wader'].includes(sp.plan) ? 0.55 : 1.08), 0, Math.PI * 2); ctx.fill();
    }
    const out = { full, body: bodyC, head: headC, tail: tailC, A, W, H };
    cache.set(key, out);
    return out;
  }

  /* Draw a sprite bird. Origin = feet on perch, faces right, size = body px.
     pose: {tilt, headTilt, headDown, wing, tailBob, sing, crest, blink, hopY, phase, flight} */
  function drawSpriteBird(ctx, sp, size, pose, opts) {
    pose = pose || {}; opts = opts || {};
    if (!assetsReady || !canPixels()) { IB.drawBird(ctx, sp, size, pose); return false; }
    const flight = pose.flight || (pose.wing || 0) > 0.45;
    const L = layered(sp, flight ? 'flight' : 'perch', opts.mate);
    if (!L) { IB.drawBird(ctx, sp, size, pose); return false; }
    const { A, W, H } = L;
    // sprite height spans feet->crown roughly; scale so bird reads same size as v1
    const drawH = size * ({ crane: 1.02, wader: 1.14, emberwing: 1.22, mite: 1.12, hornbill: 1.28 }[sp.plan] || 1.40);
    const drawW = drawH * (W / H);
    const fx = A.feet[0] * drawW, fy = A.feet[1] * drawH;
    ctx.save();
    ctx.translate(0, -(pose.hopY || 0));
    ctx.rotate(pose.tilt || 0);
    const X = (u) => u * drawW - fx;
    const Y = (v) => v * drawH - fy;
    const layer = (canvas, pivotU, pivotV, angle, dx, dy) => {
      ctx.save();
      ctx.translate(X(pivotU) + (dx || 0), Y(pivotV) + (dy || 0));
      ctx.rotate(angle || 0);
      ctx.drawImage(canvas, -pivotU * drawW, -pivotV * drawH, drawW, drawH);
      ctx.restore();
    };
    const morph = sp.morph || {};
    const tempo = Math.max(0.45, Math.min(1.9, sp.tempo || 1));
    if (flight) {
      const flap = Math.sin((pose.phase || 0) * 30 * tempo) * 0.10;
      ctx.save();
      ctx.translate(0, -size * 0.35);
      ctx.rotate(-0.06 + flap * 0.4);
      ctx.scale((morph.wingScale || 1) * (morph.bodyScaleX || 1), (1 + flap) * (morph.bodyScaleY || 1));
      if (sp.plan === 'emberwing') drawPlumes(ctx, sp, X(A.tailBase[0]), Y(A.tailBase[1]), size, pose);
      ctx.drawImage(L.full, -fx, -fy, drawW, drawH);
      ctx.restore();
      ctx.restore();
      return true;
    }
    // proportions from the species' morphology (seeded in core.js)
    const tailScale = morph.tailScale || 1;
    const headScale = morph.headScale || 1;
    ctx.save();
    ctx.translate(X(A.tailBase[0]), Y(A.tailBase[1]));
    ctx.rotate((pose.tailBob || 0) * 0.10);
    ctx.scale(tailScale, tailScale * (0.82 + (morph.tailWidth || 1) * 0.18));
    ctx.drawImage(L.tail, -A.tailBase[0] * drawW, -A.tailBase[1] * drawH, drawW, drawH);
    ctx.restore();
    if (sp.plan === 'emberwing') drawPlumes(ctx, sp, X(A.tailBase[0]), Y(A.tailBase[1]), size, pose);
    // body (scaled about the feet so the perch contact holds)
    ctx.save();
    ctx.scale(morph.bodyScaleX || 1, (morph.bodyScaleY || 1) * (0.94 + (morph.legScale || 1) * 0.06));
    ctx.drawImage(L.body, -fx, -fy, drawW, drawH);
    ctx.restore();
    // crest feathers behind head
    if (sp.crestSize > 0 && !['owl', 'hornbill', 'crane'].includes(sp.plan)) drawCrest(ctx, sp, X(A.head[0]), Y(A.head[1]), A.headR * drawW, pose);
    // head: tilt / preen / sing lift, rotating around the neck
    const headDown = pose.headDown || 0;
    const headAngle = ((pose.headTilt || 0) * 0.55 - headDown * 0.95 - (pose.sing || 0) * 0.13)
      * (['emberwing', 'crane', 'wader'].includes(sp.plan) ? 0.45 : 1);
    ctx.save();
    ctx.translate(X(A.neck[0]) - headDown * size * 0.20, Y(A.neck[1]) + headDown * size * 0.16);
    ctx.rotate(headAngle);
    const neckK = 1 + ((morph.neckScale || 1) - 1) * 0.35;
    ctx.translate((X(A.head[0]) - X(A.neck[0])) * neckK, (Y(A.head[1]) - Y(A.neck[1])) * neckK);
    ctx.scale(headScale * (0.74 + (morph.beakScale || 1) * 0.26), headScale);
    ctx.translate(-(X(A.head[0]) - X(A.neck[0])), -(Y(A.head[1]) - Y(A.neck[1])));
    ctx.drawImage(L.head, -A.neck[0] * drawW, -A.neck[1] * drawH, drawW, drawH);
    ctx.restore();
    // throat puff while singing
    if ((pose.sing || 0) > 0.05) {
      const tx = X(A.head[0] + A.headR * 0.55), ty = Y(A.head[1] + A.headR * 1.15);
      const tr = A.headR * drawW * (0.55 + pose.sing * 0.4);
      const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, tr);
      const belly = cssToRgb(sp.palette.belly);
      g.addColorStop(0, `rgba(${belly[0]|0},${belly[1]|0},${belly[2]|0},${0.5 * pose.sing})`);
      g.addColorStop(1, `rgba(${belly[0]|0},${belly[1]|0},${belly[2]|0},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill();
    }
    // blink: eyelid over the eye (approx head rotation applied)
    if ((pose.blink || 0) > 0.25) {
      const ex = X(A.eye[0]), ey = Y(A.eye[1]);
      const cap = cssToRgb(sp.palette.cap);
      ctx.fillStyle = `rgba(${cap[0]*0.75|0},${cap[1]*0.75|0},${cap[2]*0.75|0},${Math.min(1, pose.blink)})`;
      ctx.beginPath();
      ctx.ellipse(ex, ey, A.headR * drawW * 0.16, A.headR * drawW * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      if (A.eye2) {
        ctx.beginPath();
        ctx.ellipse(X(A.eye2[0]), Y(A.eye2[1]), A.headR * drawW * 0.16, A.headR * drawW * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return true;
  }

  /* Flowing ember plumes trailing from an emberwing's tail. */
  function drawPlumes(ctx, sp, tx, ty, size, pose) {
    const acc = cssToRgb(sp.palette.accent);
    const back = cssToRgb(sp.palette.back);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin((pose.phase || 0) * 1.6 + i * 1.3) * size * 0.10;
      const len = size * (0.95 + i * 0.22) * ((sp.morph && sp.morph.tailScale) || 1);
      const grad = ctx.createLinearGradient(tx, ty, tx - len, ty + size * 0.9);
      grad.addColorStop(0, `rgba(${back[0]|0},${back[1]|0},${back[2]|0},0.55)`);
      grad.addColorStop(0.6, `rgba(${acc[0]|0},${acc[1]|0},${acc[2]|0},0.38)`);
      grad.addColorStop(1, `rgba(${acc[0]|0},${acc[1]|0},${acc[2]|0},0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.2, size * (0.020 - i * 0.003));
      ctx.beginPath();
      ctx.moveTo(tx, ty + i * size * 0.03);
      ctx.bezierCurveTo(
        tx - len * 0.35, ty + size * (0.28 + i * 0.07) + sway,
        tx - len * 0.72, ty + size * (0.72 + i * 0.10) - sway,
        tx - len, ty + size * (0.55 + i * 0.16) + sway * 1.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCrest(ctx, sp, hx, hy, headR, pose) {
    const raise = 0.30 + (pose.crest || 0) * 0.70;
    const cap = cssToRgb(sp.palette.cap);
    const acc = cssToRgb(sp.palette.accent);
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      // feathers fan from swept-back (t=0) to upright (t=1), raised by pose
      const ang = Math.PI * (0.98 - t * 0.42) - raise * 0.30 * t;
      const len = headR * (0.55 + sp.crestSize * 0.62 * Math.min(1.6, (sp.morph && sp.morph.crestScale) || 1)) * (0.78 + t * 0.34);
      const bx = hx + Math.cos(Math.PI * 0.92) * headR * 0.55 + t * headR * 0.30;
      const by = hy - headR * (0.72 - t * 0.10);
      const tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len;
      const mx = bx + Math.cos(ang + 0.35) * len * 0.55, my = by + Math.sin(ang + 0.35) * len * 0.55;
      const grad = ctx.createLinearGradient(bx, by, tx, ty);
      grad.addColorStop(0, `rgba(${cap[0]|0},${cap[1]|0},${cap[2]|0},0.95)`);
      grad.addColorStop(1, `rgba(${acc[0]|0},${acc[1]|0},${acc[2]|0},0.92)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - headR * 0.10, by + headR * 0.12);
      ctx.quadraticCurveTo(mx - headR * 0.14, my, tx, ty);
      ctx.quadraticCurveTo(mx + headR * 0.20, my + headR * 0.10, bx + headR * 0.16, by + headR * 0.14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  IB.sprite = {
    loadAssets, drawSpriteBird, layered,
    get ready() { return assetsReady; },
    nestImage: () => images.nest,
    ANCHORS, FLIGHT_ANCHORS,
  };
})();
