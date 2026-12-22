// Selbsttests der Fakten-Engine. Start: node --test tests/
// Fixtures in tests/fixtures/ sind echte Open-Food-Facts-Antworten (Stand 2026-12-21).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyse, REF } = require('../facts.js');

const fx = code => require(`./fixtures/${code}.json`).product;
const titles = a => a.facts.map(f => f.title);

// ---------- Wahrheitsregel: ohne Daten keine Aussage ----------

test('Leeres Produkt: keine einzige Aussage, Karte „Kaum Daten“', () => {
  const a = analyse({ product_name: 'Leer' });
  assert.equal(a.facts.length, 0);
  assert.equal(a.headline, 'Kaum Daten');
  assert.equal(a.tone, 'grey');
});

test('Fehlende Packungsgröße: Aussagen beziehen sich auf 100 g, kein Jogging-Wert', () => {
  const a = analyse({ nutriments: { sugars_100g: 30, 'energy-kcal_100g': 500 } });
  assert.match(a.facts[0].text, /100 g/);
  assert.ok(!titles(a).some(t => /Joggen/.test(t)), 'Jogging braucht die Packungsgröße');
});

test('Unplausible Packungsgröße (> 5 kg oder Einheit „Stück“) wird ignoriert', () => {
  for (const p of [{ product_quantity: 99999, product_quantity_unit: 'g' }, { product_quantity: 6, product_quantity_unit: 'stück' }]) {
    const a = analyse({ ...p, nutriments: { sugars_100g: 50 } });
    assert.match(a.facts[0].text, /100 g/);
  }
});

test('Würfelzucker-Rechnung stimmt (Zucker × Menge ÷ 3 g)', () => {
  const a = analyse({ product_quantity: 330, product_quantity_unit: 'ml', nutriments: { sugars_100g: 10.6 } });
  const expected = Math.round(10.6 * 3.3 / REF.cube); // 12
  assert.equal(a.headline, `${expected} Würfelzucker`);
});

test('Wenig Zucker: keine Würfelzucker-Aussage, dafür „Kaum Zucker“', () => {
  const a = analyse({ nutriments: { sugars_100g: 1, 'energy-kcal_100g': 40 } });
  assert.ok(!titles(a).some(t => /Würfelzucker/.test(t)));
  assert.ok(titles(a).includes('Kaum Zucker'));
});

test('Gutes Produkt wird grün, nicht künstlich schlechtgeredet', () => {
  const a = analyse({ nutriscore_grade: 'a', nova_group: 1, additives_tags: [], nutriments: { sugars_100g: 0.5, salt_100g: 0.01, 'energy-kcal_100g': 30 } });
  assert.equal(a.tone, 'green');
  assert.equal(a.facts.filter(f => f.tone === 'bad').length, 0);
});

test('Zusatzstoff-Hinweise nur für bekannte E-Nummern, Rest nur aufgezählt', () => {
  const a = analyse({ additives_tags: ['en:e951', 'en:e330', 'en:e300'] });
  const f = a.facts.find(x => /Zusatzstoff/.test(x.title));
  assert.match(f.text, /E951: Aspartam/);
  assert.match(f.text, /Alle: E951, E330, E300/);
  assert.doesNotMatch(f.text, /E330:/);
});

test('Keine HTML-Auswertung: Produktname bleibt reiner Text (Escaping passiert in der Anzeige)', () => {
  const a = analyse({ product_name: '<img src=x onerror=alert(1)>' });
  assert.equal(a.name, '<img src=x onerror=alert(1)>');
});

// ---------- Echte Produkte (Regressionstests) ----------

test('Nuss-Nougat-Creme 400 g: 75 Würfelzucker, Palmöl, Nutri-Score E', () => {
  const a = analyse(fx('3017620422003'));
  assert.equal(a.headline, '75 Würfelzucker');
  assert.equal(a.tone, 'red');
  for (const t of ['Enthält Palmöl', 'Nutri-Score E', 'Hochverarbeitet']) assert.ok(titles(a).includes(t), t);
});

test('Cola 330 ml: 12 Würfelzucker, Farbstoff E150d erklärt', () => {
  const a = analyse(fx('5449000000996'));
  assert.equal(a.headline, '12 Würfelzucker');
  assert.ok(a.facts.some(f => /E150D: Ammoniumsulfit/.test(f.text)));
});

test('Rangliste: Summe aller Befunde entscheidet (Creme > Marzipan > Cola)', () => {
  const [creme, cola, marzipan] = ['3017620422003', '5449000000996', '4000417025005'].map(c => analyse(fx(c)));
  assert.ok(creme.rank > marzipan.rank && marzipan.rank > cola.rank, `${creme.rank} > ${marzipan.rank} > ${cola.rank}`);
});

test('Jede Karte nennt ihre Datenbasis', () => {
  for (const c of ['3017620422003', '5449000000996', '4000417025005']) {
    assert.ok(analyse(fx(c)).basis.length >= 3, c);
  }
});

// ---------- Kennzahlen (kcal, Nutri-Score, NOVA) ----------

test('Kennzahlen: kcal pro Packung = kcal/100 g × Menge, Nutri-Score und NOVA übernommen', () => {
  const k = analyse(fx('3017620422003')).kpi;
  assert.equal(k.kcal100, 539);
  assert.equal(k.kcalPack, Math.round(539 * 4));
  assert.equal(k.pack, '400 g');
  assert.equal(k.nutri, 'E');
  assert.equal(k.nova, 4);
});

test('Kennzahlen: Getränk rechnet pro 100 ml', () => {
  assert.equal(analyse(fx('5449000000996')).kpi.per, '100 ml');
});

test('Kennzahlen: fehlende Werte bleiben null statt geraten', () => {
  const k = analyse({ nutriscore_grade: 'unknown', nova_group: 7 }).kpi;
  assert.deepEqual([k.kcal100, k.kcalPack, k.nutri, k.nova], [null, null, null, null]);
});

test('Kennzahlen: ohne Packungsgröße keine kcal pro Packung', () => {
  const k = analyse({ nutriments: { 'energy-kcal_100g': 250 } }).kpi;
  assert.equal(k.kcal100, 250);
  assert.equal(k.kcalPack, null);
});

// ---------- Ansichten (Tabs) ----------

test('Ampel: Grenzen nach FSA-Schema für Lebensmittel (≤ niedrig, > hoch)', () => {
  const lv = n => Object.fromEntries(analyse({ product_quantity: 100, product_quantity_unit: 'g', nutriments: n }).views.ampel.lights.map(l => [l.key, l.level]));
  assert.deepEqual(lv({ fat_100g: 3, 'saturated-fat_100g': 1.5, sugars_100g: 5, salt_100g: 0.3 }), { fat: 'low', 'saturated-fat': 'low', sugars: 'low', salt: 'low' });
  assert.deepEqual(lv({ fat_100g: 17.5, 'saturated-fat_100g': 5, sugars_100g: 22.5, salt_100g: 1.5 }), { fat: 'mid', 'saturated-fat': 'mid', sugars: 'mid', salt: 'mid' });
  assert.deepEqual(lv({ fat_100g: 17.6, 'saturated-fat_100g': 5.1, sugars_100g: 22.6, salt_100g: 1.51 }), { fat: 'high', 'saturated-fat': 'high', sugars: 'high', salt: 'high' });
});

test('Ampel: Getränke haben strengere Zuckergrenze (Cola 10,9 g/100 ml = gelb, nicht grün)', () => {
  const v = analyse(fx('5449000000996')).views.ampel;
  assert.equal(v.lights.find(l => l.key === 'sugars').level, 'mid');
  assert.equal(v.headline, '1× Gelb');
  assert.match(v.sub, /100 ml/);
});

test('Ampel: Creme hat 3× Rot (Fett, ges. Fett, Zucker), Salz grün', () => {
  const v = analyse(fx('3017620422003')).views.ampel;
  assert.equal(v.headline, '3× Rot');
  assert.equal(v.lights.find(l => l.key === 'salt').level, 'low');
});

test('Ampel: fehlende Werte werden genannt, nicht als grün gezählt', () => {
  const v = analyse({ nutriments: { sugars_100g: 1 } }).views.ampel;
  assert.equal(v.headline, 'Alles grün');
  assert.match(v.sub, /3 Werte fehlen/);
  assert.equal(v.lights.filter(l => l.level === null).length, 3);
  assert.equal(analyse({}).views.ampel.headline, 'Keine Ampel');
});

test('Zuckerwürfel-Ansicht zeigt auch kleine Mengen, ohne Daten „Keine Angabe“', () => {
  assert.equal(analyse({ nutriments: { sugars_100g: 0 } }).views.zucker.headline, 'Kein Zucker');
  assert.equal(analyse({ nutriments: { sugars_100g: 2 } }).views.zucker.headline, 'Unter 1 Würfelzucker');
  assert.equal(analyse({ nutriments: {} }).views.zucker.headline, 'Keine Angabe');
  assert.equal(analyse(fx('3017620422003')).views.zucker.cubes, 75);
});

test('Zusatzstoffe-Ansicht: Namen, Warnstoffe rot, unbekannte Liste ≠ „keine“', () => {
  const v = analyse({ additives_tags: ['en:e951', 'en:e330', 'en:e322i', 'en:e999'] }).views.zusatz;
  assert.equal(v.tone, 'red');
  assert.deepEqual(v.items.map(i => i.name), ['Aspartam', 'Citronensäure', 'Lecithine', null]);
  assert.equal(analyse({ additives_tags: [] }).views.zusatz.headline, 'Keine Zusatzstoffe');
  assert.equal(analyse({}).views.zusatz.headline, 'Keine Angabe');
  assert.equal(analyse(fx('5449000000996')).views.zusatz.tone, 'orange', 'E150d ist erklärt, aber kein Warnstoff');
});

// ---------- Lexikon ----------

const { GLOSSAR, termById, termForTitle, termForAdditive } = require('../glossar.js');

test('Lexikon: jeder Eintrag erklärt, ordnet ein und nennt eine https-Quelle', () => {
  assert.equal(new Set(GLOSSAR.map(x => x.id)).size, GLOSSAR.length, 'doppelte id');
  for (const x of GLOSSAR) {
    for (const k of ['g', 't', 'was', 'warum', 'ruhig']) assert.ok(x[k]?.length > 3, `${x.id}.${k}`);
    assert.ok(x.q.length && x.q.every(([l, u]) => l && u.startsWith('https://')), x.id);
  }
});

test('Lexikon: jeder mögliche Befund hat eine Erklärung', () => {
  const bad = { product_quantity: 500, product_quantity_unit: 'g', nova_group: 4, nutriscore_grade: 'e', additives_tags: ['en:e102', 'en:e250', 'en:e330'],
    ingredients_analysis_tags: ['en:palm-oil'], nutriments: { sugars_100g: 40, salt_100g: 3, 'saturated-fat_100g': 12, 'energy-kcal_100g': 500 } };
  const good = { nova_group: 1, nutriscore_grade: 'a', additives_tags: [], nutriments: { sugars_100g: 1, 'energy-kcal_100g': 40 } };
  const all = [bad, { ...bad, nutriscore_grade: 'd' }, good].flatMap(p => titles(analyse(p)));
  assert.ok(all.length >= 18, String(all.length));
  for (const t of all) assert.ok(termById(termForTitle(t)), `keine Erklärung für „${t}“`);
});

test('Lexikon: E-Nummern führen zum passenden Eintrag', () => {
  const want = { E102: 'azo', E104: 'azo', E150D: 'karamell', E171: 'titandioxid', E250: 'nitrit', E220: 'sulfit', E450I: 'phosphat', E621: 'glutamat', E951: 'aspartam', E955: 'suessstoff', E967: 'zuckeralkohol', E322: 'enummer', E1422: 'enummer' };
  for (const [e, id] of Object.entries(want)) { assert.equal(termForAdditive(e), id, e); assert.ok(termById(id), id); }
});

test('Alle sechs Farbstoffe mit Pflicht-Warnhinweis werden rot', () => {
  for (const e of ['e102', 'e104', 'e110', 'e122', 'e124', 'e129']) assert.equal(analyse({ additives_tags: ['en:' + e] }).views.zusatz.tone, 'red', e);
});

test('Versionsnummer in app.js, sw.js und index.html passt zusammen', () => {
  const read = f => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  assert.equal(/VERSION = '(\d+)'/.exec(read('app.js'))[1], /scanner-v(\d+)/.exec(read('sw.js'))[1]);
  const v = /VERSION = '(\d+)'/.exec(read('app.js'))[1];
  assert.deepEqual([...read('index.html').matchAll(/(?:style\.css|facts\.js|glossar\.js|ki\.js|app\.js)\?v=(\d+)/g)].map(m => m[1]), [v, v, v, v, v]);
});
