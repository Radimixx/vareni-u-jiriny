// Procedurální textury kreslené na <canvas> – žádné obrázky navíc, APK zůstane malé.
import * as THREE from 'three';

function platno(w, h, kresli) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  kresli(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Bílé metro obkládačky do kuchyně. */
export function obklad() {
  const t = platno(256, 256, (g, w, h) => {
    g.fillStyle = '#cfd6d8'; g.fillRect(0, 0, w, h);
    const bw = 64, bh = 32;
    for (let y = 0; y < h / bh; y++) {
      for (let x = -1; x < w / bw + 1; x++) {
        const ox = (y % 2) * bw / 2;
        const gx = x * bw + ox + 2, gy = y * bh + 2;
        const grad = g.createLinearGradient(gx, gy, gx, gy + bh);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#eef2f3');
        g.fillStyle = grad;
        g.fillRect(gx, gy, bw - 4, bh - 4);
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tmavá dlažba na podlahu kuchyně. */
export function dlazba() {
  const t = platno(256, 256, (g, w, h) => {
    g.fillStyle = '#2a2d31'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 52 + ((x * 7 + y * 13) % 5) * 4;
      g.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Dřevěná prkna (podlaha jídelny, prkénko). */
export function drevo(svetle = false) {
  const t = platno(256, 256, (g, w, h) => {
    const zaklad = svetle ? [196, 150, 100] : [120, 78, 48];
    for (let i = 0; i < 8; i++) {
      const d = (i * 37) % 20 - 10;
      g.fillStyle = `rgb(${zaklad[0] + d},${zaklad[1] + d},${zaklad[2] + d})`;
      g.fillRect(0, i * 32, w, 31);
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        const y = i * 32 + 4 + k * 5;
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y + 1);
        g.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Červenobílý kostkovaný ubrus – česká hospoda. */
export function ubrus() {
  const t = platno(128, 128, (g, w, h) => {
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(200,40,40,0.55)';
    for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, h); g.fillRect(0, i * 16, w, 16); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tapeta do jídelny. */
export function tapeta() {
  const t = platno(128, 128, (g, w, h) => {
    g.fillStyle = '#e9d3a8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dcbf8a';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, h);
    g.fillStyle = 'rgba(160,60,40,0.35)';
    for (let y = 16; y < h; y += 32) for (let x = 21; x < w; x += 32) {
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Textura se samotným textem / emoji (štítky ve spíži, tlačítka výčepu). */
export function stitek(text, { sirka = 256, vyska = 128, pozadi = 'rgba(255,255,255,0.92)', barva = '#3b2a20', velikost = 56, podtext = '' } = {}) {
  return platno(sirka, vyska, (g, w, h) => {
    if (pozadi) {
      g.fillStyle = pozadi;
      zaoblenyObdelnik(g, 4, 4, w - 8, h - 8, 22); g.fill();
    }
    g.fillStyle = barva;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${velikost}px system-ui, sans-serif`;
    g.fillText(text, w / 2, podtext ? h * 0.4 : h / 2);
    if (podtext) {
      g.font = `bold ${Math.round(velikost * 0.42)}px system-ui, sans-serif`;
      g.fillText(podtext, w / 2, h * 0.8);
    }
  });
}

export function zaoblenyObdelnik(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Kulatá textura pro částice (pára, kouř). */
export function oblacek() {
  return platno(64, 64, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, w);
  });
}

/** Výhled z okna – obloha a domy (emisivní, nepotřebuje světlo). */
export function vyhled() {
  return platno(256, 128, (g, w, h) => {
    const nebe = g.createLinearGradient(0, 0, 0, h);
    nebe.addColorStop(0, '#f7b267'); nebe.addColorStop(0.6, '#f4845f'); nebe.addColorStop(1, '#f27059');
    g.fillStyle = nebe; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5b3a4a';
    for (let x = 0; x < w; x += 28) {
      const v = 40 + ((x * 13) % 40);
      g.fillRect(x, h - v, 24, v);
      g.beginPath(); g.moveTo(x - 2, h - v); g.lineTo(x + 12, h - v - 14); g.lineTo(x + 26, h - v); g.fill();
    }
    g.fillStyle = '#ffd27a';
    for (let x = 6; x < w; x += 28) for (let y = h - 30; y < h - 6; y += 12) if ((x + y) % 3) g.fillRect(x, y, 5, 6);
  });
}
