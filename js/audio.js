/* Birdsong + ambience synthesis (WebAudio). No samples — every voice is
   grown from the species seed, so a bird always sings its own song. */
(function () {
  'use strict';
  const IB = window.IB;

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.ambientNodes = [];
      this.ambientTimers = [];
      this.habitat = null;
    }
    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended' && !this.ctx.startRendering) this.ctx.resume(); return true; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      // gentle space: feedback delay as a poor man's woodland echo
      this.echo = this.ctx.createDelay(1);
      this.echo.delayTime.value = 0.19;
      const fb = this.ctx.createGain(); fb.gain.value = 0.24;
      const wet = this.ctx.createGain(); wet.gain.value = 0.16;
      const damp = this.ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 3200;
      this.echo.connect(damp); damp.connect(fb); fb.connect(this.echo);
      this.echo.connect(wet); wet.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.songBus = this.ctx.createGain(); this.songBus.gain.value = 1;
      this.songBus.connect(this.master); this.songBus.connect(this.echo);
      this.ambBus = this.ctx.createGain(); this.ambBus.gain.value = 0.5;
      this.ambBus.connect(this.master);
      return true;
    }
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.linearRampToValueAtTime(m ? 0 : 0.9, this.ctx.currentTime + 0.25);
    }
    noiseBuffer(seconds) {
      const ctx = this.ctx;
      const buf = ctx.createBuffer(1, ctx.sampleRate * (seconds || 2), ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02; // pinkish
        data[i] = last * 3.2;
      }
      return buf;
    }

    /* ---- one syllable ---- */
    syllable(kind, freq, t0, dur, slide, gainScale, pan) {
      const ctx = this.ctx;
      const out = ctx.createGain();
      out.gain.value = 0;
      let dest = this.songBus;
      if (ctx.createStereoPanner && pan) {
        const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
        out.connect(p); p.connect(dest);
      } else out.connect(dest);
      const g = 0.16 * (gainScale || 1);

      if (kind === 'tok') {
        // wooden knock: short filtered noise + low sine thump
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(0.3);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.value = freq * 0.55; bp.Q.value = 9;
        src.connect(bp); bp.connect(out);
        out.gain.setValueAtTime(0, t0);
        out.gain.linearRampToValueAtTime(g * 1.5, t0 + 0.004);
        out.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.05, dur * 0.7));
        src.start(t0); src.stop(t0 + 0.3);
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.32, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.22, t0 + 0.07);
        const og = ctx.createGain();
        og.gain.setValueAtTime(g * 0.8, t0);
        og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
        osc.connect(og); og.connect(out);
        osc.start(t0); osc.stop(t0 + 0.12);
        return;
      }

      const osc = ctx.createOscillator();
      osc.type = kind === 'bell' ? 'sine' : 'sine';
      const f0 = freq, f1 = freq * Math.pow(2, slide);
      if (kind === 'chirp') {
        osc.frequency.setValueAtTime(f0 * 0.82, t0);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, t0 + dur * 0.35);
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      } else if (kind === 'gliss') {
        osc.frequency.setValueAtTime(f0 * 1.35, t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(300, f1 * 0.62), t0 + dur);
      } else if (kind === 'trill') {
        osc.frequency.setValueAtTime(f0, t0);
        const steps = Math.max(4, Math.round(dur * 42));
        for (let i = 1; i <= steps; i++) {
          osc.frequency.linearRampToValueAtTime(f0 * (i % 2 ? 1.14 : 0.94), t0 + (dur * i) / steps);
        }
      } else { // whistle / warble / bell
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.linearRampToValueAtTime(f1, t0 + dur * 0.7);
        osc.frequency.linearRampToValueAtTime(f1 * 0.98, t0 + dur);
        if (kind === 'warble') {
          const lfo = ctx.createOscillator(); lfo.frequency.value = 26;
          const lg = ctx.createGain(); lg.gain.value = f0 * 0.045;
          lfo.connect(lg); lg.connect(osc.frequency);
          lfo.start(t0); lfo.stop(t0 + dur + 0.05);
        }
      }
      // harmonic shimmer
      const harm = ctx.createOscillator(); harm.type = 'sine';
      harm.frequency.value = f0 * 2;
      const hg = ctx.createGain(); hg.gain.value = kind === 'bell' ? 0.35 : 0.12;
      harm.connect(hg); hg.connect(out);
      const attack = kind === 'bell' ? 0.003 : Math.min(0.03, dur * 0.3);
      out.gain.setValueAtTime(0, t0);
      out.gain.linearRampToValueAtTime(g, t0 + attack);
      out.gain.setValueAtTime(g, t0 + Math.max(attack, dur - 0.04));
      out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + (kind === 'bell' ? 0.35 : 0.03));
      osc.connect(out);
      osc.start(t0); osc.stop(t0 + dur + 0.45);
      harm.start(t0); harm.stop(t0 + dur + 0.45);
    }

    /* ---- a species' full song; returns duration seconds ---- */
    sing(sp, opts) {
      if (!this.ensure()) return 0;
      opts = opts || {};
      const song = sp.song;
      let t = this.ctx.currentTime + (opts.delay || 0.02);
      const start = t;
      let gainScale = opts.gain == null ? 1 : opts.gain;
      // tiny birds sing thin and quiet; giants toll
      if (sp.sizeCm < 9) gainScale *= 0.55;
      else if (sp.sizeCm >= 70) gainScale *= 1.3;
      else if (sp.sizeCm >= 45) gainScale *= 1.12;
      const transpose = Math.pow(2, (opts.transpose || 0) / 12);
      for (let r = 0; r < song.repeats; r++) {
        for (const syl of song.syllables) {
          const freq = song.baseFreq * transpose * Math.pow(2, syl.pitch);
          const dur = syl.dur / song.tempo * (syl.kind === 'trill' ? 2.2 : 1);
          this.syllable(syl.kind, freq, t, dur, syl.slide, gainScale, opts.pan || 0);
          t += dur + syl.gap / song.tempo;
        }
        t += 0.34 / song.tempo; // breath between phrases
      }
      return t - start;
    }

    /* ---- ambient beds per habitat ---- */
    stopAmbient() {
      for (const n of this.ambientNodes) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) { /* already gone */ } }
      for (const t of this.ambientTimers) clearTimeout(t);
      this.ambientNodes = []; this.ambientTimers = [];
      this.habitat = null;
    }
    startAmbient(habitat) {
      if (!this.ensure()) return;
      if (this.habitat === habitat) return;
      this.stopAmbient();
      this.habitat = habitat;
      const ctx = this.ctx;
      const mkNoise = (type, freq, q, gain) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer(4); src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 2.5);
        src.connect(f); f.connect(g); g.connect(this.ambBus);
        src.start();
        this.ambientNodes.push(src, g);
        return { src, f, g };
      };
      const lfo = (param, base, depth, rate) => {
        const o = ctx.createOscillator(); o.frequency.value = rate;
        const g = ctx.createGain(); g.gain.value = depth;
        o.connect(g); g.connect(param); o.start();
        this.ambientNodes.push(o);
      };
      if (habitat === 'marsh') {
        const water = mkNoise('lowpass', 480, 0.4, 0.055);
        lfo(water.f.frequency, 480, 130, 0.07);
        mkNoise('bandpass', 2600, 0.6, 0.008); // reed hiss
        this.scheduleFrogs();
      } else if (habitat === 'pine') {
        const wind = mkNoise('bandpass', 420, 0.5, 0.045);
        lfo(wind.f.frequency, 420, 190, 0.05);
        lfo(wind.g.gain, 0.045, 0.02, 0.03);
      } else if (habitat === 'alpine') {
        const wind = mkNoise('bandpass', 640, 0.4, 0.04);
        lfo(wind.f.frequency, 640, 260, 0.09);
        this.scheduleInsects(0.012, 5200);
      } else if (habitat === 'shore') {
        const surf = mkNoise('lowpass', 700, 0.3, 0.07);
        lfo(surf.g.gain, 0.07, 0.045, 0.09); // waves breathing
        lfo(surf.f.frequency, 700, 320, 0.09);
      } else if (habitat === 'night') {
        mkNoise('lowpass', 300, 0.4, 0.02);
        this.scheduleInsects(0.02, 4300);
        this.scheduleOwl();
      }
    }
    scheduleInsects(gain, freq) {
      const chirp = () => {
        if (!this.ctx || !this.habitat) return;
        const t0 = this.ctx.currentTime + 0.05;
        const n = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          this.syllable('chirp', freq * (0.92 + Math.random() * 0.16), t0 + i * 0.09, 0.045, 0.05, gain * 6, Math.random() * 1.2 - 0.6);
        }
        this.ambientTimers.push(setTimeout(chirp, 1400 + Math.random() * 3800));
      };
      this.ambientTimers.push(setTimeout(chirp, 900));
    }
    scheduleFrogs() {
      const croak = () => {
        if (!this.ctx || this.habitat !== 'marsh') return;
        const t0 = this.ctx.currentTime + 0.05;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          this.syllable('tok', 620 + Math.random() * 240, t0 + i * 0.22, 0.16, -0.2, 0.5, Math.random() * 1.4 - 0.7);
        }
        this.ambientTimers.push(setTimeout(croak, 2600 + Math.random() * 5200));
      };
      this.ambientTimers.push(setTimeout(croak, 1600));
    }
    scheduleOwl() {
      const hoot = () => {
        if (!this.ctx || this.habitat !== 'night') return;
        const t0 = this.ctx.currentTime + 0.05;
        this.syllable('whistle', 392, t0, 0.42, -0.06, 0.85, -0.3);
        this.syllable('whistle', 370, t0 + 0.62, 0.55, -0.08, 0.8, -0.3);
        this.ambientTimers.push(setTimeout(hoot, 9000 + Math.random() * 14000));
      };
      this.ambientTimers.push(setTimeout(hoot, 4200));
    }
    /* Render a dawn chorus to a WAV blob via OfflineAudioContext. */
    async renderChorusWav(speciesList, seconds) {
      seconds = seconds || 24;
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!AC) return null;
      const sampleRate = 44100;
      const off = new AC(2, sampleRate * seconds, sampleRate);
      // swap engine buses to the offline graph, sing, swap back
      const saved = { ctx: this.ctx, master: this.master, songBus: this.songBus, ambBus: this.ambBus, echo: this.echo };
      this.ctx = off;
      this.master = off.createGain(); this.master.gain.value = 0.9;
      this.echo = off.createDelay(1); this.echo.delayTime.value = 0.19;
      const fb = off.createGain(); fb.gain.value = 0.24;
      const wet = off.createGain(); wet.gain.value = 0.16;
      const damp = off.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 3200;
      this.echo.connect(damp); damp.connect(fb); fb.connect(this.echo);
      this.echo.connect(wet); wet.connect(this.master);
      this.master.connect(off.destination);
      this.songBus = off.createGain(); this.songBus.connect(this.master); this.songBus.connect(this.echo);
      this.ambBus = off.createGain(); this.ambBus.gain.value = 0.4; this.ambBus.connect(this.master);
      // soft dawn air bed
      const src = off.createBufferSource();
      src.buffer = this.noiseBuffer(4); src.loop = true;
      const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      const ag = off.createGain();
      ag.gain.setValueAtTime(0, 0);
      ag.gain.linearRampToValueAtTime(0.05, 2);
      ag.gain.setValueAtTime(0.05, seconds - 2.5);
      ag.gain.linearRampToValueAtTime(0, seconds - 0.2);
      src.connect(lp); lp.connect(ag); ag.connect(this.ambBus);
      src.start(0); src.stop(seconds);
      // each bird sings in staggered call-and-response, twice through
      const rng = new IB.RNG('chorus:' + speciesList.map(sp => sp.code).join(','));
      speciesList.forEach((sp, i) => {
        const pan = speciesList.length > 1 ? (i / (speciesList.length - 1)) * 1.3 - 0.65 : 0;
        let t = 0.8 + i * rng.range(0.5, 1.1);
        while (t < seconds - 3.5) {
          const dur = this.sing(sp, { delay: t, gain: 0.8, pan, transpose: i % 3 === 2 ? 5 : 0 });
          t += Math.max(2.6, dur) + rng.range(1.2, 3.4);
        }
      });
      const buffer = await off.startRendering();
      Object.assign(this, saved);
      return encodeWav(buffer);
    }
  }

  function encodeWav(buffer) {
    const channels = Math.min(2, buffer.numberOfChannels);
    const frames = buffer.length;
    const bytes = 44 + frames * channels * 2;
    const out = new DataView(new ArrayBuffer(bytes));
    const wstr = (off, str) => { for (let i = 0; i < str.length; i++) out.setUint8(off + i, str.charCodeAt(i)); };
    wstr(0, 'RIFF'); out.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, channels, true); out.setUint32(24, buffer.sampleRate, true);
    out.setUint32(28, buffer.sampleRate * channels * 2, true);
    out.setUint16(32, channels * 2, true); out.setUint16(34, 16, true);
    wstr(36, 'data'); out.setUint32(40, frames * channels * 2, true);
    const chans = [];
    for (let c = 0; c < channels; c++) chans.push(buffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < frames; i++) {
      for (let c = 0; c < channels; c++) {
        const v = Math.max(-1, Math.min(1, chans[c][i]));
        out.setInt16(off, v * 32767, true);
        off += 2;
      }
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  IB.AudioEngine = AudioEngine;
})();
