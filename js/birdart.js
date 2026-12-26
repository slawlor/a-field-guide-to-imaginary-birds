/* Procedural bird portraiture. Draws a species onto a canvas context.
   Origin = feet on the perch, bird faces right, `size` = body length in px.
   Pose: { tilt, headTilt, headDown, wing, tailBob, sing, crest, blink, phase } */
(function () {
  'use strict';
  const IB = window.IB;
  const { shift, hsl, hexToHsl } = IB.colour;

  function path(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p.length === 2) ctx.lineTo(p[0], p[1]);
      else if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
      else ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
    }
    if (close) ctx.closePath();
  }

  function drawBird(ctx, sp, size, pose) {
    pose = pose || {};
    const d = sp.dims, pal = sp.palette;
    const s = size / 100;
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(0, -(pose.hopY || 0));

    const bodyW = 86 * d.bw, bodyH = 68 * d.bh;
    const legLen = 54 * d.leg;
    const headR = 45 * d.head;
    const tailLen = Math.min(92, 60 * d.tail);
    const tilt = (pose.tilt || 0) - 0.30; // resting body angle, breast up
    const cx = 0, cy = -legLen - bodyH * 0.40;
    const neckX = d.neck * 46, neckY = d.neck * 30;
    let hx = cx + bodyW * 0.31 + neckX;
    let hy = cy - bodyH * 0.36 - neckY;
    // preening: head dips back toward the wing
    const headDown = pose.headDown || 0;
    hx += -headDown * bodyW * 0.34;
    hy += headDown * bodyH * 0.34;
    const headTilt = (pose.headTilt || 0) + headDown * 0.9;

    const outline = shift(pal.back, 0, 0, -26, 0.55);

    /* ---- far leg ---- */
    drawLeg(ctx, sp, cx - 4, cy + bodyH * 0.30, -7, 0, true);

    /* ---- tail ---- */
    drawTail(ctx, sp, cx - bodyW * 0.40, cy + bodyH * 0.16, tailLen, pose);

    /* ---- body ---- */
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt + 0.30); // ellipse axes: rotate so long axis tilts up at front
    const bodyGrad = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
    bodyGrad.addColorStop(0, shift(pal.back, 0, 2, 7));
    bodyGrad.addColorStop(0.45, pal.back);
    bodyGrad.addColorStop(1, shift(pal.back, 0, 0, -10));
    // teardrop body: plump breast at front (+x), tapering to tail (-x)
    const bodyPath = new Path2D();
    bodyPath.moveTo(-bodyW / 2, bodyH * 0.10);
    bodyPath.bezierCurveTo(-bodyW * 0.30, -bodyH * 0.52, bodyW * 0.22, -bodyH * 0.55, bodyW * 0.44, -bodyH * 0.22);
    bodyPath.bezierCurveTo(bodyW * 0.56, bodyH * 0.02, bodyW * 0.40, bodyH * 0.44, bodyW * 0.10, bodyH * 0.50);
    bodyPath.bezierCurveTo(-bodyW * 0.18, bodyH * 0.55, -bodyW * 0.44, bodyH * 0.38, -bodyW / 2, bodyH * 0.10);
    bodyPath.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill(bodyPath);
    ctx.save();
    ctx.clip(bodyPath);
    // belly
    const bellyGrad = ctx.createRadialGradient(bodyW * 0.20, bodyH * 0.34, 4, bodyW * 0.16, bodyH * 0.30, bodyW * 0.52);
    bellyGrad.addColorStop(0, shift(pal.belly, 0, 0, 6));
    bellyGrad.addColorStop(0.75, pal.belly);
    bellyGrad.addColorStop(1, shift(pal.belly, 0, 0, -6, 0));
    ctx.fillStyle = bellyGrad;
    ctx.beginPath();
    ctx.ellipse(bodyW * 0.16, bodyH * 0.34, bodyW * 0.36, bodyH * 0.36, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // back patterning
    if (sp.pattern === 'streaked' || sp.pattern === 'scalloped' || sp.pattern === 'barred') {
      ctx.strokeStyle = shift(pal.back, 0, 0, -16, 0.32);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const y = -bodyH * 0.42 + i * bodyH * 0.11;
        ctx.beginPath();
        for (let x = -bodyW * 0.48; x < bodyW * 0.34; x += 7) {
          const yy = y + Math.sin(x * 0.35 + i) * 1.6 + (sp.pattern === 'scalloped' ? Math.abs(Math.sin(x * 0.22)) * 3 : 0);
          x === -bodyW * 0.48 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
    if (sp.pattern === 'spots') {
      ctx.fillStyle = shift(pal.accent, 0, 0, 0, 0.75);
      for (const [px, py, pr] of sp.spots.slice(0, 26)) {
        ctx.beginPath();
        ctx.ellipse(-bodyW / 2 + px * bodyW * 0.95, -bodyH / 2 + py * bodyH * 0.8, pr * 2.2, pr * 1.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (sp.pattern === 'iridescent') {
      const ph = (pose.phase || 0) * 40;
      const g = ctx.createLinearGradient(-bodyW / 2, -bodyH / 2, bodyW / 2, bodyH / 2);
      const [bh] = hexToHsl('#3fa7a0');
      g.addColorStop(0, hsl(bh + ph, 70, 55, 0.28));
      g.addColorStop(0.5, hsl(bh + 90 + ph, 70, 55, 0.20));
      g.addColorStop(1, hsl(bh + 180 + ph, 70, 55, 0.28));
      ctx.fillStyle = g;
      ctx.fillRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH);
    }
    // soft top light
    const light = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH * 0.1);
    light.addColorStop(0, 'rgba(255,250,235,0.35)');
    light.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = light;
    ctx.fillRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH * 0.65);
    ctx.restore(); // unclip
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.stroke(bodyPath);
    ctx.restore(); // body transform

    /* ---- wing ---- */
    drawWing(ctx, sp, cx, cy, bodyW, bodyH, pose);

    /* ---- neck blend (wader) ---- */
    if (d.neck > 0.12) {
      ctx.strokeStyle = pal.back;
      ctx.lineCap = 'round';
      ctx.lineWidth = headR * 0.95;
      ctx.beginPath();
      ctx.moveTo(cx + bodyW * 0.30, cy - bodyH * 0.30);
      ctx.quadraticCurveTo(cx + bodyW * 0.42 + neckX * 0.4, cy - bodyH * 0.55 - neckY * 0.5, hx - headR * 0.2, hy + headR * 0.45);
      ctx.stroke();
      ctx.strokeStyle = shift(pal.belly, 0, 0, 0, 0.65);
      ctx.lineWidth = headR * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + bodyW * 0.34, cy - bodyH * 0.24);
      ctx.quadraticCurveTo(cx + bodyW * 0.46 + neckX * 0.4, cy - bodyH * 0.5 - neckY * 0.5, hx, hy + headR * 0.55);
      ctx.stroke();
    }

    /* ---- head ---- */
    drawHead(ctx, sp, hx, hy, headR, headTilt, pose);

    /* ---- near leg ---- */
    drawLeg(ctx, sp, cx + 5, cy + bodyH * 0.34, 3, 0, false);

    ctx.restore();
  }

  function drawLeg(ctx, sp, hipX, hipY, footX, footY, far) {
    const pal = sp.palette;
    ctx.save();
    ctx.strokeStyle = far ? shift(pal.leg, 0, 0, -14) : pal.leg;
    ctx.lineCap = 'round';
    ctx.lineWidth = far ? 2.4 : 2.9;
    const kneeX = (hipX + footX) / 2 + 3, kneeY = (hipY + footY) / 2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.quadraticCurveTo(kneeX, kneeY, footX, footY - 1);
    ctx.stroke();
    // toes gripping the perch
    ctx.lineWidth = far ? 1.8 : 2.2;
    for (const [dx, dy] of [[7, 1.5], [4, 3.4], [-5, 2.6], [-2, 4.2]]) {
      ctx.beginPath();
      ctx.moveTo(footX, footY - 1);
      ctx.quadraticCurveTo(footX + dx * 0.7, footY + dy - 2.4, footX + dx, footY + dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTail(ctx, sp, bx, by, len, pose) {
    const pal = sp.palette;
    const bob = (pose.tailBob || 0) * 0.16;
    const ang = 2.62 + bob; // pointing down-left
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const px = -dy, py = dx; // perpendicular
    const tipX = bx + dx * len, tipY = by + dy * len;
    const wBase = 7, shape = sp.tailShape;
    ctx.save();
    const grad = ctx.createLinearGradient(bx, by, tipX, tipY);
    grad.addColorStop(0, shift(pal.wing, 0, 0, 4));
    grad.addColorStop(1, shift(pal.wing, 0, 0, -12));
    ctx.fillStyle = grad;
    ctx.strokeStyle = shift(pal.wing, 0, 0, -24, 0.5);
    ctx.lineWidth = 1.2;
    const spread = shape === 'fan' ? 0.20 : shape === 'paddle' ? 0.13 : 0.15;
    const wTip = len * spread;
    ctx.beginPath();
    ctx.moveTo(bx + px * wBase, by + py * wBase);
    if (shape === 'fork') {
      const forkDepth = len * 0.30;
      ctx.quadraticCurveTo(bx + dx * len * 0.6 + px * wTip, by + dy * len * 0.6 + py * wTip, tipX + px * wTip, tipY + py * wTip);
      ctx.lineTo(tipX - dx * forkDepth, tipY - dy * forkDepth);
      ctx.lineTo(tipX - px * wTip, tipY - py * wTip);
      ctx.quadraticCurveTo(bx + dx * len * 0.6 - px * wTip, by + dy * len * 0.6 - py * wTip, bx - px * wBase, by - py * wBase);
    } else if (shape === 'paddle') {
      ctx.quadraticCurveTo(bx + dx * len * 0.72 + px * 3, by + dy * len * 0.72 + py * 3, tipX + px * wTip, tipY + py * wTip);
      ctx.quadraticCurveTo(tipX + dx * 9, tipY + dy * 9, tipX - px * wTip, tipY - py * wTip);
      ctx.quadraticCurveTo(bx + dx * len * 0.72 - px * 3, by + dy * len * 0.72 - py * 3, bx - px * wBase, by - py * wBase);
    } else if (shape === 'pointed') {
      ctx.quadraticCurveTo(bx + dx * len * 0.55 + px * wTip, by + dy * len * 0.55 + py * wTip, tipX, tipY);
      ctx.quadraticCurveTo(bx + dx * len * 0.55 - px * wTip, by + dy * len * 0.55 - py * wTip, bx - px * wBase, by - py * wBase);
    } else { // fan / rounded
      ctx.quadraticCurveTo(bx + dx * len * 0.6 + px * wTip * 1.15, by + dy * len * 0.6 + py * wTip * 1.15, tipX + px * wTip, tipY + py * wTip);
      ctx.quadraticCurveTo(tipX + dx * (shape === 'fan' ? 4 : 10), tipY + dy * (shape === 'fan' ? 4 : 10), tipX - px * wTip, tipY - py * wTip);
      ctx.quadraticCurveTo(bx + dx * len * 0.6 - px * wTip * 1.15, by + dy * len * 0.6 - py * wTip * 1.15, bx - px * wBase, by - py * wBase);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // feather separations
    ctx.strokeStyle = shift(pal.wing, 0, 0, -18, 0.45);
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      ctx.beginPath();
      ctx.moveTo(bx + px * i * 2.4, by + py * i * 2.4);
      ctx.quadraticCurveTo(
        bx + dx * len * 0.6 + px * i * wTip * 0.42, by + dy * len * 0.6 + py * i * wTip * 0.42,
        tipX + px * i * wTip * 0.44 - dx * (shape === 'fork' ? len * 0.06 : 2),
        tipY + py * i * wTip * 0.44 - dy * (shape === 'fork' ? len * 0.06 : 2));
      ctx.stroke();
    }
    // pale tip band on some
    if (sp.pattern === 'wingbars' || sp.rarity === 'mythic') {
      ctx.strokeStyle = shift(pal.accent, 0, 0, 0, 0.8);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tipX + px * wTip * 0.9 - dx * 7, tipY + py * wTip * 0.9 - dy * 7);
      ctx.quadraticCurveTo(tipX - dx * 4, tipY - dy * 4, tipX - px * wTip * 0.9 - dx * 7, tipY - py * wTip * 0.9 - dy * 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWing(ctx, sp, cx, cy, bodyW, bodyH, pose) {
    const pal = sp.palette;
    const flap = pose.wing || 0; // 0 folded, 1 fully raised
    const sx = cx + bodyW * 0.20, sy = cy - bodyH * 0.30; // shoulder
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-flap * 1.15 + Math.sin((pose.phase || 0) * 2) * 0.01);
    const wl = bodyW * (sp.wingShape === 'pointed' ? 0.84 : sp.wingShape === 'broad' ? 0.74 : 0.79);
    const ww = bodyH * (sp.wingShape === 'broad' ? 0.54 : 0.45);
    // wing outline: shoulder -> leading edge -> tip (back-down) -> trailing edge
    const tipX = -wl * 0.92, tipY = ww * (0.70 - flap * 0.55);
    const wingPath = new Path2D();
    wingPath.moveTo(0, 0);
    wingPath.bezierCurveTo(-wl * 0.34, -ww * 0.30, -wl * 0.78, -ww * 0.05, tipX, tipY);
    wingPath.bezierCurveTo(-wl * 0.62, ww * 0.52, -wl * 0.22, ww * 0.60, bodyW * 0.06, ww * 0.34);
    wingPath.bezierCurveTo(bodyW * 0.10, ww * 0.16, bodyW * 0.06, ww * 0.04, 0, 0);
    wingPath.closePath();
    const grad = ctx.createLinearGradient(0, -ww * 0.3, tipX, tipY);
    grad.addColorStop(0, shift(pal.wing, 0, 2, 9));
    grad.addColorStop(0.6, pal.wing);
    grad.addColorStop(1, shift(pal.wing, 0, 0, -12));
    ctx.fillStyle = grad;
    ctx.fill(wingPath);
    ctx.save();
    ctx.clip(wingPath);
    // covert feather scallops
    ctx.strokeStyle = shift(pal.wing, 0, 0, -15, 0.30);
    ctx.lineWidth = 1.3;
    for (let row = 0; row < 3; row++) {
      const y = ww * (0.02 + row * 0.17);
      for (let i = 0; i < 6; i++) {
        const x = -wl * (0.08 + i * 0.13) - row * 3;
        ctx.beginPath();
        ctx.arc(x, y, wl * 0.062, Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();
      }
    }
    // primary feather separations toward tip
    ctx.strokeStyle = shift(pal.wing, 0, 0, -20, 0.38);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      ctx.beginPath();
      ctx.moveTo(-wl * (0.34 + t * 0.1), ww * (0.30 + t * 0.1));
      ctx.quadraticCurveTo(-wl * (0.62 + t * 0.12), ww * (0.55 + t * 0.16), tipX + wl * t * 0.16, tipY - ww * t * 0.18);
      ctx.stroke();
    }
    if (sp.pattern === 'wingbars') {
      ctx.fillStyle = shift(pal.accent, 0, 0, 4, 0.92);
      for (const t of [0.30, 0.52]) {
        ctx.save();
        ctx.translate(-wl * t, ww * (0.10 + t * 0.35));
        ctx.rotate(0.62);
        ctx.fillRect(-wl * 0.30, -2.6, wl * 0.60, 5.2);
        ctx.restore();
      }
    }
    if (sp.pattern === 'spots') {
      ctx.fillStyle = shift(pal.accent, 0, 0, 2, 0.85);
      for (const [px, py, pr] of sp.spots.slice(26, 46)) {
        ctx.beginPath();
        ctx.ellipse(-px * wl * 0.95, py * ww * 0.95, pr * 2.4, pr * 1.6, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (sp.pattern === 'barred') {
      ctx.strokeStyle = shift(pal.accent, 0, 0, 0, 0.5);
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-wl * (0.16 + i * 0.17), -ww * 0.1);
        ctx.quadraticCurveTo(-wl * (0.24 + i * 0.17), ww * 0.4, -wl * (0.30 + i * 0.17), ww * 0.85);
        ctx.stroke();
      }
    }
    if (sp.pattern === 'iridescent') {
      const ph = (pose.phase || 0) * 40;
      const g = ctx.createLinearGradient(0, 0, tipX, tipY);
      g.addColorStop(0, hsl(170 + ph, 75, 55, 0.30));
      g.addColorStop(0.55, hsl(260 + ph, 70, 55, 0.22));
      g.addColorStop(1, hsl(330 + ph, 70, 55, 0.30));
      ctx.fillStyle = g;
      ctx.fillRect(-wl, -ww, wl * 1.2, ww * 2.2);
    }
    // shoulder highlight
    const hl = ctx.createRadialGradient(-wl * 0.1, 0, 2, -wl * 0.1, 0, wl * 0.5);
    hl.addColorStop(0, 'rgba(255,250,235,0.28)');
    hl.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(-wl, -ww, wl * 1.2, ww * 2);
    ctx.restore();
    ctx.strokeStyle = shift(pal.wing, 0, 0, -26, 0.55);
    ctx.lineWidth = 1.3;
    ctx.stroke(wingPath);
    ctx.restore();
  }

  function drawHead(ctx, sp, hx, hy, headR, headTilt, pose) {
    const pal = sp.palette;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(headTilt);
    const sing = pose.sing || 0;

    // crest behind head
    if (sp.crestSize > 0) {
      const raise = 0.35 + (pose.crest || 0) * 0.65;
      ctx.fillStyle = shift(pal.cap, 0, 2, 2);
      ctx.strokeStyle = shift(pal.cap, 0, 0, -20, 0.5);
      ctx.lineWidth = 1;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const ang = Math.PI * (0.72 + t * 0.55) - raise * 0.35 * (1 - t);
        const len = headR * (0.75 + sp.crestSize * 0.85) * (1 - Math.abs(t - 0.4) * 0.55);
        const bx = Math.cos(ang) * headR * 0.72, by = Math.sin(ang) * headR * 0.72;
        const tx = bx + Math.cos(ang - 0.35) * len, ty = by + Math.sin(ang - 0.35) * len;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + Math.cos(ang - 0.1) * len * 0.6 + 3, by + Math.sin(ang - 0.1) * len * 0.6, tx, ty);
        ctx.quadraticCurveTo(bx + Math.cos(ang - 0.55) * len * 0.55 - 2, by + Math.sin(ang - 0.55) * len * 0.55, bx, by);
        ctx.fill();
        ctx.stroke();
      }
    }

    // head sphere
    const grad = ctx.createRadialGradient(-headR * 0.3, -headR * 0.45, headR * 0.2, 0, 0, headR * 1.15);
    grad.addColorStop(0, shift(pal.back, 0, 2, 10));
    grad.addColorStop(0.65, pal.back);
    grad.addColorStop(1, shift(pal.back, 0, 0, -9));
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // face / cheek wash
    const cheek = ctx.createRadialGradient(headR * 0.42, headR * 0.34, 2, headR * 0.42, headR * 0.34, headR * 0.95);
    const cheekCol = sp.cheekPatch ? pal.accent : pal.belly;
    cheek.addColorStop(0, shift(cheekCol, 0, 0, 4, sp.cheekPatch ? 0.95 : 0.75));
    cheek.addColorStop(1, shift(cheekCol, 0, 0, 0, 0));
    ctx.fillStyle = cheek;
    ctx.fillRect(-headR, -headR, headR * 2, headR * 2);
    // cap
    if (sp.markings.includes('cap') || sp.plan === 'owl') {
      ctx.fillStyle = pal.cap;
      ctx.beginPath();
      ctx.ellipse(-headR * 0.12, -headR * 0.78, headR * 1.02, headR * 0.72, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    // mask
    if (sp.markings.includes('mask')) {
      ctx.fillStyle = shift(pal.cap, 0, 0, -6, 0.92);
      ctx.beginPath();
      ctx.ellipse(headR * 0.38, -headR * 0.08, headR * 0.78, headR * 0.34, 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    // bib / throat
    if (sp.markings.includes('bib')) {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.ellipse(headR * 0.52, headR * 0.78, headR * 0.55, headR * 0.72, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    // collar hint at nape
    if (sp.markings.includes('collar')) {
      ctx.strokeStyle = shift(pal.accent, 0, 0, 2, 0.9);
      ctx.lineWidth = headR * 0.22;
      ctx.beginPath();
      ctx.arc(-headR * 0.1, headR * 0.25, headR * 0.88, Math.PI * 0.55, Math.PI * 1.05);
      ctx.stroke();
    }
    // throat puff while singing
    if (sing > 0.05) {
      ctx.fillStyle = shift(pal.belly, 0, 0, 8, 0.55 * sing);
      ctx.beginPath();
      ctx.ellipse(headR * 0.45, headR * 0.62, headR * 0.5 * (0.7 + sing * 0.5), headR * 0.42 * (0.7 + sing * 0.5), 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = shift(pal.back, 0, 0, -26, 0.5);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.stroke();

    // owl facial disc
    if (sp.plan === 'owl') {
      ctx.fillStyle = shift(pal.belly, 0, 0, 6, 0.92);
      ctx.beginPath();
      ctx.ellipse(headR * 0.16, -headR * 0.02, headR * 0.72, headR * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shift(pal.cap, 0, 0, -8, 0.65);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = shift(pal.belly, 0, 0, -4, 0.8);
      ctx.beginPath();
      ctx.ellipse(headR * 0.34, -headR * 0.14, headR * 0.34, headR * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // eye stripe / brow
    const eyeX = headR * 0.34, eyeY = -headR * 0.14;
    if (sp.markings.includes('eyestripe')) {
      ctx.strokeStyle = shift(pal.cap, 0, 0, -4, 0.9);
      ctx.lineWidth = headR * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.85, eyeY - headR * 0.16);
      ctx.quadraticCurveTo(0, eyeY - headR * 0.05, headR * 0.92, eyeY + headR * 0.10);
      ctx.stroke();
    }
    if (sp.markings.includes('brow')) {
      ctx.strokeStyle = shift(pal.accent, 0, 0, 6, 0.95);
      ctx.lineWidth = headR * 0.10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.7, eyeY - headR * 0.42);
      ctx.quadraticCurveTo(headR * 0.1, eyeY - headR * 0.58, headR * 0.85, eyeY - headR * 0.30);
      ctx.stroke();
    }

    // beak (behind eye draw order is fine)
    drawBeak(ctx, sp, headR * 0.80, headR * 0.06, headR, sing);

    // eye
    if (sp.eyeRing) {
      ctx.strokeStyle = shift(pal.accent, 0, 4, 2, 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, headR * 0.20, 0, Math.PI * 2);
      ctx.stroke();
    }
    const blink = pose.blink || 0;
    ctx.fillStyle = '#1d1a17';
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, headR * 0.105, headR * 0.105 * (1 - blink * 0.88), 0, 0, Math.PI * 2);
    ctx.fill();
    if (blink < 0.6) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(eyeX + headR * 0.045, eyeY - headR * 0.05, headR * 0.042, 0, Math.PI * 2);
      ctx.fill();
    }
    // lore line from eye to beak
    ctx.strokeStyle = 'rgba(30,26,22,0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(eyeX + headR * 0.1, eyeY + headR * 0.05);
    ctx.lineTo(headR * 0.86, headR * 0.02);
    ctx.stroke();

    ctx.restore();
  }

  function drawBeak(ctx, sp, bx, by, headR, sing) {
    const pal = sp.palette;
    const open = sing * 0.38;
    ctx.save();
    ctx.translate(bx, by);
    const upper = shift(pal.beak, 0, 0, 5);
    const lower = shift(pal.beak, 0, 0, -9);
    const stroke = 'rgba(30,26,22,0.4)';
    const L = headR; // scale unit
    const shapes = {
      seed:   { len: 0.95, h: 0.52 },
      probe:  { len: 1.30, h: 0.20 },
      hooked: { len: 0.95, h: 0.58 },
      flat:   { len: 1.15, h: 0.40 },
      crossed:{ len: 1.0, h: 0.46 },
      dagger: { len: 1.45, h: 0.30 },
      chisel: { len: 1.25, h: 0.36 },
      spoon:  { len: 1.35, h: 0.34 },
    };
    const sh = shapes[sp.beak] || shapes.seed;
    const len = sh.len * L, h = sh.h * L;

    // lower mandible
    ctx.save();
    ctx.rotate(open);
    ctx.fillStyle = lower;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-L * 0.12, h * 0.16);
    if (sp.beak === 'flat' || sp.beak === 'spoon') {
      ctx.quadraticCurveTo(len * 0.55, h * 0.52, len * 0.96, h * 0.30);
      ctx.quadraticCurveTo(len * 0.5, h * 0.08, -L * 0.12, h * 0.16);
    } else if (sp.beak === 'crossed') {
      ctx.quadraticCurveTo(len * 0.6, h * 0.34, len * 1.02, -h * 0.22); // crosses upward
      ctx.quadraticCurveTo(len * 0.45, h * 0.02, -L * 0.12, h * 0.16);
    } else {
      ctx.quadraticCurveTo(len * 0.55, h * 0.40, len * (sp.beak === 'hooked' ? 0.82 : 0.97), h * 0.05);
      ctx.quadraticCurveTo(len * 0.4, -h * 0.02, -L * 0.12, h * 0.16);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // upper mandible
    ctx.save();
    ctx.rotate(-open * 0.45);
    ctx.fillStyle = upper;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-L * 0.16, -h * 0.52);
    if (sp.beak === 'hooked') {
      ctx.bezierCurveTo(len * 0.45, -h * 0.62, len * 0.92, -h * 0.30, len * 1.0, h * 0.34);
      ctx.quadraticCurveTo(len * 0.72, h * 0.30, len * 0.55, h * 0.02);
      ctx.quadraticCurveTo(len * 0.2, -h * 0.08, -L * 0.16, h * 0.05);
    } else if (sp.beak === 'flat' || sp.beak === 'spoon') {
      ctx.quadraticCurveTo(len * 0.5, -h * 0.72, len * 0.94, -h * 0.34);
      ctx.quadraticCurveTo(len * 1.08, h * 0.02, len * 0.94, h * 0.22);
      ctx.quadraticCurveTo(len * 0.45, h * 0.02, -L * 0.16, h * 0.02);
    } else if (sp.beak === 'crossed') {
      ctx.quadraticCurveTo(len * 0.55, -h * 0.55, len * 1.0, h * 0.30); // crosses downward
      ctx.quadraticCurveTo(len * 0.45, -h * 0.05, -L * 0.16, h * 0.02);
    } else if (sp.beak === 'probe' || sp.beak === 'dagger') {
      ctx.quadraticCurveTo(len * 0.6, -h * 0.62, len, h * 0.16);
      ctx.quadraticCurveTo(len * 0.55, h * 0.02, -L * 0.16, h * 0.06);
    } else { // seed / chisel cone
      ctx.quadraticCurveTo(len * 0.42, -h * 0.66, len, h * 0.10);
      ctx.quadraticCurveTo(len * 0.4, h * 0.02, -L * 0.16, h * 0.08);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // nostril + culmen shine
    ctx.fillStyle = 'rgba(30,26,22,0.5)';
    ctx.beginPath();
    ctx.ellipse(len * 0.14, -h * 0.30, L * 0.045, L * 0.03, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-L * 0.05, -h * 0.46);
    ctx.quadraticCurveTo(len * 0.4, -h * 0.52, len * 0.78, -h * 0.12);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  IB.drawBird = drawBird;
})();
