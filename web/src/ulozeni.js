// Ukládání postupu: přes Android most (SharedPreferences), v prohlížeči přes localStorage.
import { VYLEPSENI } from './katalog.js';
import { nactiPostup, novyPostup } from './engine.js';

const KLIC = 'jirina_postup';
const KLIC_CP = 'jirina_checkpoint';
const most = () => window.Android;

function cti(k) {
  try { return most()?.nacist ? most().nacist(k) : localStorage.getItem(k); } catch { return null; }
}
function pis(k, v) {
  try { if (most()?.ulozit) most().ulozit(k, v); else localStorage.setItem(k, v); } catch { /* plné úložiště */ }
}

export function nacti() {
  const t = cti(KLIC);
  if (!t) return novyPostup();
  try { return nactiPostup(t, VYLEPSENI); } catch { return novyPostup(); }
}
export const uloz = (p) => pis(KLIC, JSON.stringify(p));

export function ulozCheckpoint(p, duvod) {
  const d = new Date();
  const popis = `${duvod} (${d.getDate()}. ${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')})`;
  pis(KLIC_CP, JSON.stringify({ popis, postup: p }));
  return popis;
}
export function nactiCheckpoint() {
  const t = cti(KLIC_CP);
  if (!t) return null;
  try { const o = JSON.parse(t); return { popis: o.popis, postup: nactiPostup(JSON.stringify(o.postup), VYLEPSENI) }; } catch { return null; }
}

/** Export zálohy – na Androidu dialog „Uložit soubor“, v prohlížeči stažení. */
export function exportuj(p) {
  const json = JSON.stringify(p, null, 2);
  if (most()?.exportovat) { most().exportovat(json); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = 'vareni-u-jiriny-zaloha.json';
  a.click();
}

/** Import zálohy – výsledek přijde do callbacku jako text. */
export function importuj(callback) {
  window.jirinaImport = (text) => callback(text);
  if (most()?.importovat) { most().importovat(); return; }
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'application/json,.json,text/plain';
  i.onchange = async () => { const f = i.files?.[0]; if (f) callback(await f.text()); };
  i.click();
}

export async function kopiruj(text) {
  if (most()?.kopirovat) { most().kopirovat(text); return true; }
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
