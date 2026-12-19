// 3D svět „Vaření u Jiřiny“ – kuchyně z pohledu kuchaře, jídelna s hosty, ruce, částice.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { NAPOJE, TYPY_HOSTU, napoj, recept, surovina } from './katalog.js';
import { stejne } from './engine.js';
import {
  G, dil, klicStadia, mat, modelSuroviny, nastavNaladu, nastavNapln, panev, postava, sklenice, stadium, talir,
} from './modely.js';
import * as T from './textury.js';

const SEDADLA_X = [-0.84, -0.28, 0.28, 0.84];
export const POHLEDY = {
  okno: { yaw: 0, pitch: -0.1 },
  linka: { yaw: Math.PI / 2, pitch: -0.55 },
  spiz: { yaw: -Math.PI / 2, pitch: -0.22 },
  trouba: { yaw: Math.PI, pitch: -0.25 },
};

export class Svet {
  constructor(canvas, kvalita = 'vysoka') {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: kvalita !== 'nizka', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1b1512');
    this.scene.fog = new THREE.Fog('#2a1d16', 7, 16);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.03, 40);
    this.camera.position.set(0, 1.62, 0.05);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.yaw = 0; this.pitch = -0.2;
    this.cilYaw = null; this.cilPitch = null;

    this.interaktivni = [];
    this.raycaster = new THREE.Raycaster();
    this.cas = 0;

    this.svetla();
    this.kuchyne();
    this.jidelna();
    this.ruce();
    this.castice();
    this.nastavKvalitu(kvalita);
    this.dynamika = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  nastavKvalitu(kvalita) {
    this.kvalita = kvalita;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(kvalita === 'vysoka' ? Math.min(2, dpr) : kvalita === 'stredni' ? Math.min(1.5, dpr) : 1);
    this.renderer.shadowMap.enabled = kvalita === 'vysoka';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.hlavniSvetlo.castShadow = kvalita === 'vysoka';
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // na úzkém displeji (na výšku) rozšíříme zorné pole
    this.camera.fov = w < h ? 88 : 72;
    this.camera.updateProjectionMatrix();
  }

  // ================================================================ statická scéna
  svetla() {
    this.scene.add(new THREE.HemisphereLight('#fff4e6', '#3a2a22', 0.55));
    const s = new THREE.DirectionalLight('#fff1dc', 1.6);
    s.position.set(1.5, 3.2, 1.2);
    s.target.position.set(0, 0.9, -0.2);
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.camera.left = -2.5; s.shadow.camera.right = 2.5;
    s.shadow.camera.top = 2.5; s.shadow.camera.bottom = -2.5;
    s.shadow.camera.near = 0.5; s.shadow.camera.far = 8;
    s.shadow.bias = -0.0008;
    this.scene.add(s, s.target);
    this.hlavniSvetlo = s;
    // stropní světla kuchyně
    for (const [x, z] of [[-0.8, 0.5], [0.8, 0.5], [0, -0.6]]) {
      const p = new THREE.PointLight('#ffe7c4', 0.9, 4, 1.6);
      p.position.set(x, 2.35, z);
      this.scene.add(p);
    }
    // teplá světla jídelny
    for (const [x, z] of [[-1.6, -3.2], [1.6, -3.2], [0, -5]]) {
      const p = new THREE.PointLight('#ffb766', 1.6, 6, 1.5);
      p.position.set(x, 2.3, z);
      this.scene.add(p);
    }
  }

  box(w, h, d, material, x, y, z, stin = true) {
    const m = new THREE.Mesh(G.kvadr, material);
    m.scale.set(w, h, d); m.position.set(x, y, z);
    m.castShadow = stin; m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  kuchyne() {
    const nerez = mat('#c9ced3', { drsnost: 0.32, kov: 0.75 });
    const nerezTmavy = mat('#8d949b', { drsnost: 0.4, kov: 0.7 });
    const skrinka = mat('#2e3b3f', { drsnost: 0.55 });

    // podlaha a strop
    const tDlazba = T.dlazba(); tDlazba.repeat.set(6, 6);
    const podlaha = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshStandardMaterial({ map: tDlazba, roughness: 0.6 }));
    podlaha.rotation.x = -Math.PI / 2; podlaha.position.set(0, 0, 0.45); podlaha.receiveShadow = true;
    this.scene.add(podlaha);
    this.box(3.2, 0.05, 3.6, mat('#f2efe9', { drsnost: 0.9 }), 0, 2.6, 0.45, false);

    // stěny s obkladem
    const tObklad = T.obklad(); tObklad.repeat.set(5, 4);
    const obklad = new THREE.MeshStandardMaterial({ map: tObklad, roughness: 0.25 });
    const stenaL = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), obklad);
    stenaL.position.set(-1.6, 1.3, 0.45); stenaL.rotation.y = Math.PI / 2; stenaL.receiveShadow = true;
    const stenaP = stenaL.clone(); stenaP.position.x = 1.6; stenaP.rotation.y = -Math.PI / 2;
    const stenaZ = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), obklad);
    stenaZ.position.set(0, 1.3, 2.25); stenaZ.rotation.y = Math.PI; stenaZ.receiveShadow = true;
    this.scene.add(stenaL, stenaP, stenaZ);

    // přední stěna s výdejním oknem (otvor x -1.3..1.3, y 1.05..2.15)
    const st = mat('#e9e4dc', { drsnost: 0.8 });
    this.box(0.3, 2.6, 0.12, st, -1.45, 1.3, -1.3);
    this.box(0.3, 2.6, 0.12, st, 1.45, 1.3, -1.3);
    this.box(3.2, 0.2, 0.12, st, 0, 2.5, -1.3);

    // VÝDEJNÍ PULT (průchozí)
    this.box(2.9, 0.06, 0.62, nerez, 0, 1.0, -1.1);
    this.box(2.9, 0.97, 0.5, skrinka, 0, 0.485, -1.05);
    // lišta na objednávky
    this.box(2.4, 0.025, 0.03, nerezTmavy, 0, 2.0, -1.18);
    // výdejní lampa (svítí podle vylepšení)
    this.lampa = this.box(2.2, 0.05, 0.16, mat('#30343a', { drsnost: 0.4, kov: 0.5 }), 0, 2.3, -1.0, false);
    this.lampaZare = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.12), mat('#ff9f43', { emise: '#ff7b1c' }));
    this.lampaZare.rotation.x = Math.PI / 2; this.lampaZare.position.set(0, 2.273, -1.0);
    this.scene.add(this.lampaZare);

    // LEVÁ LINKA (prkénka + plotna)
    this.box(0.62, 0.05, 2.5, nerez, -1.25, 0.92, 0.45);
    this.box(0.58, 0.88, 2.5, skrinka, -1.27, 0.45, 0.45);
    this.box(0.04, 0.6, 2.5, nerezTmavy, -1.58, 1.25, 0.45); // zadní lem
    // digestoř nad plotnou
    this.box(0.7, 0.35, 1.5, nerez, -1.28, 2.3, 0.95);
    // police s kořením
    this.box(0.18, 0.03, 1.2, mat('#6d4c41'), -1.5, 1.6, -0.2);
    const koreni = ['#c0392b', '#f39c12', '#27ae60', '#8e44ad', '#d35400'];
    koreni.forEach((b, i) => this.box(0.06, 0.12, 0.06, mat(b, { drsnost: 0.4 }), -1.5, 1.68, -0.65 + i * 0.22));

    // ZADNÍ STĚNA (trouby) – pracovní deska
    this.box(3.0, 0.05, 0.6, nerez, 0, 0.92, 1.92);
    this.box(3.0, 0.88, 0.58, skrinka, 0, 0.45, 1.94);
    // lednice (dekorace)
    this.box(0.7, 2.0, 0.6, mat('#dfe3e6', { drsnost: 0.25, kov: 0.4 }), 1.15, 1.0, 1.92);
    this.box(0.03, 0.6, 0.03, nerezTmavy, 0.82, 1.3, 1.6);

    // PRAVÁ STĚNA – spíž (police)
    const drevo = new THREE.MeshStandardMaterial({ map: T.drevo(true), roughness: 0.7 });
    for (const y of [0.5, 0.95, 1.4, 1.85]) this.box(0.42, 0.035, 2.3, drevo, 1.36, y, 0.35);
    this.box(0.42, 1.9, 0.035, drevo, 1.36, 0.95, -0.8);
    this.box(0.42, 1.9, 0.035, drevo, 1.36, 0.95, 1.5);

    // VÝČEP – pultík vpravo vpředu
    const vycep = new THREE.Group();
    vycep.position.set(1.12, 0, -0.82);
    vycep.rotation.y = -0.6;
    const kv = (w, h, d, m, x, y, z) => { const b = dil(G.kvadr, m, w, h, d, x, y, z); vycep.add(b); return b; };
    kv(0.62, 0.95, 0.45, skrinka, 0, 0.475, 0);
    kv(0.64, 0.04, 0.47, nerez, 0, 0.97, 0);
    kv(0.5, 0.02, 0.2, nerezTmavy, 0, 0.995, 0.08); // odkapávač
    kv(0.1, 0.55, 0.1, mat('#b87333', { drsnost: 0.25, kov: 0.9 }), 0, 1.27, -0.12); // měděný sloup
    kv(0.52, 0.08, 0.1, mat('#b87333', { drsnost: 0.25, kov: 0.9 }), 0, 1.5, -0.12);
    this.scene.add(vycep);
    this.vycep = vycep;

    // KOŠ – vlevo vpředu
    const kos = new THREE.Group();
    kos.position.set(-1.12, 0, -0.75);
    kos.add(dil(G.valec, mat('#55606a', { drsnost: 0.35, kov: 0.6 }), 0.19, 0.78, 0.19, 0, 0.39));
    kos.add(dil(G.valec, mat('#2d3238', { drsnost: 0.4, kov: 0.5 }), 0.2, 0.04, 0.2, 0, 0.8));
    const kosStitek = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.stitek('🗑️', { velikost: 70, sirka: 128, vyska: 128 }) }));
    kosStitek.scale.set(0.16, 0.16, 1); kosStitek.position.set(0, 0.98, 0);
    kos.add(kosStitek);
    this.scene.add(kos);
    this.registruj(this.hitBox(0.45, 0.6, 0.45, -1.12, 0.75, -0.75), { typ: 'kos' });
  }

  jidelna() {
    const tPodlaha = T.drevo(); tPodlaha.repeat.set(4, 4);
    const podlaha = new THREE.Mesh(new THREE.PlaneGeometry(7, 6.5), new THREE.MeshStandardMaterial({ map: tPodlaha, roughness: 0.75 }));
    podlaha.rotation.x = -Math.PI / 2; podlaha.position.set(0, 0, -4.6); podlaha.receiveShadow = true;
    this.scene.add(podlaha);
    const tTapeta = T.tapeta(); tTapeta.repeat.set(6, 2);
    const tapeta = new THREE.MeshStandardMaterial({ map: tTapeta, roughness: 0.9 });
    const zadni = new THREE.Mesh(new THREE.PlaneGeometry(7, 3), tapeta);
    zadni.position.set(0, 1.5, -7.8);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 3), tapeta);
    l.position.set(-3.5, 1.5, -4.6); l.rotation.y = Math.PI / 2;
    const p = l.clone(); p.position.x = 3.5; p.rotation.y = -Math.PI / 2;
    this.scene.add(zadni, l, p);
    // dřevěný obklad dole
    const obklad = mat('#5d3a24', { drsnost: 0.7 });
    this.box(7, 0.9, 0.04, obklad, 0, 0.45, -7.78, false);
    this.box(0.04, 0.9, 6.5, obklad, -3.48, 0.45, -4.6, false);
    this.box(0.04, 0.9, 6.5, obklad, 3.48, 0.45, -4.6, false);
    this.box(7, 0.05, 6.5, mat('#3a2a20', { drsnost: 0.9 }), 0, 3.0, -4.6, false);
    // okna s výhledem
    const vyhled = new THREE.MeshBasicMaterial({ map: T.vyhled() });
    for (const x of [-2, 0, 2]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.1), vyhled);
      o.position.set(x, 1.7, -7.76);
      this.scene.add(o);
      this.box(1.4, 0.06, 0.08, mat('#f5f0e6'), x, 1.17, -7.72, false);
      this.box(0.05, 1.1, 0.05, mat('#f5f0e6'), x, 1.7, -7.72, false);
    }
    // bar na straně hostů
    this.box(2.9, 0.06, 0.4, mat('#6d4c41', { drsnost: 0.4 }), 0, 1.06, -1.55);
    this.box(2.9, 1.03, 0.25, mat('#4e342e', { drsnost: 0.6 }), 0, 0.515, -1.62);
    // stoly s ubrusy
    const tUbrus = T.ubrus(); tUbrus.repeat.set(2, 2);
    const ubrus = new THREE.MeshStandardMaterial({ map: tUbrus, roughness: 0.9 });
    this.kytky = [];
    for (const [x, z] of [[-2.2, -3.6], [0, -4.4], [2.2, -3.6], [-1.4, -6.2], [1.4, -6.2]]) {
      const desk = dil(G.valec, ubrus, 0.55, 0.04, 0.55, x, 0.76, z);
      this.scene.add(desk);
      this.scene.add(dil(G.valec, mat('#3b2a20'), 0.05, 0.74, 0.05, x, 0.37, z));
      for (const a of [0, Math.PI]) {
        const zx = x + Math.cos(a) * 0.8, zz = z + Math.sin(a) * 0.8;
        this.scene.add(dil(G.kvadr, mat('#6d4c41'), 0.4, 0.05, 0.4, zx, 0.46, zz));
        this.scene.add(dil(G.kvadr, mat('#6d4c41'), 0.05, 0.5, 0.4, zx + Math.cos(a) * 0.18, 0.72, zz));
      }
      const kytka = new THREE.Group();
      kytka.add(dil(G.valec, mat('#3d7ea6', { drsnost: 0.2 }), 0.05, 0.14, 0.05, 0, 0.07));
      for (let i = 0; i < 5; i++) kytka.add(dil(G.koule2, mat(['#e74c3c', '#f1c40f', '#ffffff'][i % 3]), 0.035, 0.035, 0.035, Math.cos(i) * 0.04, 0.18, Math.sin(i) * 0.04));
      kytka.position.set(x, 0.78, z);
      kytka.visible = false;
      this.scene.add(kytka);
      this.kytky.push(kytka);
    }
    // kachlová kamna (dekorace 3)
    this.kamna = new THREE.Group();
    this.kamna.add(dil(G.kvadr, mat('#2e6b4f', { drsnost: 0.3 }), 0.9, 1.9, 0.6, 0, 0.95, 0));
    this.kamna.add(dil(G.kvadr, mat('#1c1c1c'), 0.3, 0.25, 0.02, 0, 0.6, 0.31));
    this.kamna.add(dil(G.kvadr, mat('#ff7a1a', { emise: '#ff5a00' }), 0.24, 0.18, 0.01, 0, 0.6, 0.315));
    this.kamna.position.set(-2.9, 0, -6.9);
    this.kamna.visible = false;
    this.scene.add(this.kamna);
    // obrazy a lampy
    for (const x of [-1.2, 1.2]) {
      this.box(0.6, 0.45, 0.03, mat('#8b5a2b'), x, 2.1, -7.75, false);
      this.box(0.5, 0.35, 0.01, mat(x < 0 ? '#3c6e71' : '#d4a373'), x, 2.1, -7.73, false);
    }
    for (const [x, z] of [[-1.6, -3.2], [1.6, -3.2], [0, -5]]) {
      this.scene.add(dil(G.valec, mat('#2b2b2b'), 0.005, 0.6, 0.005, x, 2.7, z));
      this.scene.add(dil(G.kuzel, mat('#c0392b', { drsnost: 0.4 }), 0.18, 0.16, 0.18, x, 2.35, z));
      this.scene.add(dil(G.koule2, mat('#fff3c4', { emise: '#ffd27a' }), 0.05, 0.05, 0.05, x, 2.28, z));
    }
  }

  /** Neviditelný box, na který se klepe (větší než model → snazší trefa prstem). */
  hitBox(w, h, d, x, y, z, rodic = this.scene) {
    const m = new THREE.Mesh(G.kvadr, new THREE.MeshBasicMaterial({ visible: false }));
    m.scale.set(w, h, d); m.position.set(x, y, z);
    rodic.add(m);
    return m;
  }
  registruj(mesh, akce) { mesh.userData.akce = akce; this.interaktivni.push(mesh); }

  // ================================================================ ruce kuchaře
  ruce() {
    const kuze = mat('#f0c6a0', { drsnost: 0.65 });
    const rukav = mat('#fdfdfb', { drsnost: 0.85 });
    const vyrob = (strana) => {
      const g = new THREE.Group();
      const predlokti = dil(G.kapsle, rukav, 0.045, 0.14, 0.045, 0, 0, 0.12);
      predlokti.rotation.x = Math.PI / 2;
      const dlan = dil(G.koule, kuze, 0.05, 0.03, 0.065, 0, 0, -0.06);
      const palec = dil(G.kapsle, kuze, 0.016, 0.025, 0.016, -0.045 * strana, 0.005, -0.06);
      palec.rotation.z = 0.9 * strana;
      g.add(predlokti, dlan, palec);
      for (let i = 0; i < 4; i++) {
        const prst = dil(G.kapsle, kuze, 0.012, 0.025, 0.012, (-0.03 + i * 0.02) * strana, 0, -0.12);
        prst.rotation.x = Math.PI / 2 + 0.3;
        g.add(prst);
      }
      g.traverse((o) => { o.castShadow = false; });
      return g;
    };
    this.rukaP = vyrob(1);
    this.rukaL = vyrob(-1);
    this.rukaPZaklad = new THREE.Vector3(0.21, -0.23, -0.4);
    this.rukaLZaklad = new THREE.Vector3(-0.24, -0.26, -0.42);
    this.rukaP.scale.setScalar(0.78);
    this.rukaL.scale.setScalar(0.78);
    this.rukaP.position.copy(this.rukaPZaklad);
    this.rukaL.position.copy(this.rukaLZaklad);
    this.rukaP.rotation.set(-0.25, -0.3, 0.15);
    this.rukaL.rotation.set(-0.25, 0.3, -0.15);
    this.drzeno = new THREE.Group();
    this.drzeno.position.set(0, 0.035, -0.07);
    this.rukaP.add(this.drzeno);
    this.camera.add(this.rukaP, this.rukaL);
    this.vypad = 0; // animace natažení ruky
    this.klicRuky = '';
  }

  // ================================================================ částice
  castice() {
    const tex = T.oblacek();
    this.pool = [];
    for (let i = 0; i < 70; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      this.scene.add(s);
      this.pool.push({ s, zivot: 0, max: 1, v: new THREE.Vector3() });
    }
  }
  emituj(pozice, barva, { rychlost = 0.25, velikost = 0.08, zivot = 1.4, rozptyl = 0.05 } = {}) {
    const c = this.pool.find((p) => p.zivot <= 0);
    if (!c) return;
    c.s.position.set(pozice.x + (Math.random() - 0.5) * rozptyl, pozice.y, pozice.z + (Math.random() - 0.5) * rozptyl);
    c.s.material.color.set(barva);
    c.s.scale.setScalar(velikost);
    c.v.set((Math.random() - 0.5) * 0.04, rychlost, (Math.random() - 0.5) * 0.04);
    c.zivot = c.max = zivot;
    c.vel = velikost;
    c.s.visible = true;
  }
  aktualizujCastice(dt) {
    for (const c of this.pool) {
      if (c.zivot <= 0) continue;
      c.zivot -= dt;
      if (c.zivot <= 0) { c.s.visible = false; continue; }
      const t = 1 - c.zivot / c.max;
      c.s.position.addScaledVector(c.v, dt);
      c.s.scale.setScalar(c.vel * (1 + t * 2.2));
      c.s.material.opacity = Math.sin(t * Math.PI) * 0.55;
    }
  }

  // ================================================================ dynamická část (podle dne)
  /** Postaví stanice, talíře, výčep a spíž podle enginu (nebo ukázkově, když engine není). */
  postavDen(engine, urovne = {}) {
    if (this.dynamika) {
      this.scene.remove(this.dynamika);
      this.interaktivni = this.interaktivni.filter((m) => !m.userData.dynamicky);
    }
    const d = new THREE.Group();
    this.dynamika = d;
    this.scene.add(d);
    this.hosteMapa = new Map();
    this.slotyV = [];
    this.talireV = [];
    this.kohoutyV = [];
    this.listkyV = new Map();

    const sloty = engine ? engine.sloty : [
      { stanice: 'prkenko', poradi: 0 }, { stanice: 'plotna', poradi: 0 }, { stanice: 'plotna', poradi: 1 },
    ];
    const talire = engine ? engine.talire : [0, 1, 2].map((index) => ({ index, slozky: [] }));
    const kohouty = engine ? engine.kohouty : [{ index: 0 }];
    const spiz = engine ? engine.spiz : [];
    const napoje = engine ? engine.k.napoje : NAPOJE.slice(0, 2);

    const reg = (mesh, akce) => { mesh.userData.dynamicky = true; this.registruj(mesh, akce); };
    const drevo = new THREE.MeshStandardMaterial({ map: T.drevo(true), roughness: 0.6 });

    // --- stanice
    sloty.forEach((s, i) => {
      const g = new THREE.Group();
      let kotva; // kde leží jídlo (lokálně)
      if (s.stanice === 'prkenko') {
        g.position.set(-1.2, 0.945, -0.45 + s.poradi * 0.42);
        g.add(dil(G.kvadr, drevo, 0.32, 0.025, 0.4, 0, 0.012, 0));
        const nuz = new THREE.Group();
        nuz.add(dil(G.kvadr, mat('#e8ecef', { drsnost: 0.15, kov: 0.9 }), 0.025, 0.004, 0.18, 0, 0, -0.05));
        nuz.add(dil(G.kvadr, mat('#222222'), 0.03, 0.02, 0.09, 0, 0, 0.08));
        nuz.position.set(0.12, 0.035, 0);
        g.add(nuz);
        g.userData.nuz = nuz;
        kotva = new THREE.Vector3(-0.02, 0.026, 0);
      } else if (s.stanice === 'plotna') {
        g.position.set(-1.25, 0.945, 0.48 + s.poradi * 0.36);
        g.add(dil(G.valec, mat('#111111', { drsnost: 0.3 }), 0.15, 0.01, 0.15, 0, 0.005, 0));
        const zare = dil(G.torus, mat('#ff4d00', { emise: '#ff3a00' }), 0.11, 0.11, 0.2, 0, 0.012, 0);
        zare.rotation.x = Math.PI / 2;
        zare.visible = false;
        g.add(zare);
        g.userData.zare = zare;
        const pan = panev();
        pan.position.y = 0.012;
        pan.rotation.y = -Math.PI / 2 + 0.3;
        g.add(pan);
        kotva = new THREE.Vector3(0, 0.055, 0);
      } else {
        g.position.set(-0.36 + s.poradi * 0.72, 0.945, 1.86);
        g.rotation.y = Math.PI;
        g.add(dil(G.kvadr, mat('#20242a', { drsnost: 0.35, kov: 0.5 }), 0.62, 0.5, 0.5, 0, 0.25, 0));
        const vnitrek = dil(G.kvadr, mat('#3a1d0e', { emise: '#000000' }), 0.5, 0.32, 0.4, 0, 0.24, 0.03);
        g.add(vnitrek);
        g.userData.vnitrek = vnitrek;
        g.add(dil(G.kvadr, mat('#9fd3ff', { drsnost: 0.05, pruhledne: 0.22 }), 0.52, 0.34, 0.01, 0, 0.24, 0.255));
        g.add(dil(G.kvadr, mat('#c9ced3', { kov: 0.8, drsnost: 0.3 }), 0.4, 0.025, 0.03, 0, 0.45, 0.27));
        g.add(dil(G.kvadr, mat('#555555', { kov: 0.6 }), 0.45, 0.01, 0.35, 0, 0.12, 0.02)); // rošt
        kotva = new THREE.Vector3(0, 0.13, 0.03);
      }
      const jidlo = new THREE.Group();
      jidlo.position.copy(kotva);
      g.add(jidlo);
      // ukazatel průběhu nad stanicí
      const uk = this.ukazatel();
      uk.position.set(kotva.x, s.stanice === 'trouba' ? 0.62 : 0.3, kotva.z);
      g.add(uk);
      d.add(g);
      const hit = this.hitBox(s.stanice === 'trouba' ? 0.62 : 0.34, s.stanice === 'trouba' ? 0.55 : 0.3, s.stanice === 'trouba' ? 0.55 : 0.36, 0, s.stanice === 'trouba' ? 0.25 : 0.1, 0, g);
      reg(hit, { typ: 'slot', i });
      this.slotyV.push({ g, jidlo, uk, klic: '', ukKlic: '', stanice: s.stanice });
    });

    // zamčená trouba – připomínka obchodu
    if (!sloty.some((s) => s.stanice === 'trouba')) {
      const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.stitek('🔒 Trouba', { podtext: 'kup v obchodě', velikost: 50, sirka: 320, vyska: 160 }) }));
      z.scale.set(0.5, 0.25, 1);
      z.position.set(0, 1.35, 1.9);
      d.add(z);
    }

    // --- talíře na výdeji
    const n = talire.length;
    talire.forEach((t, i) => {
      const g = new THREE.Group();
      g.position.set((i - (n - 1) / 2) * 0.36, 1.03, -1.0);
      g.add(talir());
      const zare = dil(G.torus, mat('#2ecc71', { emise: '#2ecc71' }), 0.15, 0.15, 0.15, 0, 0.004, 0);
      zare.rotation.x = Math.PI / 2;
      zare.visible = false;
      g.add(zare);
      const jidlo = new THREE.Group();
      jidlo.position.y = 0.012;
      g.add(jidlo);
      d.add(g);
      reg(this.hitBox(0.32, 0.18, 0.32, 0, 0.07, 0, g), { typ: 'talir', i });
      this.talireV.push({ g, jidlo, zare, klic: '' });
    });

    // --- výčep: pípy a sklenice
    kohouty.forEach((k, i) => {
      const x = (i - (kohouty.length - 1) / 2) * 0.16;
      const pipa = dil(G.valec, mat('#d4d4d4', { kov: 0.9, drsnost: 0.2 }), 0.012, 0.1, 0.012, x, 1.42, -0.03);
      const pakA = dil(G.kvadr, mat('#111111'), 0.02, 0.09, 0.02, x, 1.6, -0.1);
      this.vycep.add(pipa, pakA);
      const skl = sklenice('#e8a317');
      skl.position.set(x, 0.99, -0.03);
      skl.visible = false;
      this.vycep.add(skl);
      pipa.userData.dynamicky = true; pakA.userData.dynamicky = true; skl.userData.dynamicky = true;
      const hit = this.hitBox(0.15, 0.3, 0.2, x, 1.1, 0.05, this.vycep);
      hit.userData.dynamicky = true;
      reg(hit, { typ: 'kohout', i });
      this.kohoutyV.push({ skl, pipa, pakA, hit, napojId: null });
    });
    // tlačítka nápojů
    napoje.forEach((np, i) => {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.stitek(np.emoji, { podtext: np.nazev, velikost: 64, sirka: 192, vyska: 160 }) }));
      spr.scale.set(0.13, 0.108, 1);
      spr.position.set((i - (napoje.length - 1) / 2) * 0.14, 1.74, -0.12);
      spr.userData.dynamicky = true;
      this.vycep.add(spr);
      const hit = this.hitBox(0.13, 0.11, 0.06, spr.position.x, 1.74, -0.12, this.vycep);
      hit.userData.dynamicky = true;
      reg(hit, { typ: 'napoj', id: np.id });
      this.kohoutyV.tlacitka = (this.kohoutyV.tlacitka || []).concat(spr, hit);
    });

    // --- spíž: bedýnky na policích
    spiz.forEach((s, i) => {
      const polic = Math.floor(i / 7), poradi = i % 7;
      const g = new THREE.Group();
      g.position.set(1.33, [0.968, 1.418, 0.518][polic] ?? 1.868, -0.6 + poradi * 0.3);
      g.rotation.y = -Math.PI / 2;
      g.add(dil(G.kvadr, mat('#b07a45', { drsnost: 0.8 }), 0.26, 0.09, 0.28, 0, 0.045, 0));
      g.add(dil(G.kvadr, mat('#8a5a30', { drsnost: 0.8 }), 0.27, 0.02, 0.29, 0, 0.09, 0));
      const model = modelSuroviny(s.id);
      model.scale.setScalar(1.15);
      model.position.set(0, 0.06, 0.02);
      g.add(model);
      const stit = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.stitek(s.emoji, { podtext: s.nazev, velikost: 64, sirka: 256, vyska: 160 }) }));
      stit.scale.set(0.24, 0.15, 1);
      stit.position.set(0, 0.32, 0.08);
      g.add(stit);
      d.add(g);
      reg(this.hitBox(0.28, 0.4, 0.3, 0, 0.18, 0, g), { typ: 'spiz', id: s.id });
    });

    // vyčistit staré prvky výčepu
    for (const ch of [...this.vycep.children]) if (ch.userData.dynamicky && !this.jeNovyVycep(ch)) this.vycep.remove(ch);

    // dekorace podle vylepšení
    const dek = urovne.dekorace || 0;
    this.kytky.forEach((k) => { k.visible = dek >= 2; });
    this.kamna.visible = dek >= 3;
    this.lampaZare.visible = (urovne.lampa || 0) > 0;
  }

  jeNovyVycep(o) {
    return this.kohoutyV.some((k) => k.skl === o || k.pipa === o || k.pakA === o || k.hit === o)
      || (this.kohoutyV.tlacitka || []).includes(o);
  }

  /** Sprite s kroužkem průběhu. */
  ukazatel() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.set(0.11, 0.11, 1);
    s.renderOrder = 10;
    s.userData.platno = c;
    s.visible = false;
    return s;
  }
  kresliUkazatel(s, progres, barva, ikona, varovani = 0) {
    const c = s.userData.platno, g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(20,16,14,0.72)';
    g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.lineWidth = 12; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.15)';
    g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = barva;
    g.beginPath(); g.arc(64, 64, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, progres)); g.stroke();
    if (varovani > 0) {
      g.strokeStyle = `rgba(255,60,40,${0.5 + varovani * 0.5})`;
      g.lineWidth = 6;
      g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.stroke();
    }
    g.font = '52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ikona, 64, 68);
    s.material.map.needsUpdate = true;
  }

  // ================================================================ synchronizace s enginem
  synchronizuj(e, dt) {
    if (!e || !this.slotyV) return;
    const t = this.cas;

    // stanice
    e.sloty.forEach((s, i) => {
      const v = this.slotyV[i];
      if (!v) return;
      const p = s.polozka;
      const klic = p ? `${p.uid}|${klicStadia(p.id, stadium(p, s.faze))}` : '';
      if (klic !== v.klic) {
        v.jidlo.clear();
        if (p) v.jidlo.add(modelSuroviny(p.id, stadium(p, s.faze)));
        v.klic = klic;
      }
      // ukazatel
      let ukKlic = '';
      if (p) {
        if (s.faze === 'zpracovava') ukKlic = `z${Math.round(s.progres * 40)}`;
        else if (s.faze === 'hotovo') ukKlic = `h${Math.round(s.prepal * 30)}`;
        else ukKlic = 's';
      }
      if (ukKlic !== v.ukKlic) {
        v.uk.visible = !!p;
        if (p) {
          if (s.faze === 'zpracovava') this.kresliUkazatel(v.uk, s.progres, '#ffb020', s.stanice === 'prkenko' ? '👆' : (s.stanice === 'trouba' ? '♨️' : '🍳'));
          else if (s.faze === 'hotovo') this.kresliUkazatel(v.uk, 1 - s.prepal, s.prepal > 0.55 ? '#ff4d3a' : '#2ecc71', s.prepal > 0.55 ? '⚠️' : '✔️', s.prepal > 0.55 ? s.prepal : 0);
          else this.kresliUkazatel(v.uk, 1, '#222', '🔥');
        }
        v.ukKlic = ukKlic;
      }
      if (p && s.faze === 'hotovo' && s.prepal > 0.55) v.uk.scale.setScalar(0.11 + Math.sin(t * 14) * 0.012);
      else v.uk.scale.setScalar(0.11);
      // efekty
      const vaří = p && s.stanice !== 'prkenko' && s.faze !== 'spaleno';
      if (v.g.userData.zare) v.g.userData.zare.visible = !!vaří;
      if (v.g.userData.vnitrek) v.g.userData.vnitrek.material = vaří ? mat('#ff8a2a', { emise: '#ff6a00' }) : mat('#3a1d0e');
      if (vaří && Math.random() < dt * 6) {
        const wp = v.jidlo.getWorldPosition(new THREE.Vector3());
        this.emituj(wp.setY(wp.y + 0.05), '#ffffff', { velikost: 0.06 });
      }
      if (p && (s.faze === 'spaleno' || (s.faze === 'hotovo' && s.prepal > 0.6)) && Math.random() < dt * 10) {
        const wp = v.jidlo.getWorldPosition(new THREE.Vector3());
        this.emituj(wp.setY(wp.y + 0.05), '#2b2b2b', { velikost: 0.09, rychlost: 0.35 });
      }
      // nůž po krájení dosedá zpět
      const nuz = v.g.userData.nuz;
      if (nuz) {
        nuz.userData.sek = Math.max(0, (nuz.userData.sek || 0) - dt * 6);
        nuz.position.y = 0.035 + Math.sin(nuz.userData.sek * Math.PI) * 0.08;
        nuz.position.x = p ? 0.02 : 0.12;
        nuz.rotation.z = p ? Math.sin(nuz.userData.sek * Math.PI) * 0.5 : 0;
      }
    });

    // talíře
    const objednavky = e.hoste.filter((h) => !h.jidloDodano).map((h) => recept(h.receptId).slozky);
    e.talire.forEach((tl, i) => {
      const v = this.talireV[i];
      if (!v) return;
      const klic = tl.slozky.map((p) => klicStadia(p.id, stadium(p))).join(',');
      if (klic !== v.klic) {
        v.jidlo.clear();
        this.naservirovat(v.jidlo, tl.slozky);
        v.klic = klic;
      }
      const ids = tl.slozky.map((p) => p.id);
      v.zare.visible = ids.length > 0 && objednavky.some((o) => stejne(ids, o));
      if (v.zare.visible) v.zare.scale.setScalar(0.15 + Math.sin(t * 5) * 0.006);
      if (tl.slozky.length && Math.random() < dt * 2 * (tl.slozky.reduce((s, p) => s + p.cerstvost, 0) / tl.slozky.length)) {
        const wp = v.g.getWorldPosition(new THREE.Vector3());
        this.emituj(wp.setY(wp.y + 0.08), '#ffffff', { velikost: 0.05, rychlost: 0.15, zivot: 1 });
      }
    });

    // výčep
    e.kohouty.forEach((k, i) => {
      const v = this.kohoutyV[i];
      if (!v) return;
      v.skl.visible = !!k.napojId;
      if (k.napojId) {
        if (v.napojId !== k.napojId) {
          const n = napoj(k.napojId);
          v.skl.getObjectByName('napoj').material = mat(n.barva, { drsnost: 0.2, pruhledne: n.id === 'caj' ? 0.85 : 0 });
          v.skl.getObjectByName('pena').material = mat(n.id === 'pivo' ? '#fffaf0' : n.barva, { drsnost: 0.9 });
          v.napojId = k.napojId;
        }
        nastavNapln(v.skl, k.progres);
        v.pakA.rotation.x = k.progres < 1 ? -0.5 : 0;
        if (k.progres < 1 && Math.random() < dt * 8) {
          const wp = v.pipa.getWorldPosition(new THREE.Vector3());
          this.emituj(wp.setY(wp.y - 0.08), '#ffffff', { velikost: 0.03, rychlost: -0.3, zivot: 0.3, rozptyl: 0.01 });
        }
      } else { v.napojId = null; v.pakA.rotation.x = 0; }
    });

    this.synchronizujHosty(e, dt);
    this.synchronizujRuku(e);
  }

  /** Rozmístí položky na talíři. */
  naservirovat(skupina, polozky) {
    const n = polozky.length;
    polozky.forEach((p, i) => {
      const m = modelSuroviny(p.id, stadium(p));
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      const r = n > 1 ? 0.055 : 0;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.scale.setScalar(0.85);
      skupina.add(m);
    });
  }

  synchronizujHosty(e, dt) {
    const zive = new Set();
    const vsichni = [
      ...e.hoste.map((h) => ({ h, odchod: null })),
      ...e.odchazejici.map((o) => ({ h: o.host, odchod: o })),
    ];
    for (const { h, odchod } of vsichni) {
      zive.add(h.uid);
      let v = this.hosteMapa.get(h.uid);
      if (!v) {
        const typ = TYPY_HOSTU[h.typ];
        const p = postava(typ);
        p.scale.setScalar(0.95 + (h.uid % 5) * 0.02);
        const listek = this.listek();
        this.dynamika.add(p, listek);
        const hit = this.hitBox(0.5, 1.3, 0.4, 0, 1.0, 0, p);
        hit.userData.dynamicky = true;
        this.registruj(hit, { typ: 'host', uid: h.uid });
        const hitL = this.hitBox(0.3, 0.38, 0.05, 0, 0, 0, listek);
        hitL.userData.dynamicky = true;
        this.registruj(hitL, { typ: 'host', uid: h.uid });
        v = { p, listek, hit, hitL, klic: '', faze: Math.random() * 6 };
        this.hosteMapa.set(h.uid, v);
      }
      const cilX = SEDADLA_X[h.sedadlo];
      const strana = cilX < 0 ? -1 : 1;
      const t = this.cas + v.faze;
      let x = cilX, z = -1.85, y = 0;
      if (!odchod) {
        const k = 1 - Math.pow(1 - h.prichod, 3);
        x = cilX + strana * 3.2 * (1 - k);
        z = -1.85 - 1.5 * (1 - k);
        y = h.prichod < 1 ? Math.abs(Math.sin(t * 9)) * 0.04 : Math.sin(t * 2) * 0.005;
        v.p.rotation.y = h.prichod < 1 ? -strana * 1.2 * (1 - k) : Math.sin(t * 0.7) * 0.15;
        const nalada = h.trpelivost / h.max;
        nastavNaladu(v.p, nalada);
        const hlava = v.p.getObjectByName('hlava');
        if (hlava) {
          hlava.rotation.x = Math.sin(t * 1.3) * 0.05;
          hlava.position.x = nalada < 0.25 ? Math.sin(t * 30) * 0.008 : 0;
        }
      } else {
        const k = 1 - odchod.zbyva / 1.4;
        x = cilX + strana * 3.4 * k;
        z = -1.85 - 1.2 * k;
        y = odchod.spokojeny ? Math.abs(Math.sin(t * 10)) * 0.08 : Math.abs(Math.sin(t * 12)) * 0.02;
        v.p.rotation.y = strana * 1.4;
        nastavNaladu(v.p, odchod.spokojeny ? 1 : 0);
        const rukaP = v.p.getObjectByName('rukaP');
        if (rukaP && odchod.spokojeny) rukaP.rotation.z = 2.4 + Math.sin(t * 12) * 0.3;
      }
      v.p.position.set(x, y, z);
      // lístek s objednávkou visí na liště nad výdejem
      v.listek.visible = !odchod && h.prichod > 0.5;
      v.listek.position.set(cilX * 0.64, 1.86 + Math.sin(t * 2) * 0.004, -1.17);
      if (!odchod) {
        const pomer = Math.max(0, h.trpelivost / h.max);
        const pripraveno = e.talire.some((tl) => tl.slozky.length && stejne(tl.slozky.map((p) => p.id), recept(h.receptId).slozky))
          || (e.ruka?.typ === 'talir' && stejne(e.ruka.slozky.map((p) => p.id), recept(h.receptId).slozky));
        const klic = `${h.receptId}|${h.napojId}|${h.jidloDodano}|${h.napojDodan}|${Math.round(pomer * 24)}|${pripraveno}`;
        if (klic !== v.klic) { this.kresliListek(v.listek, h, pomer, pripraveno); v.klic = klic; }
        if (pomer < 0.25) v.listek.rotation.z = Math.sin(t * 20) * 0.04; else v.listek.rotation.z = 0;
      }
    }
    for (const [uid, v] of this.hosteMapa) {
      if (zive.has(uid)) continue;
      this.dynamika.remove(v.p, v.listek);
      this.interaktivni = this.interaktivni.filter((m) => m !== v.hit && m !== v.hitL);
      this.hosteMapa.delete(uid);
    }
  }

  listek() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 330;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.285), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    s.userData.platno = c;
    // kolíček
    s.add(dil(G.kvadr, mat('#c0392b'), 0.03, 0.05, 0.02, 0, 0.15, 0.01));
    return s;
  }

  kresliListek(m, h, pomer, pripraveno) {
    const c = m.userData.platno, g = c.getContext('2d');
    const rc = recept(h.receptId);
    g.clearRect(0, 0, 256, 330);
    T.zaoblenyObdelnik(g, 6, 6, 244, 318, 16);
    g.fillStyle = pripraveno ? '#e8f8ec' : '#fffdf5'; g.fill();
    g.strokeStyle = pripraveno ? '#2ecc71' : '#d9cfb8'; g.lineWidth = pripraveno ? 8 : 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#3b2a20';
    g.font = '86px system-ui, sans-serif';
    g.fillText(rc.emoji, 128, 78);
    if (h.jidloDodano) { g.font = 'bold 60px system-ui'; g.fillStyle = '#27ae60'; g.fillText('✔', 205, 50); g.fillStyle = '#3b2a20'; }
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(rc.nazev, 128, 146);
    g.font = '34px system-ui, sans-serif';
    g.fillText(rc.slozky.map((id) => surovina(id).emoji).join(' '), 128, 192);
    if (h.napojId) {
      const n = napoj(h.napojId);
      g.font = '40px system-ui, sans-serif';
      g.fillText(`+ ${n.emoji}${h.napojDodan ? '✔' : ''}`, 128, 240);
    }
    // trpělivost
    g.fillStyle = 'rgba(0,0,0,0.12)';
    T.zaoblenyObdelnik(g, 24, 282, 208, 22, 11); g.fill();
    g.fillStyle = pomer > 0.6 ? '#27ae60' : pomer > 0.3 ? '#f39c12' : '#e74c3c';
    T.zaoblenyObdelnik(g, 24, 282, Math.max(22, 208 * pomer), 22, 11); g.fill();
    g.font = '30px system-ui';
    g.fillText(pomer > 0.6 ? '😊' : pomer > 0.3 ? '😐' : '😠', 128, 270 - 4);
    m.material.map.needsUpdate = true;
  }

  synchronizujRuku(e) {
    const r = e.ruka;
    let klic = '';
    if (r?.typ === 'polozka') klic = 'p' + klicStadia(r.polozka.id, stadium(r.polozka));
    else if (r?.typ === 'talir') klic = 't' + r.slozky.map((p) => klicStadia(p.id, stadium(p))).join(',');
    else if (r?.typ === 'napoj') klic = 'n' + r.id;
    if (klic === this.klicRuky) return;
    this.klicRuky = klic;
    this.drzeno.clear();
    if (!r) return;
    if (r.typ === 'polozka') {
      const m = modelSuroviny(r.polozka.id, stadium(r.polozka));
      m.scale.setScalar(1.25);
      this.drzeno.add(m);
    } else if (r.typ === 'talir') {
      const tg = new THREE.Group();
      tg.add(talir());
      const j = new THREE.Group(); j.position.y = 0.012;
      this.naservirovat(j, r.slozky);
      tg.add(j);
      tg.position.set(-0.05, 0, -0.06);
      this.drzeno.add(tg);
    } else {
      const s = sklenice(napoj(r.id).barva);
      s.position.y = -0.02;
      this.drzeno.add(s);
    }
    this.drzeno.traverse((o) => { o.castShadow = false; });
  }

  // ================================================================ efekty událostí
  efekt(u) {
    if (u.typ === 'krajeni') {
      const v = this.slotyV?.[u.slot];
      if (v?.g.userData.nuz) v.g.userData.nuz.userData.sek = 1;
      const wp = v?.jidlo.getWorldPosition(new THREE.Vector3());
      if (wp) for (let i = 0; i < 2; i++) this.emituj(wp.setY(wp.y + 0.03), '#fff7e0', { velikost: 0.025, rychlost: 0.3, zivot: 0.4, rozptyl: 0.08 });
    }
    if (u.typ === 'zachrana') {
      const v = this.slotyV?.[u.slot];
      const wp = v?.jidlo.getWorldPosition(new THREE.Vector3());
      if (wp) for (let i = 0; i < 12; i++) this.emituj(wp.setY(wp.y + 0.05), '#dfe9ef', { velikost: 0.12, rychlost: 0.5, rozptyl: 0.25 });
    }
    this.vypad = 1;
  }

  // ================================================================ ovládání kamery a klepnutí
  otoc(dx, dy, citlivost = 1) {
    this.cilYaw = null;
    this.yaw -= dx * 0.0055 * citlivost;
    this.pitch = Math.max(-1.05, Math.min(0.4, this.pitch - dy * 0.0045 * citlivost));
  }
  podivatSe(nazev) {
    const p = POHLEDY[nazev];
    if (!p) return;
    // nejkratší cesta kolem dokola
    let cil = p.yaw;
    while (cil - this.yaw > Math.PI) cil -= Math.PI * 2;
    while (cil - this.yaw < -Math.PI) cil += Math.PI * 2;
    this.cilYaw = cil; this.cilPitch = p.pitch;
  }
  aktualniPohled() {
    let y = ((this.yaw % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    if (Math.abs(y) < Math.PI / 4) return 'okno';
    if (Math.abs(y) > Math.PI * 0.75) return 'trouba';
    return y > 0 ? 'linka' : 'spiz';
  }

  klepnuti(x, y) {
    const v = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const zasahy = this.raycaster.intersectObjects(this.interaktivni, false);
    return zasahy.length ? zasahy[0].object.userData.akce : null;
  }

  /** Jeden snímek. `prochazka` = ukázkový pohyb kamery v menu. */
  snimek(dt, engine, prochazka = false) {
    this.cas += dt;
    if (prochazka) {
      this.yaw = Math.sin(this.cas * 0.12) * 1.3;
      this.pitch = -0.18 + Math.sin(this.cas * 0.2) * 0.08;
    } else if (this.cilYaw !== null) {
      const k = 1 - Math.pow(0.0008, dt);
      this.yaw += (this.cilYaw - this.yaw) * k;
      this.pitch += (this.cilPitch - this.pitch) * k;
      if (Math.abs(this.cilYaw - this.yaw) < 0.002) this.cilYaw = null;
    }
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    // kuchař se nakloní směrem, kam se dívá (blíž ke stanici)
    const naklon = prochazka ? 0.15 : 0.38 * (1 - 0.75 * Math.max(0, Math.cos(this.yaw)));
    this.camera.position.set(-Math.sin(this.yaw) * naklon, 1.62, 0.05 - Math.cos(this.yaw) * naklon);

    // ruce – dýchání a natažení při akci
    this.vypad = Math.max(0, this.vypad - dt * 5);
    const kyv = Math.sin(this.cas * 2.2) * 0.006;
    const nat = Math.sin(this.vypad * Math.PI);
    this.rukaP.position.set(this.rukaPZaklad.x - nat * 0.05, this.rukaPZaklad.y + kyv + nat * 0.06, this.rukaPZaklad.z - nat * 0.18);
    this.rukaL.position.set(this.rukaLZaklad.x, this.rukaLZaklad.y - kyv, this.rukaLZaklad.z);
    this.rukaP.visible = this.rukaL.visible = !prochazka;

    if (engine) this.synchronizuj(engine, dt);
    this.aktualizujCastice(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
