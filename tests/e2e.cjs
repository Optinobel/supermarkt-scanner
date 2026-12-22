// End-to-End-Rauchtest: App starten, Fake-Kamera zeigt ein Regalbild mit 3 Barcodes,
// Open Food Facts wird aus tests/fixtures/ beantwortet (kein Netz nötig).
// Start: npm run test:e2e   (braucht Playwright + Chromium)
'use strict';
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile, copyFile, mkdtemp } = require('node:fs/promises');
const { existsSync } = require('node:fs');
const { join, extname } = require('node:path');
const { tmpdir } = require('node:os');

(async () => {
const root = join(__dirname, '..');
const fixtures = join(root, 'tests/fixtures');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  const path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(await readFile(path));
}).listen(0);
await new Promise(r => server.listening ? r() : server.once('listening', r));
const base = `http://localhost:${server.address().port}/`;

// Chromium nimmt eine einzelne JPEG-Datei mit Endung .mjpeg als Kamerabild
const tmp = await mkdtemp(join(tmpdir(), 'scan-'));
const cam = join(tmp, 'regal.mjpeg');
await copyFile(join(fixtures, 'regal.jpg'), cam);

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg); };

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${cam}`] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'], isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://world.openfoodfacts.org/**', async route => {
    const code = route.request().url().match(/product\/(\d+)/)?.[1];
    const file = join(fixtures, `${code}.json`);
    if (existsSync(file)) await route.fulfill({ contentType: 'application/json', body: await readFile(file) });
    else await route.fulfill({ status: 404, contentType: 'application/json', body: '{"status":0}' });
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com|images\.openfoodfacts\.org/, r => r.abort());

  // Die Fake-Kamera hat kein Licht: nachbilden, samt Geräten, die sich falsch verhalten.
  // ok = normal · verweigert = Fehler beim Ausschalten · luegt = meldet „aus“, brennt weiter · stumm = antwortet nie
  await page.addInitScript(() => {
    window.torch = { lit: false, mode: 'ok' };
    const P = MediaStreamTrack.prototype, apply = P.applyConstraints, stop = P.stop, set = P.getSettings;
    let says = false;
    P.getCapabilities = () => ({ torch: true });
    P.getSettings = function () { return { ...set.call(this), torch: says }; };
    P.stop = function () { window.torch.lit = says = false; return stop.call(this); };
    P.applyConstraints = async function (c) {
      const t = c?.advanced?.find(x => 'torch' in x), m = window.torch.mode;
      if (!t) return apply.call(this, c);
      await new Promise(r => setTimeout(r, 50));   // echte Kameras antworten verzögert
      if (t.torch || m === 'ok') window.torch.lit = t.torch;
      if (m === 'stumm') return new Promise(() => {});
      if (m === 'verweigert' && !t.torch) throw new Error('verweigert');
      says = t.torch;
    };
  });
  await page.goto(base);
  check(await page.isVisible('#go'), 'Startseite zeigt „Kamera starten“');

  // Selbsttest-Seite
  await page.click('#diag');
  await page.waitForFunction(() => document.querySelectorAll('#diaglist li[data-ok]').length === 6, null, { timeout: 15000 });
  const diag = await page.$$eval('#diaglist li', l => l.map(x => [x.dataset.ok, x.querySelector('b').textContent]));
  const needed = diag.filter(([, t]) => !/https|Kamera-Zugriff/.test(t)); // localhost/Testbrowser: dafür gelten andere Regeln
  check(needed.every(([ok]) => ok === '1'), 'Selbsttest: ' + diag.map(([ok, t]) => (ok === '1' ? '✓ ' : '✗ ') + t).join(', '));
  await page.click('#diagdlg [data-close]');

  // Manuelle Eingabe
  await page.fill('#ean', '5449000000996');
  await page.click('#manual button');
  await page.waitForSelector('#sheetbody .hero');
  check((await page.textContent('#sheetbody .hero b')) === '12 Würfelzucker', 'Manuelle Eingabe: Cola → „12 Würfelzucker“');
  check((await page.textContent('#sheetbody .kc b')) === '145', 'Steckbrief: 145 kcal pro Packung (44 kcal × 3,3)');
  check((await page.textContent('#sheetbody .ns i.on')) === 'E', 'Steckbrief: Nutri-Score-Skala mit E hervorgehoben');
  check(await page.$$eval('#sheetbody .nova i.on', l => l.length) === 4, 'Steckbrief: Verarbeitungs-Leiste NOVA 4');
  await page.click('#sheet [data-close]');

  // Kamera-Scan
  await page.click('#go');
  await page.waitForFunction(() => document.querySelectorAll('.ov:not(.loading)').length >= 3, null, { timeout: 20000 }).catch(() => {});
  const cards = await page.$$eval('.ov', els => els.map(e => e.querySelector('.hl')?.textContent));
  check(cards.length === 3, `Kamera erkennt 3 Barcodes gleichzeitig (gefunden: ${cards.length})`);
  for (const t of ['75 Würfelzucker', '17 Würfelzucker', '12 Würfelzucker']) check(cards.includes(t), `Einblendung „${t}“`);
  check(await page.$$eval('.ov .mini b', l => l.some(x => x.textContent === '2.156 kcal')), 'Karte zeigt kcal pro Packung (Creme: 2.156 kcal)');

  // Freeze: Video steht, Karten bleiben auch nach 5 s (sonst nach 4 s weg)
  await page.click('#freeze');
  check(await page.$eval('#cam', v => v.paused), 'Freeze hält das Kamerabild an');
  await page.waitForTimeout(5000);
  check(await page.$$eval('.ov', l => l.length) === 3, 'Freeze: alle 3 Karten bleiben stehen');
  await page.click('#freeze');
  check(!(await page.$eval('#cam', v => v.paused)) && (await page.textContent('#freeze')) === 'Freeze', 'Weiter: Kamera läuft wieder');

  // Licht an/aus
  const lit = () => page.evaluate(() => window.torch.lit);
  const until = fn => page.waitForFunction(fn, null, { timeout: 5000 }).then(() => true, () => false);
  for (const mode of ['ok', 'verweigert', 'luegt', 'stumm']) {
    await page.evaluate(m => { window.torch.mode = m; }, mode);
    await page.click('#torch');
    const on = await until(() => window.torch.lit && document.getElementById('torch').textContent === 'Licht aus');
    await page.waitForTimeout(900);   // auch ein stummes Gerät darf den Knopf nicht blockieren
    await page.click('#torch');
    const off = await until(() => !window.torch.lit && document.getElementById('torch').textContent === 'Licht' && document.getElementById('cam').srcObject?.active && document.getElementById('cam').videoWidth > 0);
    check(on && off, `Licht an und wieder aus, Kamera läuft weiter (Gerät: ${mode})`);
    await page.waitForTimeout(100);
  }
  await page.waitForFunction(() => document.querySelectorAll('.ov:not(.loading):not(.stale)').length >= 3, null, { timeout: 15000 });

  // Tabs: alle Karten schalten gemeinsam um
  const hl = () => page.$$eval('.ov .hl', l => l.map(x => x.textContent).sort());
  await page.click('#scantabs [data-mode="ampel"]');
  check(JSON.stringify(await hl()) === JSON.stringify(['1× Gelb', '3× Rot', '3× Rot']), 'Tab Ampel: Cola 1× Gelb, Creme und Marzipan 3× Rot');
  check(await page.$$eval('.ov .lt', l => l.length) === 12, 'Tab Ampel: 4 Ampelfelder pro Karte');
  await page.click('#scantabs [data-mode="zucker"]');
  check(await page.$$eval('.ov .cubes', l => l.length) === 3, 'Tab Zuckerwürfel: Würfel-Grafik auf jeder Karte');
  await page.click('#scantabs [data-mode="zusatz"]');
  check(JSON.stringify(await hl()) === JSON.stringify(['1 Zusatzstoff', '1 Zusatzstoff', '2 Zusatzstoffe']), 'Tab Zusatzstoffe: Anzahl je Produkt');
  await page.click('.ov >> nth=0');
  await page.waitForSelector('#dtabs [data-mode="zusatz"][aria-selected="true"]');
  check(true, 'Detailansicht öffnet im gewählten Tab');
  await page.click('#dtabs [data-mode="ampel"]');
  check(await page.$$eval('#sheetbody table.amp tr', l => l.length) === 4, 'Detail-Tab Ampel: Tabelle mit 4 Werten');
  check(await page.$eval('#scantabs [data-mode="ampel"]', b => b.getAttribute('aria-selected')) === 'true', 'Tab-Wechsel im Detail gilt auch für den Scanner');
  await page.click('#sheetbody .hero .ask');
  check((await page.textContent('#gloss h2')).startsWith('Ampel'), 'Lexikon: „Was heißt das?“ öffnet den passenden Begriff');
  await page.click('#gloss .ghost');
  check(await page.$$eval('#gloss .terms button', l => l.length) >= 18, 'Lexikon: Liste aller Begriffe');
  await page.click('#gloss [data-close]');
  await page.click('#sheet [data-close]');
  await page.click('#scantabs [data-mode="fazit"]');

  const badge = await page.$$eval('.ov .rank', els => els.map(e => e.parentElement.querySelector('.hl').textContent));
  check(badge.length === 1 && badge[0] === '75 Würfelzucker', 'Abzeichen hängt am auffälligsten Produkt');

  await page.click('#shelfbtn');
  const list = await page.$$eval('#shelflist b', l => l.map(x => x.textContent));
  check(list[0] === '75 Würfelzucker', 'Regal-Liste: auffälligstes Produkt oben');

  await page.click('#shelf [data-close]');
  await page.click('#torch'); await until(() => window.torch.lit); await page.click('#close');
  check(!(await lit()) && await page.$eval('#cam', v => v.srcObject === null) && await page.isVisible('#go'), 'Ende: Kamera und Licht sind aus');

  // ---------- KI-Erkennung (KI und Produktsuche simuliert, die KI-Bibliothek ist echt) ----------
  const KEY = 'sk-ant-test-1234567890', cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const p3 = await ctx.newPage(); const fotos = [], fremd = [];
  let antwort = 'ok';
  p3.on('pageerror', e => errors.push('KI: ' + e.message));
  p3.on('request', r => { if (!r.url().startsWith('https://api.anthropic.com') && (r.url() + JSON.stringify(r.headers()) + (r.postData() || '')).includes(KEY)) fremd.push(r.url()); });
  await p3.route(/fonts\.(googleapis|gstatic)\.com|images\.openfoodfacts\.org/, r => r.abort());
  const off = { code: '4104420232129', product_name_de: 'Hafer Drink Natur', brands: 'Alnatura', quantity: '1 l', product_quantity: 1000, product_quantity_unit: 'ml', nutriscore_grade: 'c', nutriments: { sugars_100g: 6, 'energy-kcal_100g': 45 } };
  const baer = (code, quantity, n) => ({ code, product_name_de: 'Goldbären', brands: ['xx:haribo'], quantity, product_quantity: n, product_quantity_unit: 'g', countries: ['en:germany'] });
  await p3.route('https://world.openfoodfacts.org/**', r => {
    const c = r.request().url().match(/product\/(\d+)/)?.[1];
    const p = c === off.code ? off : c?.startsWith('900297530') ? { ...baer(c, c.endsWith('268') ? '200 g' : '100 g', c.endsWith('268') ? 200 : 100), brands: 'Haribo', nutriments: { sugars_100g: 46 } } : null;
    return r.fulfill({ status: p ? 200 : 404, headers: cors, contentType: 'application/json', body: JSON.stringify(p ? { status: 1, product: p } : { status: 0 }) });
  });
  await p3.route('https://search.openfoodfacts.org/**', r => {
    const q = new URL(r.request().url()).searchParams.get('q');
    const hits = q.includes('hafer') ? [{ ...off, brands: ['xx:Alnatura'], countries: ['en:germany'] }] : q.includes('goldbären') ? [baer('9002975301558', '100 g', 100), baer('9002975301268', '200 g', 200)] : [];
    return r.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify({ hits }) });
  });
  await p3.route('https://api.anthropic.com/**', async r => {
    const json = (status, b) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (r.request().headers().authorization !== 'Bearer ' + KEY) return json(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } });
    if (r.request().url().includes('/v1/models')) return json(200, { id: 'x', type: 'model' });
    const body = r.request().postDataJSON(); fotos.push(body);
    if (antwort === 'langsam') await new Promise(f => setTimeout(f, 1500));
    const [, b, h] = body.messages[0].content[1].text.match(/(\d+) × (\d+) Pixel/).map(Number);
    const box = (x, y) => ({ x1: Math.round(b * x) - 20, y1: Math.round(h * y) - 20, x2: Math.round(b * x) + 20, y2: Math.round(h * y) + 20 });
    const produkte = [
      { marke: 'Alnatura', name: 'Hafer Drink Natur', menge: '1 l', sicherheit: 'hoch', ...box(0.25, 0.3) },
      { marke: 'Haribo', name: 'Goldbären', menge: null, sicherheit: 'hoch', ...box(0.75, 0.3) },
      { marke: null, name: '<img src=x onerror=alert(1)>', menge: null, sicherheit: 'niedrig', ...box(0.5, 0.6) }];
    return json(200, { id: 'm', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ produkte }) }], usage: { input_tokens: 2500, output_tokens: 500 } }).catch(() => {});
  });
  await p3.goto(base);
  await p3.click('#go'); await p3.waitForFunction(() => document.getElementById('cam').videoWidth > 0);
  await p3.click('#kibtn');
  check(await p3.isVisible('#kidlg') && fotos.length === 0, 'KI ohne Schlüssel: Einrichtung öffnet sich, kein Foto geht raus');
  await p3.fill('#kikey', 'sk-ant-falsch-1234567890'); await p3.click('#kiform [type=submit]');
  await p3.waitForFunction(() => /ungültig/.test(document.getElementById('kistate').textContent), null, { timeout: 9000 });
  check(await p3.evaluate(() => localStorage.getItem('kikey')) === null, 'KI: ungültiger Schlüssel wird abgelehnt und nicht gespeichert');
  await p3.fill('#kikey', KEY); await p3.click('#kiform [type=submit]');
  await p3.waitForFunction(() => /Gespeichert/.test(document.getElementById('kistate').textContent), null, { timeout: 9000 });
  await p3.click('#kidlg [data-close]');

  antwort = 'langsam';
  await p3.click('#kibtn'); await p3.waitForFunction(() => /Abbrechen/.test(document.getElementById('kibtn').textContent));
  await p3.waitForTimeout(300); await p3.click('#kibtn'); await p3.waitForTimeout(1800);
  check(await p3.$$eval('.kitag', l => l.length) === 0 && !(await p3.$eval('#cam', v => v.paused)), 'KI: Abbrechen lässt die Kamera weiterlaufen, späte Antwort wird ignoriert');
  antwort = 'ok';
  await p3.click('#kibtn');
  await p3.waitForFunction(() => /erkannt/.test(document.getElementById('kimsg').textContent), null, { timeout: 15000 }).catch(() => {});
  const kiKarten = () => p3.$$eval('.ov', l => l.filter(e => e.querySelector('.kitag') && e.style.opacity !== '0').map(e => e.querySelector('.hl').textContent).sort());
  check(JSON.stringify(await kiKarten()) === JSON.stringify(['45 Min. Joggen', 'Nicht gefunden', 'Welches ist es?']), 'KI: eindeutig → Aussage, zwei Größen → Nachfrage, unbekannt → keine Aussage (' + (await kiKarten()).join(', ') + ')');
  check(await p3.textContent('#kimsg') === '1 erkannt · 1 bitte auswählen · 1 nicht gefunden · ≈\u00a02\u00a0US-Cent', 'KI: Zusammenfassung mit Kosten: ' + await p3.textContent('#kimsg'));
  check(await p3.$$eval('.ov img', l => l.length) === 0, 'KI: Text von der Packung wird nie als HTML ausgeführt');
  const foto = fotos.at(-1), img = foto.messages[0].content[0].source.data;
  const groesse = await p3.evaluate(async d => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); return [i.width, i.height]; }, img);
  check(Math.abs(groesse[0] / groesse[1] - 390 / 844) < 0.01 && foto.messages[0].content[1].text.includes(groesse.join(' × ')), `KI: verschickt wird genau der sichtbare Ausschnitt (${groesse.join('×')})`);
  if (process.env.SCREENSHOT_KI) { await p3.waitForTimeout(600); await p3.screenshot({ path: process.env.SCREENSHOT_KI + '-1.png' }); }
  const pos = await p3.$$eval('.ov', l => l.filter(e => /Hafer/.test(e.textContent)).map(e => e.getBoundingClientRect().left + parseFloat(e.style.getPropertyValue('--px'))));
  check(Math.abs(pos[0] - 390 * 0.25) < 25, 'KI: Karte zeigt auf die erkannte Packung');
  await p3.click('.ov:has-text("Welches ist es?")'); await p3.waitForSelector('[data-kipick]');
  if (process.env.SCREENSHOT_KI) await p3.screenshot({ path: process.env.SCREENSHOT_KI + '-2.png' });
  await p3.click('[data-kipick]:has-text("200 g")'); await p3.waitForSelector('#sheetbody .kihint');
  check((await p3.textContent('#sheetbody .kihint b')) === 'Von dir ausgewählt' && (await p3.textContent('#sheetbody small')).includes('9002975301268'), 'KI: Auswahl übernimmt genau die gewählte Größe');
  await p3.click('[data-kifix]'); await p3.click('[data-kipick]:has-text("100 g")'); await p3.waitForFunction(() => /9002975301558/.test(document.getElementById('sheetbody').textContent));
  const regal = await p3.evaluate(() => JSON.parse(localStorage.getItem('shelf')).map(s => s.code));
  check(regal.includes('9002975301558') && !regal.includes('9002975301268'), 'KI: Korrektur entfernt den falschen Treffer aus dem Regal');
  await p3.click('#sheet [data-close]'); await p3.click('#freeze');
  check(await p3.$$eval('.kitag', l => l.length) === 0 && await p3.isVisible('#kibtn'), 'KI: nach „Weiter“ sind die KI-Karten weg, neues Foto möglich');
  await p3.click('#close'); await p3.click('#kisetup');
  if (process.env.SCREENSHOT_KI) await p3.screenshot({ path: process.env.SCREENSHOT_KI + '-3.png' });
  await p3.click('#kidel');
  check(await p3.evaluate(() => localStorage.getItem('kikey')) === null, 'KI: Schlüssel lässt sich löschen');
  check(fremd.length === 0, 'KI: Schlüssel geht nur an api.anthropic.com');

  // Alte Version erkennt eine neuere auf dem Server und lädt genau einmal neu
  const p2 = await ctx.newPage(); let loads = 0;
  p2.on('load', () => loads++);
  await p2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p2.route('**/sw.js*', r => r.fulfill({ contentType: 'text/javascript', body: "const V = 'scanner-v99';" }));
  await p2.goto(base); await p2.waitForURL('**/?v=99', { timeout: 5000 }).catch(() => {}); await p2.waitForTimeout(1000);
  check(p2.url().endsWith('?v=99') && loads === 2, 'Update: alte Version lädt sich einmal neu');

  check(errors.length === 0, 'Keine JavaScript-Fehler' + (errors.length ? ': ' + errors.join(' | ') : ''));
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT });
} finally {
  await browser.close();
  server.close();
}
console.log(fails.length ? `\n${fails.length} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
