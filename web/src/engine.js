// Herní engine jednoho dne – čistá logika bez 3D, řízená tick(dt) a akcemi hráče.
// Hráč má jednu „ruku“: bere suroviny, pokládá je na stanice, skládá talíře a podává hostům.

import {
  HLASKY, KROKY, NAPOJE, RECEPTY, STANICE, SUROVINY, TYPY_HOSTU,
  napoj, potrebujeTroubu, recept, surovina,
} from './katalog.js';

export const MAX_SRDCI = 3;
export const POCET_SEDADEL = 4;
export const PRIDAVEK_CASU_REZERVA = 45;
const MAX_NA_TALIRI = 4;

/** Jednoduchý deterministický generátor (kvůli testům). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Parametry dne – obtížnost roste se dnem. */
export function konfiguraceDne(den, recepty, napoje) {
  if (!recepty.length) throw new Error('Den nemá recepty');
  const pocet = Math.min(4 + den, 14);
  const prumer = recepty.reduce((s, r) => s + r.cena, 0) / recepty.length;
  const prumerNapoj = napoje.length ? napoje.reduce((s, n) => s + n.cena, 0) / napoje.length : 0;
  const sanceNapoje = napoje.length ? 0.6 : 0;
  const zaklad = pocet * (prumer + prumerNapoj * sanceNapoje);
  return {
    den,
    pocetHostu: pocet,
    intervalHostu: Math.max(7, 15 - den * 0.6),
    zakladniTrpelivost: Math.max(55, 95 - den * 3),
    casDne: 100 + pocet * 22,
    maxSoucasne: den < 3 ? 3 : 4,
    recepty,
    napoje,
    sanceNapoje,
    cilDvou: Math.round(zaklad * 0.85),
    cilTri: Math.round(zaklad * 1.1),
    minObslouzeno: Math.ceil(pocet / 2),
  };
}

// --- pomocné funkce pro „multimnožiny“ surovin ---
export function jePodmnozina(a, b) {
  const zb = [...b];
  for (const x of a) {
    const i = zb.indexOf(x);
    if (i < 0) return false;
    zb.splice(i, 1);
  }
  return true;
}
export const stejne = (a, b) => a.length === b.length && jePodmnozina(a, b);
export function chybi(maPolozky, potreba) {
  const zb = [...maPolozky];
  const out = [];
  for (const x of potreba) {
    const i = zb.indexOf(x);
    if (i < 0) out.push(x);
    else zb.splice(i, 1);
  }
  return out;
}

export const jeHotova = (p) => p.stav === 'ok' && p.krok >= surovina(p.id).kroky.length;
export const dalsiStanice = (p) => {
  const k = surovina(p.id).kroky[p.krok];
  return k ? KROKY[k].stanice : null;
};

export class HerniEngine {
  constructor(konfig, bonusy, zachrany = { deky: 0, rezervy: 0 }, random = Math.random) {
    this.k = konfig;
    this.b = bonusy;
    this.rnd = random;
    this.uid = 1;
    this.udalosti = [];

    this.sloty = [];
    const pridej = (stanice, n) => { for (let i = 0; i < n; i++) this.sloty.push({ stanice, poradi: i, polozka: null, progres: 0, prepal: 0, faze: null }); };
    pridej('prkenko', bonusy.mistPrkenko);
    pridej('plotna', bonusy.mistPlotny);
    pridej('trouba', bonusy.mistTrouba);

    this.talire = Array.from({ length: bonusy.pocetTaliru }, (_, i) => ({ index: i, slozky: [] }));
    this.kohouty = Array.from({ length: bonusy.pocetKohoutu }, (_, i) => ({ index: i, napojId: null, progres: 0 }));
    this.ruka = null;

    this.hoste = [];
    this.odchazejici = [];
    this.zbyvaPrijit = konfig.pocetHostu;
    this.doDalsiho = 2;
    this.cas = konfig.casDne;
    this.srdce = MAX_SRDCI;
    this.trzba = 0;
    this.dysko = 0;
    this.obslouzeno = 0;
    this.odeslo = 0;
    this.deky = zachrany.deky;
    this.rezervy = zachrany.rezervy;
    this.rezervaPouzita = false;
    this.cekaRezerva = null; // 'srdce' | 'cas'
    this.vysledek = null;
    this.hlaska = this.vyber(HLASKY.zacatek);

    const potrebne = new Set(konfig.recepty.flatMap((r) => r.slozky));
    this.spiz = SUROVINY.filter((s) => potrebne.has(s.id));
  }

  get bezi() { return !this.vysledek && !this.cekaRezerva; }
  vyber(pole) { return pole[Math.floor(this.rnd() * pole.length)]; }
  ud(typ, data = {}) { this.udalosti.push({ typ, ...data }); }
  vyzvednout() { const u = this.udalosti; this.udalosti = []; return u; }
  chyba(text) { this.hlaska = text; this.ud('chyba'); }
  nova(id) { return { uid: this.uid++, id, krok: 0, stav: 'ok', cerstvost: 1 }; }

  // ======================================================== smyčka
  tick(dtVstup) {
    if (!this.bezi) return;
    const dt = Math.min(Math.max(dtVstup, 0), 0.1);
    this.cas -= dt;
    this.stanice(dt);
    this.chladnuti(dt);
    this.vycep(dt);
    this.odchody(dt);
    this.trpelivost(dt);
    if (!this.bezi) return;
    this.prichody(dt);
    this.kontrolaKonce();
  }

  stanice(dt) {
    for (const [i, s] of this.sloty.entries()) {
      const p = s.polozka;
      if (!p || s.stanice === 'prkenko') continue;
      const trouba = s.stanice === 'trouba';
      const nasobek = trouba ? this.b.nasobekPeceni : this.b.nasobekVareni;
      const tolerance = trouba ? this.b.tolerancePeceni : this.b.toleranceVareni;
      if (s.faze === 'zpracovava') {
        s.progres += dt / ((surovina(p.id).cas || 6) * nasobek);
        if (s.progres >= 1) { s.progres = 1; s.faze = 'hotovo'; s.prepal = 0; this.ud('hotovo', { slot: i }); }
      } else if (s.faze === 'hotovo' && !this.b.autoOhrivac) {
        s.prepal += dt / tolerance;
        if (s.prepal >= 1) {
          s.prepal = 1; s.faze = 'spaleno'; p.stav = 'spaleno';
          this.hlaska = this.vyber(HLASKY.spaleno);
          this.ud('spaleno', { slot: i });
        }
      }
    }
  }

  chladnuti(dt) {
    const d = dt / this.b.casChladnuti;
    for (const t of this.talire) for (const p of t.slozky) p.cerstvost = Math.max(0, p.cerstvost - d);
    if (this.ruka?.typ === 'talir') for (const p of this.ruka.slozky) p.cerstvost = Math.max(0, p.cerstvost - d);
  }

  vycep(dt) {
    for (const [i, k] of this.kohouty.entries()) {
      if (!k.napojId || k.progres >= 1) continue;
      k.progres += dt / (napoj(k.napojId).cas * this.b.nasobekVycepu);
      if (k.progres >= 1) { k.progres = 1; this.ud('natoceno', { kohout: i }); }
    }
  }

  odchody(dt) {
    for (const o of this.odchazejici) o.zbyva -= dt;
    this.odchazejici = this.odchazejici.filter((o) => o.zbyva > 0);
  }

  trpelivost(dt) {
    for (const h of [...this.hoste]) {
      h.prichod = Math.min(1, h.prichod + dt / 1.2);
      h.trpelivost -= dt;
      if (h.trpelivost <= 0) {
        this.hoste = this.hoste.filter((x) => x !== h);
        this.odchazejici.push({ host: h, spokojeny: false, zbyva: 1.4 });
        this.srdce -= 1;
        this.odeslo += 1;
        this.hlaska = this.vyber(HLASKY.odesel);
        this.ud('odchod', { uid: h.uid, spokojeny: false });
      }
    }
    if (this.srdce <= 0) {
      this.srdce = 0;
      if (!this.rezervaPouzita && this.rezervy > 0) this.cekaRezerva = 'srdce';
      else this.ukonci(false);
    }
  }

  prichody(dt) {
    if (this.zbyvaPrijit <= 0 || this.hoste.length >= this.k.maxSoucasne) return;
    const obsazena = new Set([...this.hoste, ...this.odchazejici.map((o) => o.host)].map((h) => h.sedadlo));
    const volna = [...Array(POCET_SEDADEL).keys()].filter((i) => !obsazena.has(i));
    if (!volna.length) return;
    this.doDalsiho -= dt;
    if (this.doDalsiho > 0) return;
    const typ = Math.floor(this.rnd() * TYPY_HOSTU.length);
    const r = this.k.recepty[Math.floor(this.rnd() * this.k.recepty.length)];
    const napojId = this.k.napoje.length && this.rnd() < this.k.sanceNapoje
      ? this.k.napoje[Math.floor(this.rnd() * this.k.napoje.length)].id : null;
    const kroky = r.slozky.reduce((s, id) => s + surovina(id).kroky.length, 0);
    const max = (this.k.zakladniTrpelivost + kroky * 5 + (napojId ? 8 : 0))
      * TYPY_HOSTU[typ].nasobek * this.b.nasobekTrpelivosti;
    const sedadlo = volna[Math.floor(this.rnd() * volna.length)];
    this.hoste.push({
      uid: this.uid++, typ, receptId: r.id, napojId, sedadlo,
      trpelivost: max, max, jidloDodano: false, napojDodan: false, prichod: 0,
    });
    this.zbyvaPrijit -= 1;
    this.doDalsiho = this.k.intervalHostu * (0.8 + this.rnd() * 0.4);
    this.ud('prichod', { sedadlo });
  }

  kontrolaKonce() {
    if (this.zbyvaPrijit === 0 && this.hoste.length === 0) {
      this.ukonci(this.obslouzeno >= this.k.minObslouzeno);
      return;
    }
    if (this.cas <= 0) {
      this.cas = 0;
      if (!this.rezervaPouzita && this.rezervy > 0) this.cekaRezerva = 'cas';
      else this.zavriPoCase();
    }
  }

  zavriPoCase() {
    this.odeslo += this.hoste.length + this.zbyvaPrijit;
    for (const h of this.hoste) this.odchazejici.push({ host: h, spokojeny: false, zbyva: 1.4 });
    this.hoste = [];
    this.zbyvaPrijit = 0;
    this.ukonci(this.srdce > 0 && this.obslouzeno >= this.k.minObslouzeno);
  }

  ukonci(vyhra) {
    if (this.vysledek) return;
    this.cekaRezerva = null;
    const celkem = this.trzba + this.dysko;
    const hvezdy = !vyhra ? 0 : (celkem >= this.k.cilTri && this.odeslo === 0) ? 3 : celkem >= this.k.cilDvou ? 2 : 1;
    const text = this.vyber(vyhra ? HLASKY.vyhra : HLASKY.prohra);
    this.vysledek = {
      vyhra, hvezdy, trzba: this.trzba, dysko: this.dysko, celkem,
      obslouzeno: this.obslouzeno, odeslo: this.odeslo, pocet: this.k.pocetHostu, hlaska: text,
    };
    this.hlaska = text;
    this.ud(vyhra ? 'vyhra' : 'prohra');
  }

  // ======================================================== akce hráče

  /** Vezme surovinu ze spíže do ruky. */
  vzitZeSpize(id) {
    if (!this.bezi) return;
    if (this.ruka) { this.chyba('Máš plné ruce – nejdřív to někam polož.'); return; }
    this.ruka = { typ: 'polozka', polozka: this.nova(id) };
    const s = surovina(id);
    const kam = s.kroky.length ? STANICE[KROKY[s.kroky[0]].stanice].nazev.toLowerCase() : 'talíř';
    this.hlaska = `${s.nazev} v ruce → ${kam}.`;
    this.ud('vzit');
  }

  klepnoutNaSlot(i) {
    if (!this.bezi) return;
    const s = this.sloty[i];
    if (!s) return;
    if (!s.polozka) {
      const p = this.ruka?.typ === 'polozka' ? this.ruka.polozka : null;
      if (!this.ruka) { this.hlaska = `${STANICE[s.stanice].nazev} je volné – vezmi surovinu ze spíže.`; return; }
      if (!p) { this.chyba('Talíř ani pití na plotnu nepatří.'); return; }
      if (p.stav === 'spaleno') { this.chyba('Spálené patří do koše.'); return; }
      if (jeHotova(p)) { this.chyba('Tohle je hotové – polož to na talíř.'); return; }
      const kam = dalsiStanice(p);
      if (kam !== s.stanice) { this.chyba(`${surovina(p.id).nazev} patří na: ${STANICE[kam].nazev.toLowerCase()}.`); return; }
      s.polozka = p; s.faze = 'zpracovava'; s.progres = 0; s.prepal = 0;
      this.ruka = null;
      this.ud('polozit', { slot: i, stanice: s.stanice });
      return;
    }
    if (s.faze === 'zpracovava') {
      if (s.stanice === 'prkenko') {
        s.progres += this.b.krajeniZaKlepnuti / (surovina(s.polozka.id).krajeni || 1);
        this.ud('krajeni', { slot: i });
        if (s.progres >= 1) { s.progres = 1; s.faze = 'hotovo'; this.ud('hotovo', { slot: i }); }
      } else {
        this.hlaska = 'Ještě to není hotové, chvilku strpení.';
      }
      return;
    }
    // hotovo nebo spáleno → vzít do ruky
    if (this.ruka) { this.chyba('Máš plné ruce.'); return; }
    const p = s.polozka;
    if (s.faze === 'hotovo') {
      p.krok += 1;
      p.cerstvost = 1;
      const dalsi = dalsiStanice(p);
      this.hlaska = dalsi ? `${surovina(p.id).nazev} → teď na: ${STANICE[dalsi].nazev.toLowerCase()}.` : `${surovina(p.id).nazev} hotovo → na talíř!`;
    } else {
      this.hlaska = 'Spálené… hoď to do koše.';
    }
    this.ruka = { typ: 'polozka', polozka: p };
    s.polozka = null; s.faze = null; s.progres = 0; s.prepal = 0;
    this.ud('vzit', { slot: i });
  }

  /** Hasicí deka – zachrání první spálené jídlo na stanici. */
  pouzitDeku() {
    if (!this.bezi) return;
    const i = this.sloty.findIndex((s) => s.faze === 'spaleno');
    if (i < 0) { this.hlaska = 'Nic se nepálí, deka počká.'; return; }
    if (this.deky <= 0) { this.chyba('Nemáš hasicí deku – kup ji v obchodě.'); return; }
    const s = this.sloty[i];
    this.deky -= 1;
    s.faze = 'hotovo'; s.prepal = 0; s.polozka.stav = 'ok';
    this.hlaska = HLASKY.zachraneno;
    this.ud('zachrana', { slot: i });
  }

  klepnoutNaTalir(i) {
    if (!this.bezi) return;
    const t = this.talire[i];
    if (!t) return;
    const r = this.ruka;
    if (r?.typ === 'polozka') {
      const p = r.polozka;
      if (p.stav === 'spaleno') { this.chyba('Spálené na talíř nedáme!'); return; }
      if (!jeHotova(p)) { this.chyba(`${surovina(p.id).nazev} ještě není hotové – patří na: ${STANICE[dalsiStanice(p)].nazev.toLowerCase()}.`); return; }
      if (t.slozky.length >= MAX_NA_TALIRI) { this.chyba('Talíř je plný.'); return; }
      t.slozky.push(p);
      this.ruka = null;
      const hotovyRecept = this.k.recepty.find((rc) => stejne(t.slozky.map((x) => x.id), rc.slozky));
      this.hlaska = hotovyRecept ? `${hotovyRecept.nazev} je hotový! Vezmi talíř a podej ho.` : 'Na talíři to roste…';
      this.ud('naTalir', { talir: i });
      return;
    }
    if (r?.typ === 'talir') {
      if (t.slozky.length) { this.chyba('Tady už jídlo leží.'); return; }
      t.slozky = r.slozky;
      this.ruka = null;
      this.ud('polozit', { talir: i });
      return;
    }
    if (r?.typ === 'napoj') { this.chyba('Pití podej rovnou hostovi.'); return; }
    if (!t.slozky.length) { this.hlaska = 'Prázdný talíř – polož na něj hotové jídlo.'; return; }
    this.ruka = { typ: 'talir', slozky: t.slozky };
    t.slozky = [];
    this.hlaska = 'Talíř v ruce – klepni na hosta.';
    this.ud('vzit', { talir: i });
  }

  natocit(napojId) {
    if (!this.bezi) return;
    const k = this.kohouty.find((x) => !x.napojId);
    if (!k) { this.chyba('Všechny pípy jedou – počkej.'); return; }
    k.napojId = napojId; k.progres = 0;
    this.hlaska = `Točím: ${napoj(napojId).nazev}…`;
    this.ud('tocit', { kohout: k.index });
  }

  klepnoutNaKohout(i) {
    if (!this.bezi) return;
    const k = this.kohouty[i];
    if (!k) return;
    if (!k.napojId) { this.hlaska = 'Vyber nápoj na tlačítkách výčepu.'; return; }
    if (k.progres < 1) { this.hlaska = 'Ještě se točí…'; return; }
    if (this.ruka) { this.chyba('Máš plné ruce.'); return; }
    this.ruka = { typ: 'napoj', id: k.napojId };
    k.napojId = null; k.progres = 0;
    this.ud('vzit', { kohout: i });
  }

  /** Vyhodí obsah ruky do koše. */
  kos() {
    if (!this.bezi) return;
    if (!this.ruka) { this.hlaska = 'Koš je hladový, ale ruce máš prázdné.'; return; }
    this.ruka = null;
    this.ud('kos');
  }

  klepnoutNaHosta(uid) {
    if (!this.bezi) return;
    const h = this.hoste.find((x) => x.uid === uid);
    if (!h) return;
    const rc = recept(h.receptId);
    const r = this.ruka;
    if (!r) {
      const co = [rc.nazev, h.jidloDodano ? '✔' : null].filter(Boolean).join(' ');
      const pit = h.napojId ? ` + ${napoj(h.napojId).nazev}${h.napojDodan ? ' ✔' : ''}` : '';
      this.hlaska = `${TYPY_HOSTU[h.typ].jmeno}: ${co}${pit}`;
      return;
    }
    if (r.typ === 'napoj') {
      if (h.napojId !== r.id || h.napojDodan) { this.chyba(h.napojId ? `${TYPY_HOSTU[h.typ].jmeno} chce ${napoj(h.napojId).nazev}.` : 'Tenhle host nic k pití nechtěl.'); return; }
      h.napojDodan = true;
      const n = napoj(r.id);
      const tip = Math.round(n.cena * 0.2 * this.pomer(h) * this.b.nasobekDyska);
      this.trzba += n.cena; this.dysko += tip;
      this.ruka = null;
      this.hlaska = `${this.vyber(HLASKY.napoj)} (+${n.cena} Kč)`;
      this.ud('napoj', { uid: h.uid });
      this.zkontrolujHotovo(h);
      return;
    }
    if (r.typ === 'polozka') { this.chyba('Nejdřív to dej na talíř.'); return; }
    // talíř
    if (h.jidloDodano) { this.chyba('Jídlo už má.'); return; }
    const ids = r.slozky.map((p) => p.id);
    if (!stejne(ids, rc.slozky)) {
      const ch = chybi(ids, rc.slozky);
      const navic = chybi(rc.slozky, ids);
      if (navic.length) this.chyba(`Tohle si nedal – chce ${rc.nazev}.`);
      else this.chyba('Ještě chybí: ' + ch.map((id) => surovina(id).nazev).join(', '));
      return;
    }
    const cerstvost = r.slozky.reduce((s, p) => s + p.cerstvost, 0) / r.slozky.length;
    const studene = cerstvost < 0.15;
    const tip = studene ? 0 : Math.round(rc.cena * 0.3 * this.pomer(h) * cerstvost * this.b.nasobekDyska);
    this.trzba += rc.cena; this.dysko += tip;
    h.jidloDodano = true;
    this.ruka = null;
    this.hlaska = studene ? this.vyber(HLASKY.studene)
      : `${this.vyber(HLASKY.obslouzeno)} (+${rc.cena} Kč${tip ? `, dýško ${tip} Kč` : ''})`;
    this.ud('obslouzeno', { uid: h.uid });
    this.zkontrolujHotovo(h);
  }

  pomer(h) { return Math.max(0, Math.min(1, h.trpelivost / h.max)); }

  zkontrolujHotovo(h) {
    if (!h.jidloDodano || (h.napojId && !h.napojDodan)) return;
    this.hoste = this.hoste.filter((x) => x !== h);
    this.odchazejici.push({ host: h, spokojeny: true, zbyva: 1.4 });
    this.obslouzeno += 1;
    this.ud('odchod', { uid: h.uid, spokojeny: true });
    this.kontrolaKonce();
  }

  pouzitRezervu() {
    const duvod = this.cekaRezerva;
    if (!duvod) return;
    if (this.rezervy <= 0) { this.odmitnoutRezervu(); return; }
    this.rezervy -= 1;
    this.rezervaPouzita = true;
    this.cekaRezerva = null;
    if (duvod === 'srdce') this.srdce = 2; else this.cas += PRIDAVEK_CASU_REZERVA;
    for (const h of this.hoste) h.trpelivost = h.max;
    this.hlaska = HLASKY.rezerva;
    this.ud('rezerva');
  }

  odmitnoutRezervu() {
    const duvod = this.cekaRezerva;
    if (!duvod) return;
    this.cekaRezerva = null;
    this.rezervaPouzita = true;
    if (duvod === 'srdce') this.ukonci(false); else this.zavriPoCase();
  }

  vzdat() { if (!this.vysledek) { this.cekaRezerva = null; this.ukonci(false); } }
}

// ===========================================================================
// Trvalý postup hráče (ukládá se jako JSON)
// ===========================================================================

export const VERZE_ULOZENI = 2;

export function novyPostup() {
  return {
    verze: VERZE_ULOZENI, penize: 150, dokoncenoDnu: 0, hvezdy: {}, urovne: {},
    deky: 1, rezervy: 1, zvuk: true, vibrace: true, kvalita: 'vysoka', citlivost: 1, autoOtaceni: true, videlNavod: false,
    obslouzenoCelkem: 0, vydelanoCelkem: 0,
  };
}

export const dalsiDen = (p) => p.dokoncenoDnu + 1;

export function receptyProDen(p, den, mistTrouba) {
  return RECEPTY.filter((r) => r.odDne <= den && (!potrebujeTroubu(r) || mistTrouba > 0));
}
export const napojeProDen = (den) => NAPOJE.filter((n) => n.odDne <= den);

/** Načte a zkontroluje zálohu; při chybě vyhodí výjimku s českou zprávou. */
export function nactiPostup(text, VYLEPSENI) {
  let o;
  try { o = JSON.parse(String(text).trim()); } catch { throw new Error('Soubor není platný JSON.'); }
  if (typeof o !== 'object' || o === null || !('penize' in o) || !('dokoncenoDnu' in o)) {
    throw new Error('Tohle není záloha Vaření u Jiřiny.');
  }
  const z = novyPostup();
  const cislo = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : d);
  z.penize = cislo(o.penize);
  z.dokoncenoDnu = cislo(o.dokoncenoDnu);
  z.deky = cislo(o.deky, 0);
  z.rezervy = cislo(o.rezervy, 0);
  z.zvuk = o.zvuk !== false;
  z.vibrace = o.vibrace !== false;
  z.autoOtaceni = o.autoOtaceni !== false;
  z.videlNavod = o.videlNavod === true;
  z.kvalita = ['nizka', 'stredni', 'vysoka'].includes(o.kvalita) ? o.kvalita : 'vysoka';
  z.citlivost = Math.min(2, Math.max(0.4, Number(o.citlivost) || 1));
  z.obslouzenoCelkem = cislo(o.obslouzenoCelkem);
  z.vydelanoCelkem = cislo(o.vydelanoCelkem);
  for (const [den, h] of Object.entries(o.hvezdy || {})) if (Number(den) > 0) z.hvezdy[den] = Math.min(3, cislo(h));
  for (const [id, lvl] of Object.entries(o.urovne || {})) {
    const v = VYLEPSENI.find((x) => x.id === id);
    if (v) z.urovne[id] = Math.min(v.ceny.length, cislo(lvl));
  }
  return z;
}

/** Nákup vylepšení / spotřebního předmětu. Vrací {ok, postup} nebo {ok:false, zprava}. */
export function koupit(p, polozka, spotrebni) {
  if (spotrebni) {
    if (p.penize < polozka.cena) return { ok: false, zprava: `Chybí ${polozka.cena - p.penize} Kč.` };
    const n = { ...p, penize: p.penize - polozka.cena };
    if (polozka.id === 'deka') n.deky += 1; else n.rezervy += 1;
    return { ok: true, postup: n };
  }
  const lvl = p.urovne[polozka.id] || 0;
  if (lvl >= polozka.ceny.length) return { ok: false, zprava: 'Už je na maximu.' };
  const cena = polozka.ceny[lvl];
  if (p.penize < cena) return { ok: false, zprava: `Chybí ${cena - p.penize} Kč.` };
  return { ok: true, postup: { ...p, penize: p.penize - cena, urovne: { ...p.urovne, [polozka.id]: lvl + 1 } } };
}
