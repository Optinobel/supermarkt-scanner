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
