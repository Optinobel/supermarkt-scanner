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
