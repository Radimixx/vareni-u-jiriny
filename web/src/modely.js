// Procedurální 3D modely: suroviny v různých fázích, hosté, nádobí.
import * as THREE from 'three';
import { surovina, KROKY } from './katalog.js';

// ---------------------------------------------------------------- materiály
const cacheMat = new Map();
export function mat(barva, { drsnost = 0.6, kov = 0, emise = null, pruhledne = 0 } = {}) {
  const k = `${barva}|${drsnost}|${kov}|${emise}|${pruhledne}`;
  if (!cacheMat.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color: barva, roughness: drsnost, metalness: kov });
    if (emise) { m.emissive = new THREE.Color(emise); m.emissiveIntensity = 1; }
    if (pruhledne) { m.transparent = true; m.opacity = pruhledne; m.depthWrite = false; }
    cacheMat.set(k, m);
  }
  return cacheMat.get(k);
}

const G = {
  koule: new THREE.SphereGeometry(1, 20, 14),
  koule2: new THREE.SphereGeometry(1, 12, 8),
  polokoule: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  valec: new THREE.CylinderGeometry(1, 1, 1, 22),
  kvadr: new THREE.BoxGeometry(1, 1, 1),
  kuzel: new THREE.ConeGeometry(1, 1, 16),
  kapsle: new THREE.CapsuleGeometry(1, 2, 6, 14),
  torus: new THREE.TorusGeometry(1, 0.18, 8, 24),
  polotorus: new THREE.TorusGeometry(1, 0.2, 8, 14, Math.PI),
};

function dil(geo, material, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- vzhled surovin
// tvar = syrový tvar; kousky = jak vypadá po nakrájení; uvareno = barva/tvar po tepelné úpravě.
const VZHLED = {
  chleb: { tvar: 'bochnik' },
  vejce: { tvar: 'vejce', uvarenoTvar: 'pulkaVejce' },
  sunka: { tvar: 'valec', r: 0.045, d: 0.13, kousky: 'disky', vnitrek: '#f3b3bb' },
  okurka: { tvar: 'kapsle', r: 0.024, d: 0.08, kousky: 'disky', vnitrek: '#cfe8a8' },
  cibule: { tvar: 'cibule', kousky: 'krouzky', vnitrek: '#f3ead6' },
  burt: { tvar: 'kapsle', r: 0.028, d: 0.07, kousky: 'disky', vnitrek: '#e7a08a' },
  brambory: { tvar: 'hlizy', uvareno: '#e9cf7a', kousky: 'kostky' },
  rizek: { tvar: 'placka', r: 0.06, v: 0.02, barvaSyra: '#e7a3a3', kousky: 'naklepat', uvareno: '#d9963a' },
  omacka: { tvar: 'mrkve', kousky: 'kostky', uvarenoTvar: 'omacka' },
  hovezi: { tvar: 'kvadr', s: [0.13, 0.07, 0.09], uvareno: '#6e3d24' },
  knedlik: { tvar: 'valec', r: 0.04, d: 0.15, lezi: true, uvarenoTvar: 'platkyKnedliku' },
  houby: { tvar: 'houby', kousky: 'platky', uvareno: '#7a5236' },
  smetana: { tvar: 'kelimek' },
  jahody: { tvar: 'jahody', kousky: 'pulky', vnitrek: '#ff8a96' },
  tvaroh: { tvar: 'miska' },
  toast: { tvar: 'kvadr', s: [0.1, 0.03, 0.1], uvareno: '#c98b3c' },
  avokado: { tvar: 'avokado', kousky: 'avoPulky' },
  kure: { tvar: 'kvadr', s: [0.11, 0.05, 0.07], kousky: 'kostky', uvareno: '#d9a15a' },
  ryze: { tvar: 'pytlik', uvarenoTvar: 'ryzeMiska' },
};

const SPALENO = '#1e1915';

/** Které kroky už má položka za sebou (pro vzhled). */
export function stadium(polozka, fazeSlotu = null) {
  const s = surovina(polozka.id);
  const hotovo = polozka.krok + (fazeSlotu === 'hotovo' || fazeSlotu === 'spaleno' ? 1 : 0);
  const kroky = s.kroky.slice(0, hotovo);
  return {
    nakrajeno: kroky.includes('krajet'),
    uvareno: kroky.includes('varit') || kroky.includes('pect'),
    spaleno: polozka.stav === 'spaleno' || fazeSlotu === 'spaleno',
  };
}
export const klicStadia = (id, st) => `${id}|${st.nakrajeno ? 1 : 0}${st.uvareno ? 1 : 0}${st.spaleno ? 1 : 0}`;

/** Vytvoří 3D model suroviny podle stadia. Rozměr cca 8–15 cm. */
export function modelSuroviny(id, st = { nakrajeno: false, uvareno: false, spaleno: false }) {
  const s = surovina(id);
  const v = VZHLED[id] || { tvar: 'koule' };
  let barva = v.barvaSyra || s.barva;
  if (st.uvareno && v.uvareno) barva = v.uvareno;
  if (st.spaleno) barva = SPALENO;
  const m = mat(barva, { drsnost: st.spaleno ? 1 : 0.55 });
  const vnitrek = st.spaleno ? m : mat(st.uvareno && v.uvareno ? v.uvareno : (v.vnitrek || barva), { drsnost: 0.6 });
  const g = new THREE.Group();

  if (st.uvareno && v.uvarenoTvar && !st.spaleno) {
    stavbaTvaru(g, v.uvarenoTvar, v, m, vnitrek);
  } else if (st.nakrajeno && v.kousky) {
    stavbaKousku(g, v.kousky, v, m, vnitrek);
  } else {
    stavbaTvaru(g, v.tvar, v, m, vnitrek);
  }
  g.userData.surovina = id;
  return g;
}

function stavbaTvaru(g, tvar, v, m, vnitrek) {
  switch (tvar) {
    case 'bochnik':
      g.add(dil(G.kapsle, m, 0.045, 0.03, 0.045, 0, 0.045));
      g.children[0].rotation.z = Math.PI / 2;
      g.add(dil(G.kvadr, mat('#e0b07a'), 0.002, 0.03, 0.06, 0.02, 0.07));
      break;
    case 'vejce':
      g.add(dil(G.koule, m, 0.03, 0.04, 0.03, 0, 0.04));
      break;
    case 'pulkaVejce':
      g.add(dil(G.polokoule, mat('#fbfbf6'), 0.032, 0.03, 0.032, -0.03, 0));
      g.add(dil(G.valec, mat('#f6b51e'), 0.016, 0.004, 0.016, -0.03, 0.002));
      g.add(dil(G.polokoule, mat('#fbfbf6'), 0.032, 0.03, 0.032, 0.035, 0));
      g.add(dil(G.valec, mat('#f6b51e'), 0.016, 0.004, 0.016, 0.035, 0.002));
      g.children.forEach((c, i) => { if (i % 2 === 0) c.rotation.x = Math.PI; c.position.y = i % 2 === 0 ? 0.03 : 0.031; });
      break;
    case 'valec': {
      const c = dil(G.valec, m, v.r, v.d, v.r, 0, v.r);
      c.rotation.z = Math.PI / 2;
      g.add(c);
      break;
    }
    case 'kapsle': {
      const c = dil(G.kapsle, m, v.r, v.d / 2, v.r, 0, v.r);
      c.rotation.z = Math.PI / 2;
      g.add(c);
      break;
    }
    case 'cibule':
      g.add(dil(G.koule, m, 0.045, 0.04, 0.045, 0, 0.04));
      g.add(dil(G.kuzel, m, 0.015, 0.03, 0.015, 0, 0.09));
      break;
    case 'hlizy':
      [[-0.03, 0, 0], [0.03, 0, 0.01], [0, 0, -0.035]].forEach(([x, , z], i) =>
        g.add(dil(G.koule2, m, 0.032 + i * 0.003, 0.026, 0.028, x, 0.026, z)));
      break;
    case 'placka':
      g.add(dil(G.valec, m, v.r, v.v, v.r * 0.8, 0, v.v / 2));
      break;
    case 'mrkve':
      [-0.03, 0, 0.03].forEach((z, i) => {
        const c = dil(G.kuzel, m, 0.016, 0.13, 0.016, 0, 0.016, z);
        c.rotation.z = Math.PI / 2 + (i - 1) * 0.15;
        g.add(c);
        const n = dil(G.kuzel, mat('#3f8f3a'), 0.01, 0.04, 0.01, -0.08, 0.02, z);
        n.rotation.z = Math.PI / 2;
        g.add(n);
      });
      break;
    case 'omacka':
      stavbaMisky(g, mat('#d98b45', { drsnost: 0.3 }));
      g.add(dil(G.koule2, mat('#ffffff'), 0.012, 0.006, 0.012, 0.015, 0.045, 0.01));
      break;
    case 'kvadr':
      g.add(dil(G.kvadr, m, v.s[0], v.s[1], v.s[2], 0, v.s[1] / 2));
      break;
    case 'platkyKnedliku':
      for (let i = 0; i < 4; i++) {
        const c = dil(G.valec, mat('#fbf4df'), 0.035, 0.012, 0.035, -0.045 + i * 0.03, 0.03);
        c.rotation.z = Math.PI / 2 - 0.25;
        g.add(c);
      }
      break;
    case 'houby':
      [[-0.03, 0], [0.03, 0.02], [0, -0.03]].forEach(([x, z]) => {
        g.add(dil(G.valec, mat('#efe3cf'), 0.009, 0.04, 0.009, x, 0.02, z));
        g.add(dil(G.polokoule, m, 0.028, 0.02, 0.028, x, 0.038, z));
      });
      break;
    case 'kelimek':
      g.add(dil(G.valec, mat('#ffffff'), 0.03, 0.07, 0.03, 0, 0.035));
      g.add(dil(G.valec, mat('#4aa3df'), 0.031, 0.02, 0.031, 0, 0.045));
      break;
    case 'jahody':
      [[-0.025, 0], [0.025, 0.01], [0, -0.025], [0.005, 0.03]].forEach(([x, z]) => {
        const c = dil(G.kuzel, m, 0.018, 0.035, 0.018, x, 0.02, z);
        c.rotation.x = Math.PI;
        g.add(c);
        g.add(dil(G.valec, mat('#2f8a2f'), 0.014, 0.004, 0.014, x, 0.039, z));
      });
      break;
    case 'miska':
      stavbaMisky(g, m);
      g.add(dil(G.koule2, m, 0.04, 0.02, 0.04, 0, 0.04));
      break;
    case 'avokado':
      g.add(dil(G.koule, m, 0.035, 0.045, 0.035, 0, 0.045));
      break;
    case 'pytlik':
      g.add(dil(G.kvadr, mat('#d9c9a0'), 0.07, 0.1, 0.05, 0, 0.05));
      g.add(dil(G.kvadr, mat('#c0392b'), 0.071, 0.025, 0.051, 0, 0.06));
      break;
    case 'ryzeMiska':
      stavbaMisky(g, mat('#ffffff', { drsnost: 0.9 }));
      g.add(dil(G.koule2, mat('#fdfdfb', { drsnost: 0.95 }), 0.045, 0.03, 0.045, 0, 0.04));
      break;
    default:
      g.add(dil(G.koule, m, 0.04, 0.04, 0.04, 0, 0.04));
  }
}

function stavbaMisky(g, obsah) {
  const miska = dil(G.valec, mat('#f2f2ee', { drsnost: 0.3 }), 0.055, 0.04, 0.055, 0, 0.02);
  g.add(miska);
  g.add(dil(G.valec, obsah, 0.048, 0.005, 0.048, 0, 0.041));
}

function stavbaKousku(g, druh, v, m, vnitrek) {
  const n = 5;
  switch (druh) {
    case 'disky':
      for (let i = 0; i < n; i++) {
        const r = (v.r || 0.03) * 0.95;
        const c = dil(G.valec, vnitrek, r, 0.008, r, (i - 2) * r * 0.9, 0.006 + i * 0.002, Math.sin(i) * 0.01);
        g.add(c);
        const okraj = dil(G.torus, m, r, r, 0.03, c.position.x, c.position.y, c.position.z);
        okraj.rotation.x = Math.PI / 2;
        g.add(okraj);
      }
      break;
    case 'krouzky':
      for (let i = 0; i < 4; i++) {
        const t = dil(G.torus, vnitrek, 0.035 - i * 0.006, 0.035 - i * 0.006, 0.05, (i - 1.5) * 0.02, 0.006, (i % 2) * 0.015);
        t.rotation.x = Math.PI / 2;
        g.add(t);
      }
      break;
    case 'kostky':
      for (let i = 0; i < 9; i++) {
        const x = ((i % 3) - 1) * 0.024, z = (Math.floor(i / 3) - 1) * 0.024;
        g.add(dil(G.kvadr, i % 2 ? m : vnitrek, 0.02, 0.02, 0.02, x, 0.01 + (i === 4 ? 0.018 : 0), z));
      }
      break;
    case 'platky':
      for (let i = 0; i < 5; i++) {
        const c = dil(G.polokoule, m, 0.028, 0.006, 0.02, (i - 2) * 0.022, 0.004, (i % 2) * 0.015);
        g.add(c);
      }
      break;
    case 'naklepat':
      g.add(dil(G.valec, m, 0.08, 0.008, 0.065, 0, 0.004));
      break;
    case 'pulky':
      for (let i = 0; i < 5; i++) {
        const c = dil(G.polokoule, vnitrek, 0.018, 0.012, 0.018, (i - 2) * 0.024, 0.0, (i % 2) * 0.02);
        g.add(c);
      }
      break;
    case 'avoPulky':
      for (const x of [-0.035, 0.035]) {
        const p = dil(G.polokoule, mat('#c9dc7a'), 0.032, 0.02, 0.042, x, 0);
        g.add(p);
        g.add(dil(G.koule2, mat('#6b3e1e'), 0.014, 0.01, 0.014, x, 0.016));
      }
      break;
    default:
      stavbaTvaru(g, v.tvar, v, m, vnitrek);
  }
}

// ---------------------------------------------------------------- nádobí
export function talir() {
  const body = [[0, 0], [0.11, 0], [0.125, 0.012], [0.14, 0.02], [0.135, 0.022], [0.11, 0.008], [0, 0.008]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(body, 32), mat('#fbfbf8', { drsnost: 0.2 }));
  m.receiveShadow = true; m.castShadow = true;
  return m;
}

export function panev() {
  const g = new THREE.Group();
  g.add(dil(G.valec, mat('#26272b', { drsnost: 0.4, kov: 0.6 }), 0.13, 0.04, 0.13, 0, 0.02));
  g.add(dil(G.valec, mat('#3a3c42', { drsnost: 0.25, kov: 0.4 }), 0.115, 0.002, 0.115, 0, 0.041));
  const rukojet = dil(G.kvadr, mat('#151515', { drsnost: 0.7 }), 0.2, 0.025, 0.03, 0.22, 0.04);
  g.add(rukojet);
  return g;
}

export function sklenice(barvaNapoje) {
  const g = new THREE.Group();
  const sklo = dil(G.valec, mat('#dff3ff', { drsnost: 0.05, pruhledne: 0.28 }), 0.04, 0.14, 0.04, 0, 0.07);
  sklo.castShadow = false;
  const napoj = dil(G.valec, mat(barvaNapoje, { drsnost: 0.2 }), 0.036, 1, 0.036, 0, 0);
  napoj.name = 'napoj';
  const pena = dil(G.valec, mat('#fffaf0', { drsnost: 0.9 }), 0.037, 0.02, 0.037, 0, 0);
  pena.name = 'pena';
  g.add(napoj, pena, sklo);
  nastavNapln(g, 1);
  return g;
}

export function nastavNapln(skl, podil) {
  const p = Math.max(0.001, Math.min(1, podil));
  const napoj = skl.getObjectByName('napoj');
  const pena = skl.getObjectByName('pena');
  const h = 0.12 * p;
  napoj.scale.y = h; napoj.position.y = 0.006 + h / 2;
  pena.position.y = 0.006 + h + 0.008;
  pena.visible = p > 0.2;
}

// ---------------------------------------------------------------- postavičky hostů
export function postava(typ) {
  const g = new THREE.Group();
  const kuze = mat(typ.kuze, { drsnost: 0.7 });
  const tricko = mat(typ.tricko, { drsnost: 0.8 });
  const kalhoty = mat(typ.kalhoty, { drsnost: 0.85 });
  const vlasy = mat(typ.vlasy, { drsnost: 0.9 });
  const cerna = mat('#1a1a1a', { drsnost: 0.3 });

  // nohy
  for (const x of [-0.09, 0.09]) g.add(dil(G.valec, kalhoty, 0.07, 0.8, 0.07, x, 0.4));
  // trup
  const trup = new THREE.Group();
  trup.name = 'trup';
  trup.position.y = 0.8;
  trup.add(dil(G.kapsle, tricko, 0.19, 0.17, 0.14, 0, 0.3));
  // ruce
  for (const x of [-0.26, 0.26]) {
    const ruka = new THREE.Group();
    ruka.position.set(x, 0.5, 0);
    ruka.add(dil(G.kapsle, tricko, 0.055, 0.12, 0.055, 0, -0.15));
    ruka.add(dil(G.koule2, kuze, 0.05, 0.05, 0.05, 0, -0.32));
    ruka.rotation.z = x < 0 ? -0.12 : 0.12;
    ruka.name = x < 0 ? 'rukaL' : 'rukaP';
    trup.add(ruka);
  }
  // hlava
  const hlava = new THREE.Group();
  hlava.name = 'hlava';
  hlava.position.y = 0.78;
  hlava.add(dil(G.koule, kuze, 0.15, 0.17, 0.15, 0, 0));
  hlava.add(dil(G.koule2, kuze, 0.03, 0.035, 0.03, 0, -0.01, 0.15)); // nos
  for (const x of [-0.055, 0.055]) {
    hlava.add(dil(G.koule2, mat('#ffffff', { drsnost: 0.2 }), 0.03, 0.03, 0.015, x, 0.04, 0.135));
    hlava.add(dil(G.koule2, cerna, 0.016, 0.018, 0.01, x, 0.04, 0.148));
  }
  // pusa – torus, jehož natočení ukazuje náladu
  const pusa = dil(G.polotorus, mat('#8a2b2b'), 0.045, 0.045, 0.06, 0, -0.07, 0.13);
  pusa.name = 'pusa';
  hlava.add(pusa);
  // obočí
  for (const x of [-0.055, 0.055]) {
    const o = dil(G.kvadr, vlasy, 0.05, 0.012, 0.01, x, 0.09, 0.14);
    o.name = x < 0 ? 'oboL' : 'oboP';
    hlava.add(o);
  }
  // účes
  switch (typ.uces) {
    case 'kratke': hlava.add(dil(G.polokoule, vlasy, 0.158, 0.12, 0.158, 0, 0.04)); break;
    case 'dlouhe':
      hlava.add(dil(G.polokoule, vlasy, 0.16, 0.13, 0.16, 0, 0.04));
      hlava.add(dil(G.kvadr, vlasy, 0.3, 0.32, 0.1, 0, -0.08, -0.1));
      break;
    case 'plesaty':
      { const t = dil(G.torus, vlasy, 0.14, 0.14, 0.2, 0, 0.02, -0.02); t.rotation.x = Math.PI / 2 + 0.4; hlava.add(t); }
      break;
    case 'satek':
      hlava.add(dil(G.polokoule, mat(typ.satek), 0.165, 0.14, 0.165, 0, 0.03));
      hlava.add(dil(G.kuzel, mat(typ.satek), 0.05, 0.08, 0.03, 0, -0.1, -0.13));
      break;
    case 'cepice':
      hlava.add(dil(G.polokoule, mat(typ.cepice), 0.165, 0.16, 0.165, 0, 0.05));
      hlava.add(dil(G.koule2, mat('#ffffff'), 0.04, 0.04, 0.04, 0, 0.22));
      break;
    case 'helma':
      hlava.add(dil(G.polokoule, mat(typ.helma, { drsnost: 0.3 }), 0.175, 0.15, 0.175, 0, 0.05));
      hlava.add(dil(G.valec, mat(typ.helma, { drsnost: 0.3 }), 0.21, 0.015, 0.21, 0, 0.05));
      break;
    case 'culik':
      hlava.add(dil(G.polokoule, vlasy, 0.158, 0.13, 0.158, 0, 0.04));
      hlava.add(dil(G.koule2, vlasy, 0.06, 0.09, 0.06, 0, 0.02, -0.19));
      break;
    default: break;
  }
  if (typ.bryle) {
    for (const x of [-0.055, 0.055]) {
      const b = dil(G.torus, cerna, 0.035, 0.035, 0.05, x, 0.04, 0.155);
      hlava.add(b);
    }
    hlava.add(dil(G.kvadr, cerna, 0.04, 0.006, 0.006, 0, 0.045, 0.158));
  }
  if (typ.vousy) hlava.add(dil(G.koule2, vlasy, 0.11, 0.07, 0.07, 0, -0.1, 0.08));
  trup.add(hlava);
  g.add(trup);
  return g;
}

/** Nastaví mimiku podle nálady (1 = spokojený, 0 = naštvaný). */
export function nastavNaladu(p, nalada) {
  const hlava = p.getObjectByName('hlava');
  const pusa = p.getObjectByName('pusa');
  if (!hlava || !pusa) return;
  // úsměv = dolní polovina torusu, mračení = horní
  const usmev = nalada > 0.55;
  pusa.rotation.z = usmev ? Math.PI : 0;
  pusa.position.y = usmev ? -0.055 : -0.09;
  pusa.scale.y = nalada > 0.3 && nalada <= 0.55 ? 0.012 : 0.045;
  const o = (1 - nalada) * 0.5;
  const l = p.getObjectByName('oboL'), r = p.getObjectByName('oboP');
  if (l) l.rotation.z = -o; if (r) r.rotation.z = o;
}

export { G, dil };
export const krokStanice = (k) => KROKY[k].stanice;
