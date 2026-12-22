'use strict';
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const OFF = 'https://world.openfoodfacts.org';
  const DAY = 864e5;
  const VERSION = '9';   // zusammen mit sw.js und den ?v= in index.html hochzählen (ein Test prüft das)
  if ($('version')) $('version').textContent = 'Version ' + VERSION;

  // Läuft noch eine alte Version (Safari und Home-Bildschirm behalten Seiten lange)? Dann neu laden.
  // Nie während des Scannens oder in einem offenen Fenster, und je Version höchstens einmal.
  async function checkUpdate() {
    try {
      const txt = await (await fetch('sw.js?t=' + Date.now(), { cache: 'no-store' })).text();
      const neu = +(/scanner-v(\d+)/.exec(txt)?.[1] || 0);
      const idle = !$('start').hidden && !document.querySelector('dialog[open]') && !$('ean').value;
      if (neu > +VERSION && idle && new URLSearchParams(location.search).get('v') !== String(neu)) location.replace('?v=' + neu);
    } catch { /* offline: egal */ }
  }

  // ---------- Daten: Open Food Facts mit lokalem Cache ----------
  const products = new Map();   // code -> {status, a}
  const inflight = new Map();

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } },
  };

  const normalize = code => (code.length === 12 ? '0' + code : code);

  async function lookup(rawCode) {
    const code = normalize(rawCode);
    if (products.has(code) && products.get(code).status !== 'error') return products.get(code);
    if (inflight.has(code)) return inflight.get(code);
    const job = (async () => {
      const cached = store.get('off:' + code);
      if (cached && Date.now() - cached.t < (cached.p ? 7 : 1) * DAY) return finish(code, cached.p);
      products.set(code, { status: 'loading' });
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(`${OFF}/api/v2/product/${code}.json?fields=${OFF_FIELDS}&lc=de`, { signal: ctl.signal });
        clearTimeout(timer);
        if (r.status === 404) { store.set('off:' + code, { t: Date.now(), p: null }); return finish(code, null); }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        const p = j.status === 1 || j.product ? j.product : null;
        store.set('off:' + code, { t: Date.now(), p });
        return finish(code, p);
      } catch (e) {
        const res = { status: 'error', code };
        products.set(code, res);
        return res;
      } finally { inflight.delete(code); }
    })();
    inflight.set(code, job);
    return job;
  }

  function finish(code, p) {
    const res = p ? { status: 'ok', code, a: analyse(p) } : { status: 'missing', code };
    products.set(code, res);
    if (p) addToShelf(code, res.a);
    return res;
  }

  // ---------- Regal-Liste (diese Sitzung + lokal gespeichert) ----------
  let shelf = store.get('shelf') || [];   // [{code, name, brand, tone, headline, severity, t}]
  function addToShelf(code, a) {
    shelf = shelf.filter(s => s.code !== code);
    shelf.push({ code, name: a.name, brand: a.brand, tone: a.tone, headline: a.headline, severity: a.severity, rank: a.rank, t: Date.now() });
    store.set('shelf', shelf.slice(-200));
    renderShelfBtn();
  }
  const ranked = () => [...shelf].sort((x, y) => (y.rank ?? y.severity) - (x.rank ?? x.severity));
  function renderShelfBtn() {
    const b = $('shelfbtn');
    if (!shelf.length) { b.hidden = true; return; }
    const worst = ranked()[0];
    b.hidden = false;
    b.innerHTML = `<span>${shelf.length === 1 ? '1 Produkt' : shelf.length + ' Produkte'} im Regal · Auffälligstes: <strong>${esc(worst.name)}</strong></span><b>Liste</b>`;
  }
  function openShelf() {
    $('shelflist').innerHTML = ranked().map(s =>
      `<li data-code="${esc(s.code)}"><span class="dot ${esc(s.tone)}"></span><span><b>${esc(s.headline)}</b><small>${esc(s.name)}${s.brand ? ' · ' + esc(s.brand) : ''}</small></span></li>`).join('')
      || '<li>Noch nichts gescannt.</li>';
    $('shelf').showModal();
  }

  // ---------- Lexikon ----------
  const ask = (id, label = 'Was heißt das?') => id ? `<button class="ask" data-term="${id}">${esc(label)}</button>` : '';
  const askQ = id => `<button class="askq" data-term="${id}" aria-label="${esc(termById(id).t)} erklären">?</button>`;
  function openTerm(id) {
    const x = termById(id);
    if (!x) return openGlossar();
    $('glossbody').innerHTML = `<h2>${esc(x.t)}</h2>
      <h3>Was ist das?</h3><p>${esc(x.was)}</p>
      <h3>Warum ist das ein Thema?</h3><p>${esc(x.warum)}</p>
      <h3>Wie schlimm ist das wirklich?</h3><p>${esc(x.ruhig)}</p>
      <p class="basis">Quelle: ${x.q.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</p>
      <button class="ghost" data-term="">Alle Begriffe</button>`;
    showGloss();
  }
  function openGlossar() {
    const groups = [...new Set(GLOSSAR.map(x => x.g))];
    $('glossbody').innerHTML = `<h2>Begriffe erklärt</h2><p class="fine">Was die Angaben bedeuten, warum sie ein Thema sind und wie schlimm das wirklich ist. Allgemeine Information, kein medizinischer Rat.</p>
      ${groups.map(g => `<h3>${esc(g)}</h3><div class="terms">${GLOSSAR.filter(x => x.g === g).map(x => `<button data-term="${x.id}">${esc(x.t)}</button>`).join('')}</div>`).join('')}`;
    showGloss();
  }
  function showGloss() { const d = $('gloss'); if (!d.open) d.showModal(); d.scrollTop = 0; }

  // ---------- Kennzahlen: kcal, Nutri-Score-Skala, NOVA-Leiste ----------
  const NOVA_TXT = ['', 'unverarbeitet', 'verarbeitete Zutat', 'verarbeitet', 'hochverarbeitet'];
  const nutriScale = (g, cls = 'ns') => g ? `<span class="${cls}" role="img" aria-label="Nutri-Score ${g}">${'ABCDE'.split('').map(l => `<i class="n${l}${l === g ? ' on' : ''}">${l}</i>`).join('')}</span>` : '';
  function kpiBlock(k) {
    const rows = [];
    if (k.kcal100 !== null) rows.push(`<div class="kc"><b>${(k.kcalPack ?? k.kcal100).toLocaleString('de-DE')}</b><span>kcal ${k.kcalPack !== null ? 'pro Packung<br>(' + esc(k.pack) + ')' : '<br>pro ' + k.per}</span>${k.kcalPack !== null ? `<small>${k.kcal100.toLocaleString('de-DE')} kcal pro ${k.per}</small>` : ''}</div>`);
    if (k.nutri) rows.push(`<div class="kl"><span>Nutri-Score</span>${nutriScale(k.nutri)}${askQ('nutri')}</div>`);
    if (k.nova) rows.push(`<div class="kl"><span>Verarbeitung</span><span class="nova" role="img" aria-label="NOVA ${k.nova} von 4: ${NOVA_TXT[k.nova]}">${[1, 2, 3, 4].map(i => `<i class="v${i}${i <= k.nova ? ' on' : ''}"></i>`).join('')}</span><em>${NOVA_TXT[k.nova]} (NOVA ${k.nova})</em>${askQ('nova')}</div>`);
    return rows.length ? `<div class="kpi">${rows.join('')}</div>` : '';
  }
  function kpiMini(k) {
    const parts = [];
    if (k.kcal100 !== null) parts.push(`<span><b>${(k.kcalPack ?? k.kcal100).toLocaleString('de-DE')} kcal</b> ${k.kcalPack !== null ? 'pro Packung' : 'pro ' + k.per}</span>`);
    if (k.nutri) parts.push(nutriScale(k.nutri, 'ns mini'));
    return parts.length ? `<div class="mini">${parts.join('')}</div>` : '';
  }

  // ---------- Ansichten (Tabs): Fazit · Ampel · Zuckerwürfel · Zusatzstoffe ----------
  const TABS = [['fazit', 'Fazit'], ['ampel', 'Ampel'], ['zucker', 'Zuckerwürfel'], ['zusatz', 'Zusatzstoffe']];
  let mode = TABS.some(t => t[0] === store.get('mode')) ? store.get('mode') : 'fazit';
  const LIGHT_TERM = { fat: 'fett', 'saturated-fat': 'gesfett', sugars: 'zucker', salt: 'salz' };
  const LEVEL_TXT = { low: 'niedrig', mid: 'mittel', high: 'hoch' };
  const gram = v => v.toLocaleString('de-DE', { maximumFractionDigits: v < 10 ? 1 : 0 }) + ' g';
  const tabBar = id => `<div class="tabs" id="${id}" role="tablist">${TABS.map(([k, t]) => `<button role="tab" data-mode="${k}" aria-selected="${k === mode}">${t}</button>`).join('')}</div>`;
  function setMode(m) {
    mode = m; store.set('mode', m);
    document.querySelectorAll('.tabs [data-mode]').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === m));
    anchors.forEach((an, code) => { if (an.res?.status === 'ok') renderCard(an, code); });
    if ($('sheet').open && detailCode) renderDetail(detailCode);
  }
  // Kopf (Überschrift, Text, Farbe) der aktuellen Ansicht
  const viewHead = a => mode === 'fazit' ? { headline: a.headline, sub: a.sub, tone: a.tone } : a.views[mode];
  function cubesHtml(n, max) {
    if (n === null || n < 1) return '';
    const shown = Math.min(n, max);
    return `<div class="cubes" role="img" aria-label="${n} Würfelzucker">${'<i></i>'.repeat(shown)}${n > max ? `<em>+${n - max}</em>` : ''}</div>`;
  }
  // Kompakter Inhalt für die Live-Karte
  function cardBody(a) {
    const v = a.views;
    if (mode === 'ampel') return `<div class="lights">${v.ampel.lights.map(l => `<span class="lt ${l.level || 'na'}"><small>${esc(l.label)}</small>${l.value === null ? '–' : gram(l.value)}</span>`).join('')}</div>`;
    if (mode === 'zucker') return cubesHtml(v.zucker.cubes, 24) + `<div class="sub">${esc(v.zucker.sub)}</div>`;
    if (mode === 'zusatz') return v.zusatz.items.length ? `<div class="enums">${v.zusatz.items.slice(0, 8).map(i => `<span class="${i.warn ? 'warn' : ''}">${esc(i.e)}</span>`).join('')}${v.zusatz.items.length > 8 ? `<span>+${v.zusatz.items.length - 8}</span>` : ''}</div>` : `<div class="sub">${esc(v.zusatz.sub)}</div>`;
    return `<div class="sub">${esc(a.sub)}</div>${kpiMini(a.kpi)}`;
  }
  // Ausführlicher Inhalt für die Detailansicht
  function detailBody(a) {
    const v = a.views;
    if (mode === 'ampel') {
      const lim = AMPEL[a.kpi.per === '100 ml' ? 'drink' : 'food'];
      return `<table class="amp"><tbody>${v.ampel.lights.map(l => `<tr><th><button class="thq" data-term="${LIGHT_TERM[l.key]}">${esc(l.label)}</button></th><td>${l.value === null ? 'keine Angabe' : gram(l.value) + ' / ' + a.kpi.per}</td><td><span class="lt ${l.level || 'na'}">${l.level ? LEVEL_TXT[l.level] : '–'}</span></td></tr>`).join('')}</tbody></table>
        <p class="basis">Grenzen je ${a.kpi.per} (niedrig bis / hoch ab über): ${v.ampel.lights.map(l => `${esc(l.label)} ${lim[l.key].map(x => x.toLocaleString('de-DE')).join(' / ')} g`).join(' · ')}. In Deutschland gibt es keine Pflicht-Ampel; das Schema stammt von der britischen Lebensmittelbehörde FSA.</p>`;
    }
    if (mode === 'zucker') return cubesHtml(v.zucker.cubes, 150) + `<p class="basis">Zum Vergleich: Die WHO rät zu höchstens ${REF.sugarWHO} g freiem Zucker am Tag (≈ ${Math.round(REF.sugarWHO / REF.cube)} Würfel). Angegeben ist der Gesamtzucker, natürlicher Zucker (z. B. aus Milch oder Obst) zählt mit.</p>`;
    if (mode === 'zusatz') return v.zusatz.items.length ? `<ul class="facts">${v.zusatz.items.map(i => `<li class="${i.warn ? 'hi' : i.note ? '' : 'good'}"><b>${esc(i.e)}${i.name ? ' – ' + esc(i.name) : ''}</b>${esc(i.note ? i.note.replace(/^[^–]*– /, '') : i.name ? 'zugelassener Zusatzstoff' : 'Name nicht hinterlegt')}${ask(termForAdditive(i.e))}</li>`).join('')}</ul>` : '';
    return `${kpiBlock(a.kpi)}<ul class="facts">${a.facts.filter(f => f.title !== a.headline).map(f => `<li class="${f.tone === 'good' ? 'good' : f.score >= 60 ? 'hi' : ''}"><b>${esc(f.title)}</b>${esc(f.text)}${ask(termForTitle(f.title))}</li>`).join('')}</ul>`;
  }

  // ---------- Detailansicht ----------
  let detailCode = null;
  const HERO_TERM = { ampel: 'ampel', zucker: 'zucker', zusatz: 'enummer' };   // im Fazit entscheidet die Überschrift
  function rankOf(code) {
    if (shelf.length < 3) return '';
    const i = ranked().findIndex(s => s.code === code);
    return i === 0 ? 'Auffälligstes von ' + shelf.length + ' Produkten im Regal' : '';
  }
  async function openDetail(code) {
    const body = $('sheetbody');
    body.innerHTML = '<p>Lade Daten …</p>';
    if (!$('sheet').open) $('sheet').showModal();
    const res = await lookup(code);
    const c = res.code || normalize(code);
    if (res.status === 'missing') {
      body.innerHTML = `<h2>Nicht gefunden</h2><p>Der Barcode <b>${esc(c)}</b> ist noch nicht in Open Food Facts. Die Datenbank lebt vom Mitmachen – du kannst das Produkt dort mit ein paar Fotos eintragen.</p>
        <p class="basis"><a href="${OFF}/cgi/product.pl?type=add&code=${encodeURIComponent(c)}" target="_blank" rel="noopener">Produkt bei Open Food Facts eintragen</a></p>`;
      return;
    }
    if (res.status !== 'ok') {
      body.innerHTML = `<h2>Keine Verbindung</h2><p>Open Food Facts ist gerade nicht erreichbar. Im Supermarkt ist der Empfang oft schwach – einfach gleich nochmal versuchen.</p>`;
      return;
    }
    detailCode = code;
    renderDetail(code);
  }
  function renderDetail(code) {
    const res = products.get(normalize(code));
    if (res?.status !== 'ok') return;
    const body = $('sheetbody'), c = res.code, a = res.a, r = mode === 'fazit' ? rankOf(c) : '', h = viewHead(a);
    body.innerHTML = `
      <div class="head">${a.image ? `<img src="${esc(a.image)}" alt="" onerror="this.remove()">` : ''}<div><h2>${esc(a.name)}</h2><small>${esc(a.brand)} · EAN ${esc(c)}</small></div></div>
      ${tabBar('dtabs')}
      <div class="hero ${esc(h.tone)}">${r ? `<small>${esc(r)}</small>` : ''}<b>${esc(h.headline)}</b>${esc(h.sub)}${ask(HERO_TERM[mode] || termForTitle(h.headline))}</div>
      ${detailBody(a)}
      ${kiHinweis(c)}
      <p class="basis">Datenbasis: ${esc(a.basis.join(' · ') || 'keine Nährwerte')}. Quelle: <a href="${OFF}/product/${encodeURIComponent(c)}" target="_blank" rel="noopener">Open Food Facts</a> (ODbL), von Freiwilligen gepflegt – Angaben auf der Packung haben Vorrang.</p>`;
  }

  // ---------- Kamera & Scanner ----------
  let stream = null, track = null, worker = null, workerReady = false, busy = false, loopOn = false, frameId = 0, wakeLock = null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const video = $('cam');
  const anchors = new Map();   // code -> {x,y,tx,ty,seen,el}
  let capScale = 1;
  const status = t => { $('status').textContent = t; };

  const readyWaiters = [];
  function startWorker() {
    if (worker) return;
    worker = new Worker('scan-worker.js');
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') { workerReady = true; readyWaiters.splice(0).forEach(f => f(true)); status('Kamera langsam am Regal entlangführen'); }
      else if (data.type === 'error') { status('Scanner konnte nicht laden'); readyWaiters.splice(0).forEach(f => f(false)); }
      else if (data.type === 'result') { busy = false; onCodes(data.codes); }
    };
  }

  const openStream = () => navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });

  // ---------- Licht ----------
  let torchOn = false, torchBusy = false;
  function showTorch(on) {
    torchOn = on;
    $('torch').textContent = on ? 'Licht aus' : 'Licht';
    $('torch').classList.toggle('on', on);
  }
  // Dem Gerät wird hier bewusst nichts geglaubt: Auf iPhones kann der Lichtbefehl ohne Antwort bleiben
  // oder „aus“ melden, obwohl das Licht brennt. Deshalb gibt es ein Zeitlimit, und Ausschalten heißt immer:
  // Kamera ganz freigeben und neu öffnen. Ohne laufende Kamera kann das Licht nicht an bleiben.
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const torchCmd = (t, on, ms) => Promise.race([t.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}), pause(ms)]);
  async function setTorch(on) {
    if (!track || torchBusy) return;
    torchBusy = true;
    showTorch(on);   // sofort umschalten, damit „Licht aus“ in jedem Fall erreichbar ist
    try {
      await torchCmd(track, on, on ? 800 : 200);
      if (!on) await reopenStream();
    } finally { torchBusy = false; }
  }
  function releaseCamera() {
    video.srcObject = null;
    stream?.getTracks().forEach(t => t.stop());
    stream = track = null;
  }
  async function reopenStream() {
    if (!loopOn) return;
    releaseCamera();
    status('Licht wird ausgeschaltet …');
    await pause(250);   // der Kamera Zeit geben, wirklich abzuschalten
    if (!loopOn) return;   // inzwischen auf „Ende“ getippt
    try {
      const s = await openStream();
      if (!loopOn || stream) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; track = s.getVideoTracks()[0]; video.srcObject = s;
      await video.play().catch(() => {});
      if (frozen) video.pause();
      status(frozen ? 'Angehalten – Karten antippen für Details' : 'Kamera langsam am Regal entlangführen');
    } catch { stopCamera(); $('startmsg').textContent = 'Das Licht ist aus. Bitte die Kamera neu starten.'; }
  }

  async function startCamera() {
    $('startmsg').textContent = '';
    if (!navigator.mediaDevices?.getUserMedia) {
      $('startmsg').textContent = window.isSecureContext
        ? 'Dieser Browser erlaubt keinen Kamerazugriff. Bitte Safari oder Chrome verwenden.'
        : 'Kamera geht nur über https://. Bitte die App über eine https-Adresse öffnen.';
      return;
    }
    startWorker();
    try {
      stream = await openStream();
    } catch (e) {
      $('startmsg').textContent = e.name === 'NotAllowedError'
        ? 'Kamera blockiert. iPhone: Einstellungen → Apps → Safari → Kamera → „Erlauben“, dann neu laden.'
        : 'Kamera nicht verfügbar (' + e.name + ').';
      return;
    }
    track = stream.getVideoTracks()[0];
    video.srcObject = stream;
    $('start').hidden = true; $('scan').hidden = false;
    await video.play().catch(() => {});
    const caps = track.getCapabilities?.() || {};
    $('torch').hidden = !caps.torch;
    try { await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch { /* optional */ }
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
    if (workerReady) status('Kamera langsam am Regal entlangführen');
    else status('Scanner lädt …');
    renderShelfBtn();
    loopOn = true;
    requestAnimationFrame(tick);
  }

  function stopCamera() {
    if (frozen) setFrozen(false); else kiReset();
    loopOn = false;
    releaseCamera();
    showTorch(false);
    wakeLock?.release?.().catch(() => {}); wakeLock = null;
    anchors.forEach(an => an.el.remove()); anchors.clear();
    $('scan').hidden = true; $('start').hidden = false;
  }

  // Freeze: Bild anhalten, Karten bleiben stehen
  let frozen = false, frozenAt = 0;
  function setFrozen(on) {
    frozen = on;
    const b = $('freeze');
    b.setAttribute('aria-pressed', on); b.textContent = on ? 'Weiter' : 'Freeze';
    $('scan').classList.toggle('frozen', on);
    kiReset();
    if (on) { frozenAt = performance.now(); video.pause(); status('Angehalten – Karten antippen für Details'); }
    else {
      const pausedFor = performance.now() - frozenAt;
      anchors.forEach(an => { an.seen += pausedFor; });   // Pause zählt nicht als „nicht mehr gesehen“
      video.play().catch(() => {}); status('Kamera langsam am Regal entlangführen');
    }
  }

  // ---------- Packungen per KI erkennen (ki.js) ----------
  const kiInfo = new Map();    // Barcode -> was die KI gelesen hat (solange nicht per Barcode bestätigt)
  const kiOffen = new Map();   // Kartenschlüssel „ki:0“ -> gelesen + Auswahl, wartet auf Entscheidung
  let kiCtl = null, kiNr = 0;
  function kiSay(t) { $('kimsg').textContent = t; $('kimsg').hidden = !t; }
  function kiButton(state) {   // bereit | läuft | fertig
    $('kibtn').hidden = state === 'fertig';
    $('kibtn').textContent = state === 'läuft' ? 'KI liest … Abbrechen' : 'Packungen per KI erkennen';
    $('kibtn').classList.toggle('busy', state === 'läuft');
  }
  // Beim Weiterschwenken stimmen die Positionen nicht mehr: KI-Karten weg, die Produkte bleiben in der Regal-Liste
  function kiReset() {
    kiCtl?.abort(); kiCtl = null;
    anchors.forEach((an, key) => { if (an.ki) { an.el.remove(); anchors.delete(key); } });
    kiOffen.clear(); kiSay(''); kiButton('bereit');
  }
  // Genau der Ausschnitt, der auf dem Display zu sehen ist (object-fit: cover)
  function kiFoto() {
    const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight;
    const s = Math.max(W / vw, H / vh), sw = W / s, sh = H / s, k = Math.min(1, 1920 / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext('2d').drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return { data: c.toDataURL('image/jpeg', 0.85).split(',')[1], b: c.width, h: c.height };
  }
  async function kiStart() {
    if (kiCtl) { setFrozen(false); return; }   // Abbrechen
    const key = store.get('kikey');
    if (!key) { openKiSetup(); return; }
    if (!video.videoWidth) return;
    if (!frozen) setFrozen(true);
    const ctl = kiCtl = new AbortController();
    kiButton('läuft'); kiSay('');
    try {
      const f = kiFoto();
      const { produkte, dollar } = await kiLies(key, f.data, f.b, f.h, ctl.signal);
      if (ctl.signal.aborted) return;
      const cent = '≈\u00a0' + Math.max(0.1, dollar * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + '\u00a0US-Cent';
      if (!produkte.length) { kiCtl = null; kiButton('bereit'); kiSay('Keine Packung erkannt. Näher ran und nochmal versuchen. ' + cent); return; }
      kiSay('Suche in Open Food Facts …');
      const stand = await Promise.all(produkte.map(g => kiKarte(g, ctl.signal)));
      if (ctl.signal.aborted) return;
      const n = x => stand.filter(s => s === x).length;
      kiSay([n('sicher') && `${n('sicher')} erkannt`, n('offen') && `${n('offen')} bitte auswählen`, n('fehlt') && `${n('fehlt')} nicht gefunden`, n('netz') && `${n('netz')} ohne Verbindung`].filter(Boolean).join(' · ') + ' · ' + cent);
      kiButton('fertig');
    } catch (e) {
      if (ctl.signal.aborted) return;
      kiButton('bereit'); kiSay(kiFehler(e));
    } finally { if (kiCtl === ctl) kiCtl = null; }
  }
  async function kiKarte(g, signal) {
    const key = 'ki:' + kiNr++, p = { x: g.x * video.clientWidth, y: g.y * video.clientHeight };
    const an = addAnchor(key, p, frozenAt + 1, g.name || g.marke); an.ki = true;   // +1: Vorrang vor alten Barcode-Karten
    const grau = (hl, sub) => { an.el.className = 'ov grey'; an.el.innerHTML = `<div class="name"><i class="kitag">KI</i> ${esc([g.marke, g.name].filter(Boolean).join(' '))}</div><div class="hl">${hl}</div><div class="sub">${sub}</div>`; };
    let erg;
    try { erg = await finde(g, signal); }
    catch { if (!signal.aborted) { kiOffen.set(key, { ...g, auswahl: [], netz: true }); grau('Kein Netz', 'Open Food Facts nicht erreichbar.'); } return 'netz'; }
    if (signal.aborted) return 'aus';
    g.auswahl = erg.auswahl;
    if (erg.sicher) { await kiNimm(key, g, erg.sicher.code); return 'sicher'; }
    kiOffen.set(key, g);
    if (erg.auswahl.length) { grau('Welches ist es?', 'Antippen und auswählen.'); return 'offen'; }
    grau('Nicht gefunden', 'Packung umdrehen und den Barcode scannen.');
    return 'fehlt';
  }
  // Treffer übernehmen: aus der KI-Karte wird eine normale Produktkarte
  async function kiNimm(key, g, rawCode) {
    const code = normalize(rawCode), an = anchors.get(key);
    kiOffen.delete(key);
    const doppelt = anchors.has(code) && anchors.get(code) !== an;   // schon über den Barcode da
    if (!doppelt) kiInfo.set(code, g);
    if (an) {
      an.el.remove(); anchors.delete(key);
      if (!doppelt) { const neu = addAnchor(code, an, an.seen, g.name || g.marke); neu.ki = true; fill(neu, code, await lookup(code)); return; }
    }
    await lookup(code);
  }
  function openChoice(g, key) {
    const alt = kiInfo.has(key) ? key : null;   // Korrektur eines schon zugeordneten Treffers
    $('sheetbody').innerHTML = `<h2>Welches ist es?</h2><p>Die KI hat gelesen: <b>${esc([g.marke, g.name, g.menge].filter(Boolean).join(' · '))}</b></p>
      ${g.auswahl.length ? `<div class="terms">${g.auswahl.map(k => `<button data-kipick="${esc(k.code)}">${esc(k.name)}<small>${esc([k.marke, k.menge || 'Menge unbekannt'].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>` : `<p>${g.netz ? 'Open Food Facts war nicht erreichbar. Tipp auf „Weiter“ und versuch es nochmal.' : 'Dazu gibt es keinen passenden Eintrag aus Österreich, Deutschland oder der Schweiz.'}</p>`}
      <p class="basis">Nicht dabei? Dann den Barcode auf der Packung scannen, das ist immer eindeutig.</p>`;
    detailCode = null;
    if (!$('sheet').open) $('sheet').showModal();
    $('sheetbody').querySelectorAll('[data-kipick]').forEach(b => b.addEventListener('click', async () => {
      const code = normalize(b.dataset.kipick);
      if (alt && alt !== code) {   // falschen Treffer auch aus der Regal-Liste nehmen
        kiInfo.delete(alt); shelf = shelf.filter(s => s.code !== alt); store.set('shelf', shelf); renderShelfBtn();
      }
      products.get(code)?.status === 'ok' && addToShelf(code, products.get(code).a);
      await kiNimm(key, { ...g, gewaehlt: true }, code);
      openDetail(code);
    }));
  }
  // Hinweis in der Detailansicht: woher die Zuordnung kommt, mit Weg zur Korrektur
  function kiHinweis(code) {
    const g = kiInfo.get(code);
    if (!g) return '';
    return `<p class="kihint"><b>${g.gewaehlt ? 'Von dir ausgewählt' : 'Per KI an der Packung erkannt'}</b>Gelesen: ${esc([g.marke, g.name, g.menge].filter(Boolean).join(' · '))}.${g.menge ? '' : ' Die Packungsgröße war nicht lesbar, sie stammt aus der Datenbank.'} Sicher ist nur der Barcode.${g.auswahl.length > 1 ? ` <button class="ask" data-kifix="${esc(code)}">Stimmt nicht? Anderes Produkt wählen</button>` : ''}</p>`;
  }

  // Einrichtung: Schlüssel prüfen, lokal speichern, löschen
  function openKiSetup() {
    const da = !!store.get('kikey');
    $('kikey').value = ''; $('kidel').hidden = !da;
    $('kistate').textContent = da ? 'Ein Schlüssel ist gespeichert. Die KI-Erkennung ist bereit.' : '';
    $('kidlg').showModal(); $('kikey').blur(); $('kidlg').scrollTop = 0;   // erst lesen, dann eintippen
  }
  async function saveKiKey(e) {
    e.preventDefault();
    const key = $('kikey').value.trim();
    if (!/^sk-ant-\S{10,}$/.test(key)) { $('kistate').textContent = 'Das sieht nicht nach einem Anthropic-Schlüssel aus. Er beginnt mit „sk-ant-“.'; return; }
    $('kistate').textContent = 'Prüfe Schlüssel …';
    try { await kiPruefe(key); } catch (err) { $('kistate').textContent = err?.status === 401 ? 'Dieser Schlüssel ist ungültig.' : kiFehler(err); return; }
    store.set('kikey', key); $('kikey').value = ''; $('kidel').hidden = false;
    $('kistate').textContent = store.get('kikey') === key ? 'Gespeichert. Im Scanner auf „Packungen per KI erkennen“ tippen.' : 'Der Browser lässt kein Speichern zu (privater Modus?).';
  }

  let lastGrab = 0;
  function tick(now) {
    if (!loopOn) return;
    if (frozen) { layout(frozenAt); requestAnimationFrame(tick); return; }   // Zeit steht still, Platzierung läuft weiter
    if (workerReady && !busy && video.videoWidth && now - lastGrab > 90) {
      lastGrab = now;
      const vw = video.videoWidth, vh = video.videoHeight;
      capScale = Math.min(1, 1280 / Math.max(vw, vh));
      canvas.width = Math.round(vw * capScale); canvas.height = Math.round(vh * capScale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      busy = true;
      worker.postMessage({ id: ++frameId, image: img }, [img.data.buffer]);
    }
    layout(now);
    requestAnimationFrame(tick);
  }

  // Kamera-Koordinaten -> Bildschirm (Video ist object-fit: cover)
  function toScreen(x, y) {
    const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight;
    const s = Math.max(W / vw, H / vh);
    return { x: (x / capScale) * s + (W - vw * s) / 2, y: (y / capScale) * s + (H - vh * s) / 2 };
  }

  function addAnchor(key, p, now, label) {
    const el = document.createElement('div');
    el.className = 'ov loading';
    el.innerHTML = `<div class="name">${esc(label)}</div><div class="hl">Prüfe …</div>`;
    el.addEventListener('click', () => { const g = kiOffen.get(key); if (g) openChoice(g, key); else openDetail(key); });
    $('layer').appendChild(el);
    const an = { x: p.x, y: p.y, tx: p.x, ty: p.y, el, seen: now, filled: false };
    anchors.set(key, an);
    return an;
  }

  function onCodes(codes) {
    if (frozen || !video.videoWidth) return;   // Ergebnis eines Bildes von vor dem Anhalten oder während die Kamera neu öffnet
    const now = performance.now();
    for (const c of codes) {
      if (!/^\d{8,14}$/.test(c.text)) continue;
      const code = normalize(c.text);
      const p = toScreen(c.x, c.y);
      let an = anchors.get(code);
      if (!an) {
        an = addAnchor(code, p, now, 'Barcode erkannt');
        lookup(code).then(res => fill(an, code, res));
      }
      if (kiInfo.delete(code) && an.res?.status === 'ok') renderCard(an, code);   // Barcode gelesen: ab jetzt gesichert
      an.tx = p.x; an.ty = p.y; an.seen = now;
      if (an.filled && an.status === 'error') { an.filled = false; lookup(code).then(res => fill(an, code, res)); }
    }
    const n = shelf.length;
    if (codes.length) status(codes.length === 1 ? '1 Barcode im Bild' : codes.length + ' Barcodes im Bild');
    else if (n) status('Weiter schwenken …');
  }

  function fill(an, code, res) {
    an.filled = true; an.status = res.status; an.res = res;
    const el = an.el;
    if (res.status === 'ok') {
      renderCard(an, code);
      refreshRanks();
    } else if (res.status === 'missing') {
      el.className = 'ov grey';
      el.innerHTML = '<div class="name">EAN ' + esc(code) + '</div><div class="hl">Unbekannt</div><div class="sub">Nicht in Open Food Facts. Antippen zum Eintragen.</div>';
    } else {
      el.className = 'ov grey';
      el.innerHTML = '<div class="name">EAN ' + esc(code) + '</div><div class="hl">Kein Netz</div><div class="sub">Open Food Facts nicht erreichbar – neuer Versuch beim nächsten Scan.</div>';
    }
  }

  function renderCard(an, code) {
    const a = an.res.a, h = viewHead(a), r = rankOf(code);
    const keep = ['stale', 'compact', 'below'].filter(c => an.el.classList.contains(c));
    an.el.className = ['ov', h.tone, ...keep].join(' ');
    an.el.innerHTML = `${r ? '<span class="rank">Auffälligstes im Regal</span>' : ''}<div class="name">${kiInfo.has(code) ? '<i class="kitag">KI</i> ' : ''}${esc(a.name)}${a.brand ? ' · ' + esc(a.brand) : ''}</div><div class="hl">${esc(h.headline)}</div>${cardBody(a)}`;
  }

  // Nur das auffälligste Produkt trägt das Abzeichen
  function refreshRanks() {
    const worst = shelf.length >= 3 ? ranked()[0].code : null;
    anchors.forEach((an, code) => {
      const has = an.el.querySelector('.rank');
      if (code === worst && !has && an.status === 'ok') an.el.insertAdjacentHTML('afterbegin', '<span class="rank">Auffälligstes im Regal</span>');
      if (code !== worst && has) has.remove();
    });
  }

  function layout(now) {
    const W = video.clientWidth, H = video.clientHeight;
    const live = [];
    anchors.forEach((an, code) => {
      const age = now - an.seen;
      if (age > 4000) { an.el.remove(); anchors.delete(code); return; }
      an.el.classList.toggle('stale', age > 1200);
      an.x += (an.tx - an.x) * 0.45; an.y += (an.ty - an.y) * 0.45;
      live.push(an);
    });
    // höchstens 4 gleichzeitig (die zuletzt gesehenen), Rest ausblenden
    live.sort((a, b) => b.seen - a.seen);
    live.slice(4).forEach(an => { an.el.style.opacity = 0; an.el.style.pointerEvents = 'none'; });
    const shown = live.slice(0, 4).sort((a, b) => a.y - b.y || a.x - b.x);   // stabil von oben nach unten
    const compact = shown.length > 1;
    const minTop = 56, maxBottom = H - 200;
    const hits = (r, list) => list.some(p => r.l < p.l + p.w + 6 && r.l + r.w + 6 > p.l && r.t < p.t + p.h + 6 && r.t + r.h + 6 > p.t);
    const placed = [];
    shown.forEach(an => {
      const el = an.el;
      el.style.opacity = ''; el.style.pointerEvents = '';
      el.classList.toggle('compact', compact);
      const w = el.offsetWidth, h = el.offsetHeight;
      const left = Math.max(8, Math.min(W - w - 8, an.x - w / 2));
      const clampT = t => Math.max(minTop, Math.min(maxBottom - h, t));
      // Kandidaten: über dem Barcode, darunter, dann links/rechts daneben, zuletzt unter die letzte Karte stapeln
      const cands = [
        { l: left, t: clampT(an.y - h - 22), below: false },
        { l: left, t: clampT(an.y + 22), below: true },
        { l: 8, t: clampT(an.y - h / 2), below: false },
        { l: W - w - 8, t: clampT(an.y - h / 2), below: false },
      ].map(c => ({ ...c, w, h }));
      let pick = cands.find(c => !hits(c, placed));
      if (!pick) {
        const t = clampT(Math.max(...placed.map(p => p.t + p.h + 8)));
        pick = { ...cands[0], t, below: t > an.y };
      }
      placed.push(pick);
      el.classList.toggle('below', pick.below);
      el.style.setProperty('--px', Math.max(18, Math.min(w - 18, an.x - pick.l)) + 'px');
      el.style.transform = `translate(${pick.l}px,${pick.t}px)`;
    });
  }


  // ---------- Bedienung ----------
  $('go').addEventListener('click', startCamera);
  $('close').addEventListener('click', stopCamera);
  $('freeze').addEventListener('click', () => setFrozen(!frozen));
  $('kibtn').addEventListener('click', kiStart);
  $('kisetup').addEventListener('click', openKiSetup);
  $('kiform').addEventListener('submit', saveKiKey);
  $('kidel').addEventListener('click', () => { try { localStorage.removeItem('kikey'); } catch { /* gesperrt */ } $('kidel').hidden = true; $('kistate').textContent = 'Gelöscht. Es werden keine Fotos mehr verschickt.'; });
  $('sheetbody').addEventListener('click', e => { const b = e.target.closest('[data-kifix]'); if (b) openChoice(kiInfo.get(b.dataset.kifix), b.dataset.kifix); });
  $('scantabs').outerHTML = tabBar('scantabs');
  document.addEventListener('click', e => { const b = e.target.closest('.tabs [data-mode]'); if (b) setMode(b.dataset.mode); });
  $('torch').addEventListener('click', () => setTorch(!torchOn));
  $('glossbtn').addEventListener('click', openGlossar);
  document.addEventListener('click', e => { const b = e.target.closest('[data-term]'); if (b) openTerm(b.dataset.term); });
  $('manual').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('ean').value.replace(/\D/g, '');
    if (v.length < 8) { $('startmsg').textContent = 'Bitte die 8- oder 13-stellige Nummer unter dem Barcode eingeben.'; return; }
    $('startmsg').textContent = '';
    kiInfo.delete(normalize(v));   // von Hand eingegeben = eindeutig
    openDetail(v);
  });
  document.querySelectorAll('[data-ean]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.ean)));
  $('shelfbtn').addEventListener('click', openShelf);
  $('shelflist').addEventListener('click', e => {
    const li = e.target.closest('li[data-code]');
    if (li) { $('shelf').close(); openDetail(li.dataset.code); }
  });
  $('clear').addEventListener('click', () => { shelf = []; store.set('shelf', shelf); renderShelfBtn(); openShelf(); });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && loopOn && !wakeLock) { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
    if (document.visibilityState === 'visible') checkUpdate();
    if (document.visibilityState === 'hidden') { wakeLock = null; if (torchOn && track) torchCmd(track, false, 200); }
    else if (torchOn) setTorch(false);   // zurück in der App: Licht sicher aus, Kamera frisch
  });

  checkUpdate();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  // Scanner schon vorladen, damit er beim Kamerastart bereit ist
  if (window.Worker) startWorker();

  // ---------- Selbsttest (auf dem iPhone im Laden ausführbar) ----------
  const CHECKS = [
    ['Sichere Verbindung (https)', async () => window.isSecureContext && location.protocol === 'https:' || 'Kamera geht nur über https'],
    ['Kamera-Zugriff vom Browser erlaubt', async () => !!navigator.mediaDevices?.getUserMedia || 'Browser bietet keine Kamera an'],
    ['Barcode-Scanner geladen', () => workerReady || new Promise(res => { readyWaiters.push(ok => res(ok || 'Scanner-Datei lädt nicht')); setTimeout(() => res('Zeitüberschreitung nach 12 s'), 12000); })],
    ['Fakten-Engine rechnet richtig', async () => {
      const a = analyse({ product_quantity: 330, product_quantity_unit: 'ml', nutriments: { sugars_100g: 10.6 } });
      return a.headline === '12 Würfelzucker' || 'erwartet „12 Würfelzucker“, bekommen „' + a.headline + '“';
    }],
    ['Open Food Facts erreichbar', async () => {
      const r = await fetch(`${OFF}/api/v2/product/5449000000996.json?fields=code`, { cache: 'no-store' });
      return r.ok || 'HTTP ' + r.status;
    }],
    ['Lokaler Speicher (Regal-Liste)', async () => { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; }],
  ];
  async function runDiag() {
    const ul = $('diaglist');
    ul.innerHTML = CHECKS.map(([t]) => `<li><b>${esc(t)}</b>prüfe …</li>`).join('');
    $('diagdlg').showModal();
    await Promise.all(CHECKS.map(async ([t, fn], i) => {
      let r;
      try { r = await fn(); } catch (e) { r = e.message || String(e); }
      const li = ul.children[i];
      li.dataset.ok = r === true ? '1' : '0';
      li.innerHTML = `<b>${esc(t)}</b>${r === true ? 'in Ordnung' : esc(r)}`;
    }));
  }
  $('diag').addEventListener('click', runDiag);
}
