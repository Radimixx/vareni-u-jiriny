// Katalog hry „Vaření u Jiřiny“ – suroviny, recepty, nápoje, hosté, obchod a hlášky.
// Čistá data bez závislosti na 3D, aby šla testovat v Node.

/** Kroky zpracování a stanice, na kterých se dělají. */
export const KROKY = {
  krajet: { stanice: 'prkenko', popis: 'nakrájet' },
  varit: { stanice: 'plotna', popis: 'uvařit / osmažit' },
  pect: { stanice: 'trouba', popis: 'upéct' },
};

export const STANICE = {
  prkenko: { nazev: 'Prkénko', emoji: '🔪' },
  plotna: { nazev: 'Plotna', emoji: '🍳' },
  trouba: { nazev: 'Trouba', emoji: '♨️' },
};

/**
 * Suroviny ve spíži. `kroky` = pořadí zpracování (prázdné = jde rovnou na talíř).
 * `cas` = základní doba vaření/pečení v s, `krajeni` = obtížnost krájení (víc = víc klepnutí).
 * `barva` slouží 3D modelu.
 */
export const SUROVINY = [
  { id: 'chleb', nazev: 'Chléb', emoji: '🍞', kroky: [], barva: '#c58b4a' },
  { id: 'vejce', nazev: 'Vejce', emoji: '🥚', kroky: ['varit'], cas: 5, barva: '#f5efe2' },
  { id: 'sunka', nazev: 'Šunka', emoji: '🥓', kroky: ['krajet'], krajeni: 0.8, barva: '#e8909a' },
  { id: 'okurka', nazev: 'Okurka', emoji: '🥒', kroky: ['krajet'], krajeni: 0.8, barva: '#4f9a3a' },
  { id: 'cibule', nazev: 'Cibule', emoji: '🧅', kroky: ['krajet'], krajeni: 1, barva: '#d9b46a' },
  { id: 'burt', nazev: 'Buřt', emoji: '🌭', kroky: ['krajet'], krajeni: 0.9, barva: '#b5523b' },
  { id: 'brambory', nazev: 'Brambory', emoji: '🥔', kroky: ['varit', 'krajet'], cas: 7, krajeni: 1.2, barva: '#c9a56a' },
  { id: 'rizek', nazev: 'Řízek', emoji: '🍖', kroky: ['krajet', 'varit'], cas: 7, krajeni: 1.1, barva: '#e6b98a' },
  { id: 'omacka', nazev: 'Svíčková omáčka', emoji: '🥕', kroky: ['krajet', 'varit'], cas: 8, krajeni: 1.2, barva: '#e98a2c' },
  { id: 'hovezi', nazev: 'Hovězí', emoji: '🥩', kroky: ['pect'], cas: 10, barva: '#9c2f2f' },
  { id: 'knedlik', nazev: 'Knedlík', emoji: '🥟', kroky: ['varit'], cas: 6, barva: '#f3ead2' },
  { id: 'houby', nazev: 'Houby', emoji: '🍄', kroky: ['krajet', 'varit'], cas: 6, krajeni: 0.9, barva: '#a47a52' },
  { id: 'smetana', nazev: 'Smetana', emoji: '🥛', kroky: [], barva: '#fbfaf3' },
  { id: 'jahody', nazev: 'Jahody', emoji: '🍓', kroky: ['krajet'], krajeni: 0.7, barva: '#d8283b' },
  { id: 'tvaroh', nazev: 'Tvaroh', emoji: '🧀', kroky: [], barva: '#f7f3e3' },
  { id: 'toast', nazev: 'Toast', emoji: '🥖', kroky: ['pect'], cas: 6, barva: '#e2c18a' },
  { id: 'avokado', nazev: 'Avokádo', emoji: '🥑', kroky: ['krajet'], krajeni: 0.9, barva: '#5f8a2e' },
  { id: 'kure', nazev: 'Kuře', emoji: '🍗', kroky: ['krajet', 'varit'], cas: 7, krajeni: 1, barva: '#f0c9a8' },
  { id: 'ryze', nazev: 'Rýže', emoji: '🍚', kroky: ['varit'], cas: 8, barva: '#fafafa' },
];

export const RECEPTY = [
  { id: 'chlebicek', nazev: 'Chlebíček', emoji: '🥪', slozky: ['chleb', 'sunka', 'vejce'], cena: 59, odDne: 1,
    popis: 'Rychlovka z výlohy – chléb, šunka a vajíčko natvrdo.' },
  { id: 'utopenec', nazev: 'Utopenec', emoji: '🌭', slozky: ['burt', 'cibule', 'chleb'], cena: 69, odDne: 1,
    popis: 'Nakládaný buřt s cibulí a kusem chleba k pivu.' },
  { id: 'kulajda', nazev: 'Kulajda', emoji: '🥣', slozky: ['houby', 'smetana', 'vejce'], cena: 119, odDne: 2,
    popis: 'Jihočeská polévka s houbami, smetanou a vejcem.' },
  { id: 'rizek', nazev: 'Řízek se salátem', emoji: '🍽️', slozky: ['rizek', 'brambory', 'okurka'], cena: 189, odDne: 3,
    popis: 'Nedělní klasika – smažený řízek a bramborový salát s okurkou.' },
  { id: 'ovocne', nazev: 'Ovocné knedlíky', emoji: '🍡', slozky: ['knedlik', 'jahody', 'tvaroh'], cena: 139, odDne: 4,
    popis: 'Jahodové knedlíky sypané tvarohem.' },
  { id: 'svickova', nazev: 'Svíčková', emoji: '🍛', slozky: ['hovezi', 'omacka', 'knedlik'], cena: 229, odDne: 5,
    popis: 'Královna české kuchyně. Potřebuje troubu!' },
  { id: 'toast', nazev: 'Avokádový toast', emoji: '🥑', slozky: ['toast', 'avokado', 'vejce'], cena: 149, odDne: 6,
    popis: 'Moderní snídaně pro mladé z města. Potřebuje troubu.' },
  { id: 'bowl', nazev: 'Kuřecí bowl', emoji: '🥗', slozky: ['kure', 'ryze', 'avokado'], cena: 179, odDne: 7,
    popis: 'Zdravá miska – kuře, rýže a avokádo.' },
];

/** Nápoje z výčepu. `cas` = doba točení v s. */
export const NAPOJE = [
  { id: 'kofola', nazev: 'Kofola', emoji: '🥤', cena: 35, odDne: 1, cas: 3, barva: '#3b1d0e' },
  { id: 'pivo', nazev: 'Pivo', emoji: '🍺', cena: 45, odDne: 2, cas: 4, barva: '#e8a317' },
  { id: 'limo', nazev: 'Malinovka', emoji: '🧃', cena: 30, odDne: 3, cas: 3, barva: '#e0475b' },
  { id: 'caj', nazev: 'Čaj', emoji: '☕', cena: 29, odDne: 5, cas: 3.5, barva: '#9a5b2a' },
];

/** Hosté – jméno, trpělivost a vzhled pro 3D postavičku. */
export const TYPY_HOSTU = [
  { jmeno: 'Pan Novák', nasobek: 1, kuze: '#f1c7a1', vlasy: '#3b2a1a', uces: 'kratke', tricko: '#2f5d8a', kalhoty: '#2b2b33', bryle: true },
  { jmeno: 'Paní Dvořáková', nasobek: 1, kuze: '#f3cfb0', vlasy: '#7a3b1e', uces: 'dlouhe', tricko: '#b0305a', kalhoty: '#33303a' },
  { jmeno: 'Děda Franta', nasobek: 1.15, kuze: '#eabf9a', vlasy: '#d9d9d9', uces: 'plesaty', tricko: '#6b7b4a', kalhoty: '#4a4038', vousy: true, bryle: true },
  { jmeno: 'Babička Marie', nasobek: 1.2, kuze: '#f0c8a6', vlasy: '#cfcfcf', uces: 'satek', satek: '#c0392b', tricko: '#7d4e9e', kalhoty: '#3d3346' },
  { jmeno: 'Student Kuba', nasobek: 0.9, kuze: '#e8b98f', vlasy: '#1d1d1d', uces: 'cepice', cepice: '#e67e22', tricko: '#27ae60', kalhoty: '#34495e' },
  { jmeno: 'Hasič Pepa', nasobek: 0.85, kuze: '#e9ba92', vlasy: '#4a2f1c', uces: 'helma', helma: '#c0392b', tricko: '#2c3e50', kalhoty: '#2c3e50', vousy: true },
  { jmeno: 'Paní učitelka', nasobek: 1, kuze: '#f5d3b8', vlasy: '#a0522d', uces: 'culik', tricko: '#16a085', kalhoty: '#2d2d2d', bryle: true },
  { jmeno: 'Turista Hans', nasobek: 1.05, kuze: '#f7d7c0', vlasy: '#e3c16f', uces: 'kratke', tricko: '#f1c40f', kalhoty: '#5d6d7e', vousy: true },
  { jmeno: 'Stavbyvedoucí Lojza', nasobek: 0.85, kuze: '#dca87e', vlasy: '#2a1d12', uces: 'helma', helma: '#f1c40f', tricko: '#e67e22', kalhoty: '#34495e' },
  { jmeno: 'Slečna Týna', nasobek: 0.95, kuze: '#f6d2b5', vlasy: '#f0d58a', uces: 'dlouhe', tricko: '#e84393', kalhoty: '#2d3436' },
  { jmeno: 'Influencerka Kája', nasobek: 0.9, kuze: '#c99572', vlasy: '#121212', uces: 'culik', tricko: '#ffffff', kalhoty: '#0b6e99', bryle: true },
];

export const surovina = (id) => {
  const s = SUROVINY.find((x) => x.id === id);
  if (!s) throw new Error('Neznámá surovina ' + id);
  return s;
};
export const recept = (id) => {
  const r = RECEPTY.find((x) => x.id === id);
  if (!r) throw new Error('Neznámý recept ' + id);
  return r;
};
export const napoj = (id) => {
  const n = NAPOJE.find((x) => x.id === id);
  if (!n) throw new Error('Neznámý nápoj ' + id);
  return n;
};
export const potrebujeTroubu = (r) => r.slozky.some((id) => surovina(id).kroky.includes('pect'));

// ---------------------------------------------------------------------------
// Obchod
// ---------------------------------------------------------------------------

export const SEKCE = [
  { id: 'kuchyne', nazev: 'Vylepšení kuchyně' },
  { id: 'zony', nazev: 'Kuchyňské zóny' },
  { id: 'vycep', nazev: 'Výčep' },
  { id: 'jidelna', nazev: 'Jídelna' },
];

export const VYLEPSENI = [
  { id: 'plotynky', nazev: 'Rychlejší plotna', emoji: '🍳', sekce: 'kuchyne', ceny: [300, 750, 1600],
    popis: 'Kratší vaření a delší čas, než se jídlo připálí.', urovne: ['-15 % času', '-30 % času', 'Indukce, -45 %'] },
  { id: 'trouba_rychlost', nazev: 'Horkovzdušná trouba', emoji: '♨️', sekce: 'kuchyne', ceny: [450, 1000, 2000],
    popis: 'Rychlejší pečení a větší tolerance proti spálení.', urovne: ['-15 % času', '-30 % času', '-45 % času'] },
  { id: 'noze', nazev: 'Ostřejší nože', emoji: '🔪', sekce: 'kuchyne', ceny: [250, 600, 1300],
    popis: 'Každé klepnutí na prkénku nakrájí víc.', urovne: ['Ocelový nůž', 'Japonský nůž', 'Mistrovská sada'] },
  { id: 'ohrivac', nazev: 'Automatický ohřívač', emoji: '🤖', sekce: 'kuchyne', ceny: [900],
    popis: 'Hotové jídlo na plotně a v troubě se už nepřipálí – drží se teplé.', urovne: ['Zapnuto'] },
  { id: 'prkenko', nazev: 'Druhé prkénko', emoji: '🥢', sekce: 'zony', ceny: [500],
    popis: 'Dvě místa na krájení.', urovne: ['2 prkénka'] },
  { id: 'dalsi_plotynka', nazev: 'Další plotýnka', emoji: '🔥', sekce: 'zony', ceny: [450, 1100],
    popis: 'Víc pánví najednou.', urovne: ['3 plotýnky', '4 plotýnky'] },
  { id: 'trouba', nazev: 'Trouba', emoji: '🥧', sekce: 'zony', ceny: [600, 1400],
    popis: 'Odemkne pečení – svíčková, avokádový toast.', urovne: ['1 trouba', '2 trouby'] },
  { id: 'pult', nazev: 'Delší výdejní pult', emoji: '🍽️', sekce: 'zony', ceny: [350, 800],
    popis: 'Víc talířů na výdeji.', urovne: ['4 talíře', '5 talířů'] },
  { id: 'lampa', nazev: 'Výdejní lampa', emoji: '💡', sekce: 'zony', ceny: [300, 700, 1500],
    popis: 'Jídlo na talířích chladne pomaleji.', urovne: ['+50 % tepla', '+100 % tepla', 'Skoro nechladne'] },
  { id: 'kohout', nazev: 'Další pípa', emoji: '🚰', sekce: 'vycep', ceny: [400, 900],
    popis: 'Točíš víc nápojů najednou.', urovne: ['2 pípy', '3 pípy'] },
  { id: 'vycep', nazev: 'Rychlejší výčep', emoji: '🍺', sekce: 'vycep', ceny: [250, 600],
    popis: 'Nápoje se natočí rychleji.', urovne: ['-20 % času', '-40 % času'] },
  { id: 'dekorace', nazev: 'Dekorace jídelny', emoji: '🌼', sekce: 'jidelna', ceny: [400, 900, 1800],
    popis: 'Hosté vydrží déle a dávají větší dýško.', urovne: ['Kostkované ubrusy', 'Kytky a krajky', 'Kachlová kamna'] },
];

export const SPOTREBNI = [
  { id: 'deka', nazev: 'Hasicí deka', emoji: '🧯', cena: 120,
    popis: 'Okamžitě zachrání připálené jídlo na plotně nebo v troubě.' },
  { id: 'rezerva', nazev: 'Jiřinina rezerva', emoji: '💪', cena: 250,
    popis: 'Jednou za den zachrání kolo – při ztrátě srdíček nebo když dojde čas.' },
];

/** Herní bonusy spočítané z úrovní vylepšení. */
export function bonusy(urovne = {}) {
  const u = (id) => urovne[id] || 0;
  const lampa = u('lampa');
  return {
    nasobekVareni: 1 - 0.15 * u('plotynky'),
    toleranceVareni: 7 + 1.5 * u('plotynky'),
    nasobekPeceni: 1 - 0.15 * u('trouba_rychlost'),
    tolerancePeceni: 8 + 1.5 * u('trouba_rychlost'),
    krajeniZaKlepnuti: [0.2, 0.28, 0.36, 0.5][Math.min(3, u('noze'))],
    autoOhrivac: u('ohrivac') > 0,
    mistPrkenko: 1 + u('prkenko'),
    mistPlotny: 2 + u('dalsi_plotynka'),
    mistTrouba: u('trouba'),
    pocetTaliru: 3 + u('pult'),
    casChladnuti: [35, 52, 70, 300][Math.min(3, lampa)],
    pocetKohoutu: 1 + u('kohout'),
    nasobekVycepu: 1 - 0.2 * u('vycep'),
    nasobekTrpelivosti: 1 + 0.15 * u('dekorace'),
    nasobekDyska: 1 + 0.2 * u('dekorace'),
  };
}

// ---------------------------------------------------------------------------
// Hlášky Jiřiny
// ---------------------------------------------------------------------------

export const HLASKY = {
  zacatek: [
    'Tak jdeme na to, zlatíčko! Plotny jsou rozpálený.',
    'Zástěru na sebe a hurá do práce!',
    'Dneska to bude fofr, cítím to v kostech.',
    'Hosté už klepou na dveře, šup šup!',
  ],
  obslouzeno: ['Ať vám chutná!', 'Dobrou chuť přeju!', 'To je paráda, jen se zapráší!', 'Jak od babičky!', 'Hotovo a ještě teplý!'],
  napoj: ['Na zdraví!', 'Čerstvě natočeno!', 'Pěna jak smetana.'],
  spaleno: ['Jéžiš, to se nám připálilo!', 'Cítíš to? To je spálenina, zlato!', 'Jejda, spálený na uhel!'],
  odesel: ['No, ten odešel jak spráskanej pes…', 'Tak ten už k nám nepřijde.', 'Čekat nechtěl, škoda ho.'],
  studene: ['Brr, to už bylo studený.', 'Příště dřív, ať to nevychladne!'],
  zachraneno: 'Hasicí deku sem! …Uf, zachráněno.',
  rezerva: 'Jiřinina rezerva! Zhluboka se nadechnu… a máme to pod kontrolou.',
  vyhra: ['Šikula! Den jak z partesu.', 'Takovou kuchařku bych brala hned!'],
  prohra: ['Nevadí, zítra to dáme líp.', 'Hlavu vzhůru, i svíčková se někdy nepovede.'],
};
