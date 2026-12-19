// Vstupní bod hry – spojuje 3D svět, engine, HUD, menu, zvuk a ukládání.
import {
  KROKY, NAPOJE, RECEPTY, SEKCE, SPOTREBNI, STANICE, VYLEPSENI, bonusy, napoj, potrebujeTroubu, surovina,
} from './katalog.js';
import {
  HerniEngine, MAX_SRDCI, PRIDAVEK_CASU_REZERVA, dalsiDen, dalsiStanice, jeHotova, koupit, konfiguraceDne,
  nactiPostup, napojeProDen, novyPostup, receptyProDen,
} from './engine.js';
import { Svet } from './svet.js';
import { Zvuk, vibruj } from './zvuk.js';
import * as U from './ulozeni.js';

const $ = (s) => document.querySelector(s);
const zvuk = new Zvuk();
let postup = U.nacti();
let svet;
let engine = null;
let stav = 'menu'; // 'menu' | 'hra'
let pauza = false;
let vysledekZpracovan = false;
let hranyDen = 1;
let obrazovka = null;
let posledniHlaska = '';

// ===================================================================== start
function start() {
  try {
    svet = new Svet($('#scena'), postup.kvalita);
  } catch (e) {
    $('#nacitani').innerHTML = '<div class="ik">😢</div><div>Tohle zařízení neumí 3D grafiku (WebGL).</div>';
    return;
  }
  zvuk.zapnuto = postup.zvuk;
  svet.postavDen(null, postup.urovne);
  ovladani();
  $('#nacitani').remove();
  ukazMenu();
  let posledni = performance.now();
  let hudCas = 0;
  const smycka = (ted) => {
    const dt = Math.min(0.1, (ted - posledni) / 1000);
    posledni = ted;
    if (stav === 'hra' && engine) {
      if (!pauza) { engine.tick(dt); hlidejVykon(dt); }
      zpracujUdalosti();
      hudCas -= dt;
      if (hudCas <= 0) { aktualizujHud(); hudCas = 0.1; }
      zvuk.nastavSyceni(pauza ? 0 : engine.sloty.filter((s) => s.polozka && s.stanice === 'plotna' && s.faze !== 'spaleno').length);
      if (engine.vysledek && !vysledekZpracovan) zpracujVysledek();
      if (engine.cekaRezerva && obrazovka !== 'rezerva' && !engine.vysledek) ukazRezervu();
    }
    svet.snimek(dt, stav === 'hra' ? engine : null, stav !== 'hra');
    requestAnimationFrame(smycka);
  };
  requestAnimationFrame(smycka);
}

// Když telefon nestíhá, sníží se kvalita grafiky (jednou za den, po 6 s hraní).
let mereni = { cas: 0, snimky: 0, hotovo: false };
function hlidejVykon(dt) {
  if (mereni.hotovo) return;
  mereni.cas += dt; mereni.snimky += 1;
  if (mereni.cas < 6) return;
  mereni.hotovo = true;
  const fps = mereni.snimky / mereni.cas;
  if (fps < 32 && postup.kvalita !== 'nizka') {
    const nova = postup.kvalita === 'vysoka' ? 'stredni' : 'nizka';
    postup = { ...postup, kvalita: nova };
    U.uloz(postup);
    svet.nastavKvalitu(nova);
    toast(`Grafika přepnuta na ${nova === 'stredni' ? 'střední' : 'nízkou'} kvalitu pro plynulost.`);
  }
}

// ===================================================================== ovládání dotykem
function ovladani() {
  const c = $('#scena');
  let dolu = null;
  c.addEventListener('pointerdown', (e) => {
    zvuk.odemkni();
    dolu = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, tah: false, id: e.pointerId };
    c.setPointerCapture?.(e.pointerId);
  });
  c.addEventListener('pointermove', (e) => {
    if (!dolu || e.pointerId !== dolu.id || stav !== 'hra' || pauza) return;
    const dx = e.clientX - dolu.px, dy = e.clientY - dolu.py;
    if (!dolu.tah && Math.hypot(e.clientX - dolu.x, e.clientY - dolu.y) > 12) dolu.tah = true;
    if (dolu.tah) svet.otoc(dx, dy, postup.citlivost);
    dolu.px = e.clientX; dolu.py = e.clientY;
  });
  const konec = (e) => {
    if (!dolu || e.pointerId !== dolu.id) return;
    const byl = dolu; dolu = null;
    if (byl.tah || stav !== 'hra' || pauza || !engine?.bezi) return;
    const akce = svet.klepnuti(e.clientX, e.clientY);
    if (akce) provedAkci(akce);
  };
  c.addEventListener('pointerup', konec);
  c.addEventListener('pointercancel', () => { dolu = null; });

  document.querySelectorAll('#navigace button').forEach((b) => b.addEventListener('click', () => {
    zvuk.odemkni(); zvuk.prehraj('klik'); svet.podivatSe(b.dataset.pohled);
  }));
  $('#pauzaTl').addEventListener('click', () => nastavPauzu(true));
  $('#deka').addEventListener('click', () => { if (engine) { engine.pouzitDeku(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && stav === 'hra') nastavPauzu(true); });

  // most z Androidu
  window.jirinaPauza = () => { if (stav === 'hra') nastavPauzu(true); };
  window.jirinaZpet = () => {
    if (stav === 'hra') {
      if (engine?.vysledek) { ukazMenu(); return true; }
      if (obrazovka === 'pauza') nastavPauzu(false); else nastavPauzu(true);
      return true;
    }
    if (obrazovka && obrazovka !== 'menu') { ukazMenu(); return true; }
    return false; // Android zavře aplikaci
  };
}

function provedAkci(a) {
  const predtim = engine.ruka;
  switch (a.typ) {
    case 'slot': engine.klepnoutNaSlot(a.i); break;
    case 'talir': engine.klepnoutNaTalir(a.i); break;
    case 'kohout': engine.klepnoutNaKohout(a.i); break;
    case 'napoj': engine.natocit(a.id); break;
    case 'spiz': engine.vzitZeSpize(a.id); break;
    case 'kos': engine.kos(); break;
    case 'host': engine.klepnoutNaHosta(a.uid); break;
    default: break;
  }
  svet.vypad = 1;
  // chytré otočení: po vzetí věci se kamera natočí tam, kam patří
  if (postup.autoOtaceni && engine.ruka && engine.ruka !== predtim) {
    const r = engine.ruka;
    let cil = 'okno';
    if (r.typ === 'polozka' && r.polozka.stav === 'ok' && !jeHotova(r.polozka)) {
      const st = dalsiStanice(r.polozka);
      cil = st === 'trouba' ? 'trouba' : 'linka';
    }
    if (r.typ === 'polozka' && r.polozka.stav === 'spaleno') cil = 'okno'; // koš je u výdeje
    if (cil !== svet.aktualniPohled()) svet.podivatSe(cil);
  }
}

function zpracujUdalosti() {
  for (const u of engine.vyzvednout()) {
    svet.efekt(u);
    const typZvuku = u.typ === 'odchod' ? (u.spokojeny ? null : 'odchodNastvany') : u.typ;
    if (typZvuku) zvuk.prehraj(typZvuku);
    if (postup.vibrace) {
      const ms = { krajeni: 10, chyba: 50, spaleno: 220, obslouzeno: 40, napoj: 30, zachrana: 120, rezerva: 120, vyhra: 250, prohra: 300 }[u.typ]
        || (u.typ === 'odchod' && !u.spokojeny ? 300 : 0);
      if (ms) vibruj(ms);
    }
    if (u.typ === 'zachrana' || u.typ === 'rezerva') {
      postup = { ...postup, deky: engine.deky, rezervy: engine.rezervy };
      U.uloz(postup);
    }
  }
}

// ===================================================================== HUD
function popisRuky(r) {
  if (!r) return '🤲 Prázdné ruce';
  if (r.typ === 'napoj') { const n = napoj(r.id); return `${n.emoji} ${n.nazev} → hostovi`; }
  if (r.typ === 'talir') return `🍽️ ${r.slozky.map((p) => surovina(p.id).emoji).join('')} → hostovi`;
  const p = r.polozka, s = surovina(p.id);
  if (p.stav === 'spaleno') return `🔥 ${s.nazev} (spálené) → koš`;
  if (jeHotova(p)) return `${s.emoji} ${s.nazev} ✔ → talíř`;
  const st = STANICE[dalsiStanice(p)];
  return `${s.emoji} ${s.nazev} → ${st.emoji} ${st.nazev}`;
}

function aktualizujHud() {
  const e = engine;
  $('#hDen').textContent = `Den ${e.k.den}`;
  $('#hSrdce').textContent = '❤️'.repeat(e.srdce) + '🤍'.repeat(Math.max(0, MAX_SRDCI - e.srdce));
  const s = Math.max(0, Math.ceil(e.cas));
  $('#hCas').textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('#hCasBar').style.width = `${Math.max(0, e.cas / e.k.casDne) * 100}%`;
  $('#hHoste').textContent = `👥 ${e.obslouzeno}/${e.k.pocetHostu}`;
  $('#hPenize').textContent = `💰 ${e.trzba + e.dysko} Kč`;
  const hori = e.sloty.some((x) => x.faze === 'spaleno');
  const deka = $('#deka');
  deka.textContent = `🧯 ${e.deky}`;
  deka.classList.toggle('hori', hori && e.deky > 0);
  $('#hRezerva').textContent = `💪 ${e.rezervy}`;
  $('#ruka').textContent = popisRuky(e.ruka);
  if (e.hlaska !== posledniHlaska) {
    posledniHlaska = e.hlaska;
    const b = $('#hlaska');
    b.textContent = e.hlaska;
    const jeChyba = /patří|plné|chybí|nedal|Nemáš|nejdřív|Nejdřív|není|nedáme|plný|jedou|chce/.test(e.hlaska);
    b.classList.toggle('chyba', jeChyba);
  }
  const pohled = svet.aktualniPohled();
  document.querySelectorAll('#navigace button').forEach((b) => b.classList.toggle('aktivni', b.dataset.pohled === pohled));
}

// ===================================================================== hra
function spustitDen(den) {
  const b = bonusy(postup.urovne);
  hranyDen = den;
  const k = konfiguraceDne(den, receptyProDen(postup, den, b.mistTrouba), napojeProDen(den));
  engine = new HerniEngine(k, b, { deky: postup.deky, rezervy: postup.rezervy });
  svet.postavDen(engine, postup.urovne);
  svet.yaw = 0; svet.pitch = -0.1; svet.cilYaw = null;
  vysledekZpracovan = false;
  pauza = false;
  mereni = { cas: 0, snimky: 0, hotovo: false };
  stav = 'hra';
  posledniHlaska = '';
  zavriObrazovku();
  $('#hud').classList.remove('skryte');
  aktualizujHud();
  if (!postup.videlNavod) { ukazNavod(true); }
}

function nastavPauzu(ano) {
  if (!engine || engine.vysledek) return;
  if (ano && engine.cekaRezerva) return;
  pauza = ano;
  if (ano) ukazPauzu(); else zavriObrazovku();
}

function zpracujVysledek() {
  vysledekZpracovan = true;
  const v = engine.vysledek;
  const h = { ...postup.hvezdy };
  if (v.vyhra) h[hranyDen] = Math.max(h[hranyDen] || 0, v.hvezdy);
  postup = {
    ...postup,
    penize: postup.penize + v.celkem,
    dokoncenoDnu: v.vyhra ? Math.max(postup.dokoncenoDnu, hranyDen) : postup.dokoncenoDnu,
    hvezdy: h,
    deky: engine.deky,
    rezervy: engine.rezervy,
    obslouzenoCelkem: postup.obslouzenoCelkem + v.obslouzeno,
    vydelanoCelkem: postup.vydelanoCelkem + v.celkem,
  };
  U.uloz(postup);
  if (v.vyhra) U.ulozCheckpoint(postup, `Po dni ${hranyDen}`);
  setTimeout(() => ukazVysledek(v), 900);
}

function ukoncitHru() {
  if (engine && !engine.vysledek) { engine.vzdat(); zpracujUdalosti(); if (!vysledekZpracovan) zpracujVysledekTise(); }
  engine = null;
  stav = 'menu';
  pauza = false;
  zvuk.nastavSyceni(0);
  $('#hud').classList.add('skryte');
  svet.postavDen(null, postup.urovne);
}
function zpracujVysledekTise() {
  vysledekZpracovan = true;
  const v = engine.vysledek;
  postup = { ...postup, penize: postup.penize + v.celkem, deky: engine.deky, rezervy: engine.rezervy,
    obslouzenoCelkem: postup.obslouzenoCelkem + v.obslouzeno, vydelanoCelkem: postup.vydelanoCelkem + v.celkem };
  U.uloz(postup);
}

// ===================================================================== obrazovky
function ukaz(nazev, html, cela = false) {
  obrazovka = nazev;
  const o = $('#obrazovka');
  o.className = 'obrazovka' + (cela ? ' cela' : '');
  o.innerHTML = html;
  o.onclick = (ev) => {
    const t = ev.target.closest('[data-a]');
    if (!t || t.disabled) return;
    zvuk.odemkni();
    zvuk.prehraj('klik');
    akceObrazovky(t.dataset.a, t.dataset);
  };
}
function zavriObrazovku() { obrazovka = null; $('#obrazovka').className = 'obrazovka skryte'; $('#obrazovka').innerHTML = ''; }

function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.remove('skryte');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add('skryte'), 2600);
}

const hv = (n) => '⭐'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

function ukazMenu() {
  if (stav === 'hra') ukoncitHru();
  const p = postup;
  const hvezd = Object.values(p.hvezdy).reduce((a, b) => a + b, 0);
  const tip = (p.urovne.trouba || 0) === 0 && dalsiDen(p) >= 5 ? '<p style="color:var(--akcent2);font-weight:800">Tip: kup si troubu – odemkne svíčkovou!</p>' : '';
  ukaz('menu', `
    <div class="menuMrizka">
      <div>
        <h1>Vaření u Jiřiny</h1>
        <p class="podtitul">Česká kuchyně z pohledu kuchaře. Svíčková, řízek, kulajda – a hosté čekají.</p>
        <div class="staty">
          <span class="chip">💰 ${p.penize} Kč</span><span class="chip">📅 Den ${dalsiDen(p)}</span>
          <span class="chip">⭐ ${hvezd}</span><span class="chip">🧯 ${p.deky} · 💪 ${p.rezervy}</span>
        </div>
        ${tip}
      </div>
      <div class="panel">
        <button class="velke hlavni" data-a="hrat">▶ Hrát – den ${dalsiDen(p)}</button>
        <button class="velke" data-a="vyberDne">📅 Vybrat den</button>
        <button class="velke" data-a="obchod">🛒 Obchod a vylepšení</button>
        <button class="velke" data-a="kucharka">📖 Jiřinina kuchařka</button>
        <div class="radek">
          <button class="velke" data-a="nastaveni">⚙️ Nastavení</button>
          <button class="velke" data-a="navod">❓ Jak hrát</button>
        </div>
      </div>
    </div>`);
}

function ukazVyberDne() {
  const p = postup;
  const dny = [];
  for (let d = dalsiDen(p); d >= 1; d--) {
    const b = bonusy(p.urovne);
    const rc = receptyProDen(p, d, b.mistTrouba);
    dny.push(`<div class="karta" data-a="den" data-den="${d}" style="cursor:pointer">
      <div class="ik">${d === dalsiDen(p) ? '🆕' : '📅'}</div>
      <div class="tx"><b>Den ${d}</b><small>${rc.map((r) => r.emoji).join(' ')} ${napojeProDen(d).map((n) => n.emoji).join('')}</small></div>
      <div style="font-size:20px">${d === dalsiDen(p) ? '▶' : hv(p.hvezdy[d] || 0)}</div></div>`);
  }
  ukaz('vyberDne', `<div class="panel siroky">
    <div class="hlavicka"><button class="tl" data-a="menu">⬅</button><h2>Vybrat den</h2></div>
    <div class="seznam">${dny.join('')}</div></div>`, true);
}

function ukazObchod() {
  const p = postup;
  const karty = [];
  for (const s of SEKCE) {
    karty.push(`<div class="sekce">${s.nazev}</div>`);
    for (const v of VYLEPSENI.filter((x) => x.sekce === s.id)) {
      const lvl = p.urovne[v.id] || 0;
      const max = lvl >= v.ceny.length;
      karty.push(`<div class="karta"><div class="ik">${v.emoji}</div><div class="tx"><b>${v.nazev}</b>
        <small>${v.popis}</small><small class="lvl">${'●'.repeat(lvl)}${'○'.repeat(v.ceny.length - lvl)} ${lvl ? v.urovne[lvl - 1] : ''}</small>
        ${max ? '' : `<small style="color:#7ee2a0">Další: ${v.urovne[lvl]}</small>`}</div>
        ${max ? '<b style="color:#7ee2a0">MAX ✔</b>' : `<button class="kup" data-a="koupit" data-id="${v.id}" ${p.penize < v.ceny[lvl] ? 'disabled' : ''}>${v.ceny[lvl]} Kč</button>`}</div>`);
    }
  }
  karty.push('<div class="sekce">Záchrana</div>');
  for (const s of SPOTREBNI) {
    const mam = s.id === 'deka' ? p.deky : p.rezervy;
    karty.push(`<div class="karta"><div class="ik">${s.emoji}</div><div class="tx"><b>${s.nazev}</b><small>${s.popis}</small>
      <small class="lvl">Máš: ${mam} ks</small></div>
      <button class="kup" data-a="koupitS" data-id="${s.id}" ${p.penize < s.cena ? 'disabled' : ''}>${s.cena} Kč</button></div>`);
  }
  ukaz('obchod', `<div class="panel siroky">
    <div class="hlavicka"><button class="tl" data-a="menu">⬅</button><h2>Obchod</h2><span class="chip">💰 ${p.penize} Kč</span></div>
    <div class="seznam">${karty.join('')}</div></div>`, true);
}

function ukazKucharku() {
  const p = postup;
  const b = bonusy(p.urovne);
  const karty = RECEPTY.map((r) => {
    const odemceno = r.odDne <= dalsiDen(p);
    const postupy = r.slozky.map((id) => {
      const s = surovina(id);
      const k = s.kroky.length ? s.kroky.map((x) => `${STANICE[KROKY[x].stanice].emoji} ${KROKY[x].popis}`).join(' → ') : 'rovnou na talíř';
      return `${s.emoji} ${s.nazev}: ${k}`;
    }).join('<br>');
    const trouba = potrebujeTroubu(r) && b.mistTrouba === 0 ? '<br><b style="color:#ff8a8a">Potřebuješ troubu z obchodu!</b>' : '';
    return `<div class="karta ${odemceno ? '' : 'zamceno'}"><div class="ik">${odemceno ? r.emoji : '🔒'}</div>
      <div class="tx"><b>${r.nazev} · ${r.cena} Kč</b><small>${r.popis}</small>
      <small>${odemceno ? postupy + trouba : `Odemkne se v den ${r.odDne}.`}</small></div></div>`;
  });
  const napoje = NAPOJE.map((n) => `<div class="karta ${n.odDne <= dalsiDen(p) ? '' : 'zamceno'}"><div class="ik">${n.emoji}</div>
    <div class="tx"><b>${n.nazev} · ${n.cena} Kč</b><small>Výčep, od dne ${n.odDne}. Natočí se za ${n.cas} s.</small></div></div>`);
  ukaz('kucharka', `<div class="panel siroky">
    <div class="hlavicka"><button class="tl" data-a="menu">⬅</button><h2>Jiřinina kuchařka</h2></div>
    <div class="seznam"><div class="sekce">Jídla</div>${karty.join('')}<div class="sekce">Nápoje</div>${napoje.join('')}</div></div>`, true);
}

function ukazNastaveni() {
  const p = postup;
  const cp = U.nactiCheckpoint();
  const prep = (a, zap, text) => `<div class="prepinac"><span>${text}</span><button data-a="${a}" class="${zap ? 'zap' : ''}">${zap ? 'Zapnuto' : 'Vypnuto'}</button></div>`;
  const seg = (a, hodnota, moznosti) => `<div class="seg">${moznosti.map(([v, t]) => `<button data-a="${a}" data-v="${v}" class="${String(hodnota) === String(v) ? 'zap' : ''}">${t}</button>`).join('')}</div>`;
  ukaz('nastaveni', `<div class="panel siroky">
    <div class="hlavicka"><button class="tl" data-a="menu">⬅</button><h2>Nastavení</h2></div>
    <div style="overflow:auto">
      ${prep('zvuk', p.zvuk, '🔊 Zvuky')}
      ${prep('vibrace', p.vibrace, '📳 Vibrace')}
      ${prep('autoOtaceni', p.autoOtaceni, '🧭 Automaticky se otočit ke správné stanici')}
      <div class="prepinac"><span>🎨 Kvalita grafiky</span>${seg('kvalita', p.kvalita, [['nizka', 'Nízká'], ['stredni', 'Střední'], ['vysoka', 'Vysoká']])}</div>
      <div class="prepinac"><span>👆 Citlivost rozhlížení</span>${seg('citlivost', p.citlivost, [[0.6, 'Nízká'], [1, 'Normální'], [1.5, 'Vysoká']])}</div>
      <h3 style="margin:16px 2px 4px">Ochrana postupu</h3>
      <small style="opacity:.8">Hra se ukládá automaticky po každé změně. Checkpoint vzniká po každém vyhraném dni a před importem nebo smazáním.</small>
      <p style="font-weight:700">Poslední checkpoint: ${cp ? cp.popis : 'zatím žádný'}</p>
      <button class="velke" data-a="obnovCp" ${cp ? '' : 'disabled'}>⏪ Obnovit checkpoint</button>
      <h3 style="margin:16px 2px 4px">Ruční záloha (JSON)</h3>
      <div class="radek">
        <button class="velke" data-a="export">💾 Exportovat soubor</button>
        <button class="velke" data-a="import">📂 Importovat soubor</button>
      </div>
      <div class="radek">
        <button class="velke" data-a="kopirovat">📋 Kopírovat do schránky</button>
        <button class="velke" data-a="vlozit">📥 Vložit ze schránky</button>
      </div>
      <h3 style="margin:16px 2px 4px">Nebezpečná zóna</h3>
      <button class="velke cervene" data-a="smazat">🗑️ Smazat postup</button>
      <p style="opacity:.6;font-size:13px">Vaření u Jiřiny 2.0 · 3D · vyrobeno s láskou ke knedlíkům</p>
    </div></div>`, true);
}

function ukazNavod(zHry = false) {
  if (zHry) pauza = true;
  ukaz('navod', `<div class="panel napoveda">
    <div class="hlavicka"><h2>👩‍🍳 Jak se vaří u Jiřiny</h2></div>
    <p>👆 <b>Rozhlížej se</b> tažením prstu, nebo použij tlačítka dole: <b>Linka</b> (prkénka a plotna), <b>Výdej</b> (talíře, hosté, výčep, koš), <b>Spíž</b> a <b>Trouby</b>.</p>
    <p>🥫 Ve spíži <b>klepni na bedýnku</b> – surovina ti skočí do ruky. Dole vlevo vidíš, kam patří.</p>
    <p>🔪 Na prkénku <b>klepej</b>, dokud není nakrájeno. 🍳 Plotna a ♨️ trouba vaří samy – <b>hotové včas seber</b>, jinak se to připálí!</p>
    <p>🍽️ Hotové složky pokládej na <b>talíř na výdeji</b>. Když talíř zezelená, je hotový – vezmi ho a <b>klepni na hosta</b>.</p>
    <p>🍺 Pití natočíš na <b>výčepu</b> (klepni na nápoj, pak na plnou sklenici) a podáš hostovi.</p>
    <p>🧯 Hasicí deka zachrání spálené jídlo, 💪 Jiřinina rezerva jednou za den zachrání kolo. Spálené hoď do 🗑️ koše.</p>
    <button class="velke hlavni" data-a="${zHry ? 'navodHotovo' : 'menu'}">Jasně, jdu vařit!</button>
  </div>`);
}

function ukazPauzu() {
  ukaz('pauza', `<div class="panel" style="max-width:380px;text-align:center">
    <h2 style="margin:0">☕ Pauza</h2><p class="podtitul">Jiřina si dala kafe. Plotny čekají.</p>
    <button class="velke zelene" data-a="pokracovat">▶ Pokračovat</button>
    <button class="velke" data-a="navodHra">❓ Jak hrát</button>
    <button class="velke" data-a="vzdat">🏳️ Vzdát den</button>
    <button class="velke" data-a="menu">🏠 Do menu</button>
    <small style="opacity:.7">Vydělané peníze ti zůstanou.</small></div>`);
}

function ukazRezervu() {
  zvuk.prehraj('chyba');
  const srdce = engine.cekaRezerva === 'srdce';
  ukaz('rezerva', `<div class="panel" style="max-width:420px;text-align:center">
    <h2 style="margin:0">💪 Jiřinina rezerva</h2>
    <p>${srdce ? 'Hosté ztratili trpělivost! Použít rezervu? Dostaneš 2 srdíčka a všichni hosté znovu plnou trpělivost.'
    : `Je zavírací doba! Použít rezervu? Přidá ${PRIDAVEK_CASU_REZERVA} s a hosté počkají.`}</p>
    <button class="velke zelene" data-a="rezervaAno">Použít (máš ${engine.rezervy})</button>
    <button class="velke" data-a="rezervaNe">Ne, ukončit den</button></div>`);
}

function ukazVysledek(v) {
  ukaz('vysledek', `<div class="panel" style="max-width:440px">
    <h2 style="margin:0;text-align:center">${v.vyhra ? `🎉 Den ${hranyDen} zvládnut!` : `😓 Den ${hranyDen} se nepovedl`}</h2>
    <div class="vysledekHvezdy">${hv(v.hvezdy)}</div>
    <p style="text-align:center;opacity:.85">„${v.hlaska}“ – Jiřina</p>
    <table class="vys">
      <tr><td>Tržba</td><td>${v.trzba} Kč</td></tr><tr><td>Dýška</td><td>${v.dysko} Kč</td></tr>
      <tr><td><b>Celkem</b></td><td>${v.celkem} Kč</td></tr>
      <tr><td>Obslouženo</td><td>${v.obslouzeno} / ${v.pocet}</td></tr><tr><td>Odešlo naštvaných</td><td>${v.odeslo}</td></tr>
      <tr><td>Cíl ⭐⭐ / ⭐⭐⭐</td><td>${engine.k.cilDvou} / ${engine.k.cilTri} Kč</td></tr>
    </table>
    ${v.vyhra ? '' : '<small style="color:#ff9b9b">Obsluž aspoň polovinu hostů a neztrať všechna srdíčka.</small>'}
    ${v.vyhra ? `<button class="velke hlavni" data-a="den" data-den="${hranyDen + 1}">▶ Další den</button>` : ''}
    <button class="velke" data-a="den" data-den="${hranyDen}">🔁 Zkusit znovu</button>
    <div class="radek"><button class="velke" data-a="obchod">🛒 Obchod</button><button class="velke" data-a="menu">🏠 Menu</button></div>
  </div>`);
}

function akceObrazovky(a, d) {
  switch (a) {
    case 'menu': ukazMenu(); break;
    case 'hrat': spustitDen(dalsiDen(postup)); break;
    case 'den': if (stav === 'hra') ukoncitHru(); spustitDen(Number(d.den)); break;
    case 'vyberDne': ukazVyberDne(); break;
    case 'obchod': if (stav === 'hra') ukoncitHru(); ukazObchod(); break;
    case 'kucharka': ukazKucharku(); break;
    case 'nastaveni': ukazNastaveni(); break;
    case 'navod': ukazNavod(false); break;
    case 'navodHra': ukazNavod(true); break;
    case 'navodHotovo':
      postup = { ...postup, videlNavod: true }; U.uloz(postup);
      pauza = false; zavriObrazovku(); break;
    case 'koupit': case 'koupitS': {
      const pol = a === 'koupit' ? VYLEPSENI.find((x) => x.id === d.id) : SPOTREBNI.find((x) => x.id === d.id);
      const r = koupit(postup, pol, a === 'koupitS');
      if (r.ok) { postup = r.postup; U.uloz(postup); zvuk.prehraj('nakup'); toast('Koupeno! Jiřina děkuje.'); svet.postavDen(null, postup.urovne); }
      else { zvuk.prehraj('chyba'); toast(r.zprava); }
      ukazObchod();
      break;
    }
    case 'pokracovat': nastavPauzu(false); break;
    case 'vzdat': pauza = false; zavriObrazovku(); engine.vzdat(); break;
    case 'rezervaAno': engine.pouzitRezervu(); zavriObrazovku(); break;
    case 'rezervaNe': zavriObrazovku(); engine.odmitnoutRezervu(); break;
    case 'zvuk': postup = { ...postup, zvuk: !postup.zvuk }; zvuk.zapnuto = postup.zvuk; U.uloz(postup); ukazNastaveni(); break;
    case 'vibrace': postup = { ...postup, vibrace: !postup.vibrace }; U.uloz(postup); if (postup.vibrace) vibruj(60); ukazNastaveni(); break;
    case 'autoOtaceni': postup = { ...postup, autoOtaceni: !postup.autoOtaceni }; U.uloz(postup); ukazNastaveni(); break;
    case 'kvalita': postup = { ...postup, kvalita: d.v }; U.uloz(postup); svet.nastavKvalitu(d.v); ukazNastaveni(); break;
    case 'citlivost': postup = { ...postup, citlivost: Number(d.v) }; U.uloz(postup); ukazNastaveni(); break;
    case 'obnovCp': {
      const cp = U.nactiCheckpoint();
      if (cp && confirm(`Obnovit: ${cp.popis}? Současný postup se nahradí.`)) { postup = cp.postup; U.uloz(postup); toast('Obnoveno: ' + cp.popis); }
      ukazNastaveni(); break;
    }
    case 'export': U.exportuj(postup); break;
    case 'import': U.importuj(nahrajZalohu); break;
    case 'kopirovat': U.kopiruj(JSON.stringify(postup, null, 2)).then((ok) => toast(ok ? 'Záloha zkopírována.' : 'Kopírování se nepovedlo.')); break;
    case 'vlozit': {
      const t = prompt('Vlož sem text zálohy (JSON):');
      if (t) nahrajZalohu(t);
      break;
    }
    case 'smazat':
      if (confirm('Opravdu smazat postup? Uloží se checkpoint, takže to půjde vrátit.')) {
        U.ulozCheckpoint(postup, 'Před smazáním');
        postup = { ...novyPostup(), zvuk: postup.zvuk, vibrace: postup.vibrace, kvalita: postup.kvalita, videlNavod: true };
        U.uloz(postup); toast('Postup smazán.'); svet.postavDen(null, postup.urovne);
      }
      ukazNastaveni(); break;
    default: break;
  }
}

function nahrajZalohu(text) {
  try {
    const n = nactiPostup(text, VYLEPSENI);
    U.ulozCheckpoint(postup, 'Před importem');
    postup = n; U.uloz(postup);
    zvuk.zapnuto = postup.zvuk;
    toast(`Záloha načtena – den ${dalsiDen(n)}, ${n.penize} Kč.`);
    svet.postavDen(null, postup.urovne);
  } catch (e) { toast(e.message); }
  if (obrazovka === 'nastaveni') ukazNastaveni();
}

window.addEventListener('load', start);
// pro testy v prohlížeči
window.__jirina = { get engine() { return engine; }, get svet() { return svet; }, spustitDen, provedAkci, get postup() { return postup; } };
