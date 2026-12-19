// Zvuky syntetizované přes Web Audio – žádné zvukové soubory, jen oscilátory a šum.
export class Zvuk {
  constructor() {
    this.zapnuto = true;
    this.ctx = null;
    this.syceni = null;
  }

  /** Audio se smí spustit až po dotyku uživatele. */
  odemkni() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);
    // bílý šum pro syčení a točení
    const len = this.ctx.sampleRate * 2;
    this.sumBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.sumBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // nekonečná smyčka syčení pánví
    const src = this.ctx.createBufferSource();
    src.buffer = this.sumBuf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
    this.syceni = this.ctx.createGain(); this.syceni.gain.value = 0;
    src.connect(f).connect(this.syceni).connect(this.master);
    src.start();
  }

  ton(freq, delka, { typ = 'sine', hlas = 0.18, na = null, zpozdeni = 0 } = {}) {
    if (!this.zapnuto || !this.ctx) return;
    const t = this.ctx.currentTime + zpozdeni;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = typ;
    o.frequency.setValueAtTime(freq, t);
    if (na) o.frequency.exponentialRampToValueAtTime(na, t + delka);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(hlas, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + delka + 0.02);
  }

  sum(delka, { freq = 1200, q = 1, hlas = 0.2, typ = 'bandpass', zpozdeni = 0 } = {}) {
    if (!this.zapnuto || !this.ctx) return;
    const t = this.ctx.currentTime + zpozdeni;
    const s = this.ctx.createBufferSource();
    s.buffer = this.sumBuf;
    const f = this.ctx.createBiquadFilter(); f.type = typ; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(hlas, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random()); s.stop(t + delka + 0.02);
  }

  /** Hlasitost syčení podle počtu vařících se jídel. */
  nastavSyceni(pocet) {
    if (!this.syceni) return;
    const cil = this.zapnuto ? Math.min(0.12, pocet * 0.04) : 0;
    this.syceni.gain.setTargetAtTime(cil, this.ctx.currentTime, 0.2);
  }

  prehraj(typ) {
    switch (typ) {
      case 'krajeni': this.sum(0.06, { freq: 2500, q: 2, hlas: 0.35 }); this.ton(180, 0.05, { typ: 'triangle', hlas: 0.15 }); break;
      case 'vzit': this.ton(520, 0.06, { typ: 'triangle', hlas: 0.08, na: 700 }); break;
      case 'polozit': this.ton(300, 0.07, { typ: 'triangle', hlas: 0.1, na: 220 }); this.sum(0.05, { freq: 800, hlas: 0.1 }); break;
      case 'naTalir': this.ton(1400, 0.12, { typ: 'sine', hlas: 0.06 }); this.ton(2100, 0.2, { hlas: 0.03, zpozdeni: 0.02 }); break;
      case 'hotovo': this.ton(880, 0.12, { hlas: 0.12 }); this.ton(1320, 0.2, { hlas: 0.1, zpozdeni: 0.1 }); break;
      case 'spaleno': for (let i = 0; i < 3; i++) this.ton(420, 0.12, { typ: 'square', hlas: 0.08, zpozdeni: i * 0.16 }); break;
      case 'obslouzeno':
        this.ton(1046, 0.1, { typ: 'triangle', hlas: 0.12 });
        this.ton(1568, 0.3, { typ: 'triangle', hlas: 0.12, zpozdeni: 0.08 });
        this.sum(0.15, { freq: 6000, hlas: 0.08, zpozdeni: 0.05 });
        break;
      case 'napoj': this.ton(700, 0.08, { hlas: 0.1 }); this.ton(1050, 0.15, { hlas: 0.1, zpozdeni: 0.07 }); break;
      case 'tocit': this.sum(0.9, { freq: 600, q: 0.7, hlas: 0.12 }); break;
      case 'natoceno': this.ton(1200, 0.08, { hlas: 0.06 }); break;
      case 'prichod': this.ton(1318, 0.5, { hlas: 0.08 }); this.ton(1046, 0.6, { hlas: 0.07, zpozdeni: 0.18 }); break;
      case 'odchodNastvany': this.ton(220, 0.35, { typ: 'sawtooth', hlas: 0.07, na: 140 }); break;
      case 'chyba': this.ton(160, 0.15, { typ: 'square', hlas: 0.07 }); break;
      case 'kos': this.sum(0.25, { freq: 400, hlas: 0.25, typ: 'lowpass' }); break;
      case 'zachrana': this.sum(0.6, { freq: 1800, q: 0.5, hlas: 0.25 }); break;
      case 'rezerva': [523, 659, 784, 1046].forEach((f, i) => this.ton(f, 0.25, { typ: 'triangle', hlas: 0.1, zpozdeni: i * 0.09 })); break;
      case 'vyhra': [523, 659, 784, 1046, 1318].forEach((f, i) => this.ton(f, 0.35, { typ: 'triangle', hlas: 0.12, zpozdeni: i * 0.12 })); break;
      case 'prohra': [392, 330, 262].forEach((f, i) => this.ton(f, 0.45, { typ: 'triangle', hlas: 0.1, zpozdeni: i * 0.22 })); break;
      case 'klik': this.ton(800, 0.04, { typ: 'triangle', hlas: 0.06 }); break;
      case 'nakup': this.ton(1200, 0.08, { hlas: 0.1 }); this.ton(1800, 0.2, { hlas: 0.08, zpozdeni: 0.06 }); break;
      default: break;
    }
  }
}

/** Vibrace přes Android most nebo Vibration API. */
export function vibruj(ms) {
  try {
    if (window.Android?.vibrovat) window.Android.vibrovat(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch { /* nic */ }
}
