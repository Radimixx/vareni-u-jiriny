import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HerniEngine, konfiguraceDne, mulberry32, novyPostup, nactiPostup, koupit, receptyProDen, napojeProDen } from '../src/engine.js';
import { RECEPTY, NAPOJE, VYLEPSENI, bonusy, recept } from '../src/katalog.js';

const kfg = (ids = ['chlebicek'], napoje = []) => konfiguraceDne(1, ids.map(recept), napoje);
const cekej = (e, s) => { for (let t = 0; t < s; t += 0.05) e.tick(0.05); };
const slot = (e, st) => e.sloty.findIndex((s) => s.stanice === st);

test('chlebíček: spíž → prkénko/plotna → talíř → host', () => {
  const e = new HerniEngine(kfg(), bonusy(), { deky: 1, rezervy: 1 }, mulberry32(1));
  cekej(e, 2.2);
  const host = e.hoste[0];
  assert.ok(host);
  e.vzitZeSpize('vejce'); e.klepnoutNaSlot(slot(e, 'plotna'));
  e.vzitZeSpize('sunka'); e.klepnoutNaSlot(slot(e, 'prkenko'));
  for (let i = 0; i < 6; i++) e.klepnoutNaSlot(slot(e, 'prkenko'));
  e.klepnoutNaSlot(slot(e, 'prkenko')); // vezmi nakrájenou šunku
  e.klepnoutNaTalir(0);
  e.vzitZeSpize('chleb'); e.klepnoutNaTalir(0);
  cekej(e, 5.2);
  e.klepnoutNaSlot(slot(e, 'plotna')); // vezmi vejce
  e.klepnoutNaTalir(0);
  e.klepnoutNaTalir(0); // vezmi talíř
  assert.equal(e.ruka.typ, 'talir');
  e.klepnoutNaHosta(host.uid);
  assert.equal(e.obslouzeno, 1);
  assert.equal(e.trzba, 59);
  assert.ok(e.dysko > 0);
  assert.equal(e.odchazejici.length, 1);
});

test('špatné stanice a plné ruce hlásí chybu', () => {
  const e = new HerniEngine(kfg(), bonusy(), {}, mulberry32(2));
  e.vzitZeSpize('vejce');
  e.klepnoutNaSlot(slot(e, 'prkenko'));
  assert.ok(e.ruka, 'vejce na prkénko nepatří');
  e.vzitZeSpize('chleb');
  assert.equal(e.ruka.polozka.id, 'vejce');
});

test('připálení, hasicí deka a ohřívač', () => {
  const e = new HerniEngine(kfg(), bonusy(), { deky: 1, rezervy: 0 }, mulberry32(3));
  e.vzitZeSpize('vejce'); e.klepnoutNaSlot(slot(e, 'plotna'));
  cekej(e, 5 + 7.5);
  assert.equal(e.sloty[slot(e, 'plotna')].faze, 'spaleno');
  e.pouzitDeku();
  assert.equal(e.sloty[slot(e, 'plotna')].faze, 'hotovo');
  assert.equal(e.deky, 0);

  const o = new HerniEngine(kfg(), bonusy({ ohrivac: 1 }), {}, mulberry32(3));
  o.vzitZeSpize('vejce'); o.klepnoutNaSlot(slot(o, 'plotna'));
  cekej(o, 30);
  assert.equal(o.sloty[slot(o, 'plotna')].faze, 'hotovo');
});

test('nápoje z výčepu', () => {
  const e = new HerniEngine(kfg(['chlebicek'], [NAPOJE[0]]), bonusy(), {}, mulberry32(5));
  e.k.sanceNapoje = 1;
  cekej(e, 2.2);
  const h = e.hoste[0];
  assert.equal(h.napojId, 'kofola');
  e.natocit('kofola');
  cekej(e, 3.2);
  e.klepnoutNaKohout(0);
  e.klepnoutNaHosta(h.uid);
  assert.equal(h.napojDodan, true);
  assert.equal(e.trzba, 35);
});

test('rezerva při ztrátě srdíček a prohra bez ní', () => {
  const e = new HerniEngine(kfg(), bonusy(), { deky: 0, rezervy: 1 }, mulberry32(7));
  for (let i = 0; i < 100000 && !e.cekaRezerva && !e.vysledek; i++) e.tick(0.1);
  assert.equal(e.cekaRezerva, 'srdce');
  e.pouzitRezervu();
  assert.equal(e.srdce, 2);
  const p = new HerniEngine(kfg(), bonusy(), { deky: 0, rezervy: 0 }, mulberry32(7));
  for (let i = 0; i < 100000 && !p.vysledek; i++) p.tick(0.1);
  assert.equal(p.vysledek.vyhra, false);
});

test('postup: obchod, záloha JSON a recepty s troubou', () => {
  let p = { ...novyPostup(), penize: 1000 };
  const r = koupit(p, VYLEPSENI.find((v) => v.id === 'trouba'));
  assert.ok(r.ok);
  p = r.postup;
  assert.equal(p.penize, 400);
  const z = nactiPostup(JSON.stringify({ ...p, hvezdy: { 1: 3 } }), VYLEPSENI);
  assert.equal(z.urovne.trouba, 1);
  assert.equal(z.hvezdy[1], 3);
  assert.throws(() => nactiPostup('{"a":1}', VYLEPSENI));
  assert.ok(receptyProDen(p, 10, 0).every((x) => x.id !== 'svickova'));
  assert.ok(receptyProDen(p, 10, 1).some((x) => x.id === 'svickova'));
  assert.equal(napojeProDen(1).length, 1);
});
