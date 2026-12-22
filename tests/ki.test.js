'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { mengeVon, abgleich, suchtexte, kiSauber, kiFehler } = require('../ki.js');

const DE = ['en:germany'];
const p = (code, marke, name, quantity, n, extra) => ({ code, brands: ['xx:' + marke], product_name_de: name, quantity, product_quantity: n, product_quantity_unit: 'g', countries: DE, ...extra });
const g = (marke, name, menge = null, sicherheit = 'hoch') => ({ marke, name, menge, sicherheit });
// Echte Einträge aus Open Food Facts
const BAER = [p('4001686335772', 'haribo', 'Haribo', '1pcs'), p('4001686011225', 'haribo', 'Goldbären', '340g', 340), p('9002975301558', 'haribo', 'Goldbären', '100g', 100),
  p('9002975301268', 'haribo', 'Goldbären', '200 g', 200), p('4001686361511', 'haribo', 'Saure Goldbären', '200g', 200), p('4001686307915', 'haribo', 'Haribo Goldbären Apfel', '')];
const sicher = (a, b) => abgleich(a, b).sicher?.code ?? null;

test('Mengen: Einheiten und Mehrfachpackungen', () => {
  assert.deepEqual(mengeVon('0,33 l'), { n: 330, unit: 'ml' });
  assert.deepEqual(mengeVon('4 x 125 g'), { n: 500, unit: 'g' });
  assert.deepEqual(mengeVon('25 cl'), { n: 250, unit: 'ml' });
  assert.equal(mengeVon('2pcs'), null); assert.equal(mengeVon(null), null);
});

test('Sicher nur bei genau passender Sorte und Größe', () => {
  assert.equal(sicher(g('Haribo', 'Goldbären', '200 g'), BAER), '9002975301268');
  assert.equal(sicher(g('HARIBO', 'Saure Goldbären', '200 g'), BAER), '4001686361511');
  assert.equal(sicher(g('Haribo', 'Goldbären', '500 g'), BAER), null, 'Größe gibt es nicht');
  assert.equal(sicher(g('Haribo', 'Goldbären Kirsche', '200 g'), BAER), null, 'andere Sorte');
});

test('Größe nicht lesbar: bei mehreren Größen nachfragen, sonst übernehmen', () => {
  const r = abgleich(g('Haribo', 'Goldbären'), BAER);
  assert.equal(r.sicher, null); assert.ok(r.auswahl.length >= 3);
  assert.equal(sicher(g('Haribo', 'Saure Goldbären'), BAER), '4001686361511');
});

test('Unsicher gelesen oder ohne Marke: nie automatisch', () => {
  assert.equal(sicher(g('Haribo', 'Goldbären', '200 g', 'mittel'), BAER), null);
  assert.equal(sicher(g(null, 'Goldbären', '200 g'), BAER), null);
  assert.equal(sicher(g('Haribo', '', null), BAER), null, 'nur die Marke reicht nicht');
});

test('Zero, Light, Bio & Co. werden nie verwechselt', () => {
  const zucker = p('5449000000996', 'coca-cola', 'Coca-Cola', '330 ml', 330, { product_quantity_unit: 'ml' }), zero = p('5449000131805', 'Coca Cola', 'Coca-Cola Zero Sugar', '330 ml', 330, { product_quantity_unit: 'ml' });
  assert.equal(sicher(g('Coca-Cola', 'Zero Sugar', '0,33 l'), [zucker, zero]), zero.code);
  assert.equal(sicher(g('Coca-Cola', 'Zero Sugar', '0,33 l'), [zucker]), null);
  assert.equal(sicher(g('Coca-Cola', 'Coca-Cola', '0,33 l'), [zero]), null);
  assert.equal(sicher(g('Coca-Cola', 'Original', '0,33 l'), [zero, zucker]), zucker.code);
  assert.equal(sicher(g('Clever', 'Vollmilch', '1 kg'), [p('9003740088094', 'Clever', 'Bio Vollmilch', '1 kg', 1000)]), null);
});

test('Nur Produkte aus Österreich, Deutschland, Schweiz', () => {
  const rama = p('6009710390184', 'rama', 'Rama Original', '500g', 500, { countries: ['en:south-africa'] });
  assert.deepEqual(abgleich(g('Rama', 'Original', '500 g'), [rama]), { sicher: null, auswahl: [] });
});

test('Schreibweisen: Umlaute, Bindestriche, zusammengeschrieben', () => {
  assert.equal(sicher(g('Barilla', 'Spaghetti n.5', '500 g'), [p('8076800195057', 'barilla', 'Barilla Spaghetti N°5 500g', '500 g', 500)]), '8076800195057');
  assert.equal(sicher(g('Alnatura', 'Haferdrink Natur', '1 kg'), [p('4104420232129', 'Alnatura', 'Hafer Drink Natur', '1 kg', 1000)]), '4104420232129');
});

test('Suchtexte: Marke als Wort und als Filter, keine Anführungszeichen von der Packung', () => {
  const s = suchtexte(g('Ja! "Natürlich"', 'Joghurt Natur 500 g'));
  assert.equal(s.length, 3);
  assert.ok(s[0].startsWith('ja natürlich joghurt natur (countries:'));
  assert.ok(s[1].includes('brands:"xx:ja-naturlich"') && s.every(x => (x.match(/"/g).length % 2) === 0));
  assert.ok(suchtexte(g(null, 'Butter')).every(x => !x.includes('brands')));
});

test('KI-Antwort: Rahmen bleiben im Bild, höchstens 4 Packungen, Unsinn fliegt raus', () => {
  const box = { x1: 0, y1: 0, x2: 100, y2: 200 }, ok = { marke: 'A', name: 'B', menge: null, sicherheit: 'hoch' };
  assert.equal(kiSauber({ produkte: Array(9).fill({ ...ok, ...box }) }, 100, 200).length, 4);
  const [q] = kiSauber({ produkte: [{ ...ok, x1: -50, y1: 0, x2: 999, y2: 200 }] }, 100, 200);
  assert.deepEqual([q.x, q.y], [0.5, 0.5]);
  assert.deepEqual(kiSauber({ produkte: [{ ...ok, ...box, x1: null }, { ...ok, ...box, name: '', marke: null }] }, 100, 200), []);
  assert.deepEqual(kiSauber(null, 1, 1), []);
});

test('Fehlermeldungen sind verständlich', () => {
  assert.match(kiFehler({ status: 401 }), /ungültig/); assert.match(kiFehler({ status: 400, message: 'Your credit balance is too low' }), /Guthaben/);
  assert.match(kiFehler({ status: 529 }), /überlastet/); assert.match(kiFehler(new TypeError('Failed to fetch')), /Keine Verbindung/);
});
