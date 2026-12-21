// Fakten-Engine: macht aus Open-Food-Facts-Daten provokante, aber WAHRE Aussagen.
// Regel: Jede Aussage wird nur aus vorhandenen Daten berechnet. Fehlt ein Wert,
// gibt es keine Aussage dazu. Annahmen (z. B. 3 g pro Würfelzucker) stehen im Text.
'use strict';

const REF = {
  sugarWHO: 50,     // WHO: freier Zucker < 10 % der Energie ≈ 50 g/Tag
  saltWHO: 5,       // WHO: < 5 g Salz pro Tag
  kcalRI: 2000,     // EU-Referenzmenge (LMIV Anhang XIII)
  satFatRI: 20,     // EU-Referenzmenge gesättigte Fettsäuren
  cube: 3,          // g Zucker pro Stück Würfelzucker (Richtwert)
  joggKcalMin: 10,  // ca. 70 kg, 8 km/h
};

// Auffällige Zusatzstoffe mit überprüfbarer Einordnung
const NOTABLE = {
  e171: 'Titandioxid – in der EU seit 2022 als Lebensmittelzusatz verboten (Datensatz evtl. veraltet)',
  e951: 'Aspartam – von der IARC 2023 als „möglicherweise krebserregend“ (Gruppe 2B) eingestuft',
  e250: 'Natriumnitrit – Pökelstoff; Nitrit kann Nitrosamine bilden (EFSA-Bewertung 2023)',
  e249: 'Kaliumnitrit – Pökelstoff (EFSA-Bewertung 2023 zu Nitrosaminen)',
  e252: 'Kaliumnitrat – Pökelstoff',
  e150d: 'Ammoniumsulfit-Zuckerkulör – Farbstoff',
  e621: 'Mononatriumglutamat – Geschmacksverstärker',
  e950: 'Acesulfam K – Süßstoff',
  e955: 'Sucralose – Süßstoff',
  e954: 'Saccharin – Süßstoff',
  e102: 'Tartrazin – Azofarbstoff mit Warnhinweis-Pflicht',
  e110: 'Gelborange S – Azofarbstoff mit Warnhinweis-Pflicht',
  e129: 'Allurarot AC – Azofarbstoff mit Warnhinweis-Pflicht',
  e104: 'Chinolingelb – Farbstoff mit Warnhinweis-Pflicht',
  e122: 'Azorubin – Azofarbstoff mit Warnhinweis-Pflicht',
  e124: 'Cochenillerot A – Azofarbstoff mit Warnhinweis-Pflicht',
  e251: 'Natriumnitrat – Pökelstoff',
};

// Deutsche Namen gängiger Zusatzstoffe (Lebensmittelzusatzstoff-Verordnung / EU-Liste)
const ADDITIVE_NAMES = {
  e102: 'Tartrazin', e104: 'Chinolingelb', e110: 'Gelborange S', e122: 'Azorubin', e124: 'Cochenillerot A', e129: 'Allurarot AC', e251: 'Natriumnitrat',
  e100: 'Kurkumin', e101: 'Riboflavin', e120: 'Karmin', e150a: 'Zuckerkulör', e150c: 'Ammoniak-Zuckerkulör', e150d: 'Ammoniumsulfit-Zuckerkulör',
  e160a: 'Carotine', e160c: 'Paprikaextrakt', e162: 'Betanin (Rote-Bete-Rot)', e170: 'Calciumcarbonat', e171: 'Titandioxid',
  e200: 'Sorbinsäure', e202: 'Kaliumsorbat', e211: 'Natriumbenzoat', e220: 'Schwefeldioxid', e223: 'Natriummetabisulfit',
  e249: 'Kaliumnitrit', e250: 'Natriumnitrit', e252: 'Kaliumnitrat', e270: 'Milchsäure', e290: 'Kohlendioxid', e296: 'Äpfelsäure',
  e300: 'Ascorbinsäure (Vitamin C)', e301: 'Natriumascorbat', e306: 'Tocopherol (Vitamin E)', e322: 'Lecithine', e325: 'Natriumlactat',
  e330: 'Citronensäure', e331: 'Natriumcitrate', e332: 'Kaliumcitrate', e334: 'Weinsäure', e338: 'Phosphorsäure',
  e339: 'Natriumphosphate', e340: 'Kaliumphosphate', e341: 'Calciumphosphate', e401: 'Natriumalginat', e406: 'Agar-Agar',
  e407: 'Carrageen', e410: 'Johannisbrotkernmehl', e412: 'Guarkernmehl', e414: 'Gummi arabicum', e415: 'Xanthan',
  e420: 'Sorbit', e422: 'Glycerin', e440: 'Pektine', e450: 'Diphosphate', e451: 'Triphosphate', e452: 'Polyphosphate',
  e460: 'Cellulose', e466: 'Carboxymethylcellulose', e471: 'Mono- und Diglyceride von Speisefettsäuren',
  e500: 'Natriumcarbonate', e501: 'Kaliumcarbonate', e503: 'Ammoniumcarbonate', e509: 'Calciumchlorid',
  e575: 'Glucono-delta-Lacton', e621: 'Mononatriumglutamat', e627: 'Dinatriumguanylat', e631: 'Dinatriuminosinat',
  e635: 'Dinatrium-5′-ribonukleotid', e901: 'Bienenwachs', e903: 'Carnaubawachs', e904: 'Schellack', e920: 'L-Cystein',
  e941: 'Stickstoff', e950: 'Acesulfam K', e951: 'Aspartam', e952: 'Cyclamat', e954: 'Saccharin', e955: 'Sucralose',
  e960: 'Steviolglycoside', e965: 'Maltit', e967: 'Xylit', e1103: 'Invertase', e1422: 'Acetyliertes Distärkeadipat', e1442: 'Hydroxypropyldistärkephosphat',
};
const additiveName = id => ADDITIVE_NAMES[id] || ADDITIVE_NAMES[id.replace(/[a-z]+$/, '')] || ADDITIVE_NAMES[id.replace(/(\d)[ivx]+$/, '$1')] || null;

// Stoffe mit Warnhinweis-Pflicht, EU-Verbot oder IARC-/EFSA-Bewertung → Ansicht „Zusatzstoffe“ wird rot
const WARN = ['e171', 'e951', 'e249', 'e250', 'e252', 'e251', 'e102', 'e104', 'e110', 'e122', 'e124', 'e129'];

// Ampel nach dem britischen FSA-Schema (Front-of-Pack, g pro 100 g bzw. 100 ml).
// [niedrig bis einschließlich, hoch ab über]. Getränke haben eigene Grenzen.
const AMPEL = {
  food:  { fat: [3, 17.5], 'saturated-fat': [1.5, 5], sugars: [5, 22.5], salt: [0.3, 1.5] },
  drink: { fat: [1.5, 8.75], 'saturated-fat': [0.75, 2.5], sugars: [2.5, 11.25], salt: [0.3, 0.75] },
};
const AMPEL_LABEL = { fat: 'Fett', 'saturated-fat': 'Ges. Fett', sugars: 'Zucker', salt: 'Salz' };

const num = v => (v === undefined || v === null || v === '' || isNaN(+v)) ? null : +v;
const de = (v, d = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const r1 = v => de(v, v < 10 ? 1 : 0);

function packInfo(p) {
  const q = num(p.product_quantity);
  const unit = (p.product_quantity_unit || '').toLowerCase();
  if (!q || q <= 0 || q > 5000) return null;          // unplausibel → lieber pro 100 g
  if (unit && !['g', 'ml'].includes(unit)) return null;
  return { amount: q, unit: unit || 'g' };
}

function productName(p) {
  return p.product_name_de || p.product_name || p.generic_name_de || p.generic_name || 'Unbekanntes Produkt';
}

/**
 * @returns {{name, brand, image, severity, rank, tone, headline, sub, facts:[{score,title,text,tone}], basis:string[], kpi}}
 */
function analyse(p) {
  const n = p.nutriments || {};
  const pack = packInfo(p);
  const per = pack ? `eine Packung (${de(pack.amount)} ${pack.unit})` : '100 ' + (pack?.unit || 'g');
  const mult = pack ? pack.amount / 100 : 1;
  const facts = [];
  const basis = [];
  const add = (score, title, text, tone = 'bad') => facts.push({ score, title, text, tone });

  // Zucker
  const sug = num(n.sugars_100g);
  if (sug !== null) {
    basis.push(`Zucker ${r1(sug)} g/100 g`);
    const total = sug * mult;
    const cubes = total / REF.cube;
    if (sug >= 10 && cubes >= 2) {
      add((30 + total / REF.sugarWHO * 50 + sug / 2),
        `${de(Math.round(cubes))} Würfelzucker`,
        `stecken in ${pack ? 'dieser Packung' : '100 g'}: ${r1(total)} g Zucker (1 Stück ≈ ${REF.cube} g). ` +
        `Zum Vergleich: Die WHO rät zu höchstens ${REF.sugarWHO} g freiem Zucker am Tag.`);
    }
  }

  // Salz
  const salt = num(n.salt_100g);
  if (salt !== null) {
    basis.push(`Salz ${r1(salt)} g/100 g`);
    const total = salt * mult;
    const pct = total / REF.saltWHO * 100;
    if (salt >= 1.5 || pct >= 50) {
      add((25 + pct / 2 + salt * 5),
        `${de(Math.round(pct))} % Tages-Salz`,
        `${pack ? 'Eine Packung' : '100 g'} = ${r1(total)} g Salz. Die WHO empfiehlt weniger als ${REF.saltWHO} g pro Tag – für alles zusammen.`);
    }
  }

  // Energie
  const kcal = num(n['energy-kcal_100g']) ?? (num(n.energy_100g) !== null ? num(n.energy_100g) / 4.184 : null);
  if (kcal !== null) {
    basis.push(`${de(Math.round(kcal))} kcal/100 g`);
    if (pack) {
      const total = kcal * mult;
      const mins = total / REF.joggKcalMin;
      if (total >= 400) {
        add((20 + total / REF.kcalRI * 70),
          `${de(Math.round(mins / 5) * 5)} Min. Joggen`,
          `bräuchte man ungefähr, um die ganze Packung (${de(Math.round(total))} kcal = ${de(Math.round(total / REF.kcalRI * 100))} % des Tagesbedarfs) zu verbrennen. Grob geschätzt: 70 kg, 8 km/h ≈ ${REF.joggKcalMin} kcal/Min.`);
      }
    }
  }

  // Gesättigte Fette
  const sat = num(n['saturated-fat_100g']);
  if (sat !== null) {
    basis.push(`ges. Fett ${r1(sat)} g/100 g`);
    const total = sat * mult;
    const pct = total / REF.satFatRI * 100;
    if (sat >= 5) {
      add((20 + pct / 3 + sat),
        `${de(Math.round(pct))} % Tagesmenge ges. Fett`,
        `an gesättigten Fettsäuren in ${per}: ${r1(total)} g (EU-Referenzmenge: ${REF.satFatRI} g/Tag).`);
    }
  }

  // Verarbeitungsgrad
  const nova = num(p.nova_group);
  const ingN = num(p.ingredients_n);
  if (nova === 4) {
    add(55 + Math.min(20, (ingN || 0)), 'Hochverarbeitet',
      `NOVA-Gruppe 4 – die höchste Stufe der Lebensmittelverarbeitung${ingN ? `. ${de(ingN)} Zutaten auf der Liste` : ''}.`);
  }

  // Zusatzstoffe
  const adds = (p.additives_tags || []).map(t => t.replace(/^en:/, ''));
  const notable = adds.filter(a => NOTABLE[a]);
  if (adds.length >= 3 || notable.length) {
    add((25 + adds.length * 6 + notable.length * 10),
      `${de(adds.length)} Zusatzstoff${adds.length === 1 ? '' : 'e'}`,
      (notable.length ? notable.map(a => `${a.toUpperCase()}: ${NOTABLE[a]}`).join(' · ') + '. ' : '') +
      `Alle: ${adds.map(a => a.toUpperCase()).join(', ')}.`);
  }

  // Palmöl
  const ana = p.ingredients_analysis_tags || [];
  if (ana.includes('en:palm-oil')) add(48, 'Enthält Palmöl', 'Laut Zutatenliste ist Palmöl enthalten.');

  // Nutri-Score
  const ns = (p.nutriscore_grade || '').toLowerCase();
  if (/^[a-e]$/.test(ns)) basis.push(`Nutri-Score ${ns.toUpperCase()}`);
  if (ns === 'e') add(62, 'Nutri-Score E', 'Die schlechteste Stufe auf der Skala von A bis E.');
  if (ns === 'd') add(45, 'Nutri-Score D', 'Zweitschlechteste Stufe auf der Skala von A bis E.');

  // Positives – genauso wahr
  const good = [];
  if (ns === 'a') good.push(['Nutri-Score A', 'Die beste Stufe auf der Skala von A bis E.']);
  if (nova === 1) good.push(['Unverarbeitet', 'NOVA-Gruppe 1: unverarbeitet oder minimal verarbeitet.']);
  if (sug !== null && sug <= 2.5 && kcal !== null) good.push(['Kaum Zucker', `Nur ${r1(sug)} g Zucker pro 100 g.`]);
  if (adds.length === 0 && p.additives_tags) good.push(['Keine Zusatzstoffe', 'Laut Zutatenliste keine E-Nummern.']);
  good.forEach(([t, x]) => add(0, t, x, 'good'));

  const bad = facts.filter(f => f.tone === 'bad').sort((a, b) => b.score - a.score);
  const goodF = facts.filter(f => f.tone === 'good');
  // severity: stärkster Einzelbefund (für die Farbe); rank: Summe aller Befunde (für die Rangliste)
  const severity = bad.length ? Math.min(100, Math.round(bad[0].score)) : 0;
  const rank = Math.round(bad.reduce((s, f) => s + f.score, 0));
  let headline, sub, tone;
  if (bad.length && severity >= 30) {
    ({ title: headline, text: sub } = bad[0]);
    tone = severity >= 60 ? 'red' : 'orange';
  } else if (goodF.length) {
    ({ title: headline, text: sub } = goodF[0]);
    tone = 'green';
  } else if (basis.length) {
    headline = 'Unauffällig'; sub = 'Keine der geprüften Grenzwerte überschritten.'; tone = 'grey';
  } else {
    headline = 'Kaum Daten'; sub = 'Für dieses Produkt fehlen Nährwerte in Open Food Facts.'; tone = 'grey';
  }

  // ---------- Ansichten (Tabs) ----------
  const isDrink = pack?.unit === 'ml';
  const lim = AMPEL[isDrink ? 'drink' : 'food'];
  const lights = Object.keys(lim).map(k => {
    const v = num(n[k + '_100g']);
    const [lo, hi] = lim[k];
    return { key: k, label: AMPEL_LABEL[k], value: v, level: v === null ? null : v <= lo ? 'low' : v > hi ? 'high' : 'mid' };
  });
  const cnt = l => lights.filter(x => x.level === l).length;
  const known = lights.filter(x => x.level).length;
  const ampel = known === 0
    ? { headline: 'Keine Ampel', sub: 'Für dieses Produkt fehlen die Nährwerte.', tone: 'grey', lights }
    : {
      headline: cnt('high') ? `${cnt('high')}× Rot` : cnt('mid') ? `${cnt('mid')}× Gelb` : 'Alles grün',
      sub: `Ampel nach britischem FSA-Schema, je ${isDrink ? '100 ml' : '100 g'}${known < 4 ? ` (${4 - known} ${4 - known > 1 ? 'Werte fehlen' : 'Wert fehlt'})` : ''}.`,
      tone: cnt('high') ? 'red' : cnt('mid') ? 'orange' : 'green', lights,
    };

  let zucker;
  if (sug === null) zucker = { headline: 'Keine Angabe', sub: 'Zuckergehalt fehlt in Open Food Facts.', tone: 'grey', cubes: null };
  else {
    const total = sug * mult, cubes = total / REF.cube;
    const where = pack ? `in dieser Packung (${de(pack.amount)} ${pack.unit})` : `in 100 ${isDrink ? 'ml' : 'g'}`;
    const sl = lights.find(x => x.key === 'sugars').level;
    zucker = {
      headline: total === 0 ? 'Kein Zucker' : cubes < 1 ? 'Unter 1 Würfelzucker' : `${de(Math.round(cubes))} Würfelzucker`,
      sub: `${r1(total)} g Zucker ${where}. 1 Stück ≈ ${REF.cube} g.`,
      tone: sl === 'high' ? 'red' : sl === 'mid' ? 'orange' : 'green',
      cubes: Math.round(cubes),
    };
  }

  let zusatz;
  if (!Array.isArray(p.additives_tags)) zusatz = { headline: 'Keine Angabe', sub: 'Zutatenliste in Open Food Facts noch nicht ausgewertet.', tone: 'grey', items: [] };
  else {
    const items = adds.map(id => ({ e: id.toUpperCase(), name: additiveName(id), note: NOTABLE[id] || null, warn: WARN.includes(id) }));
    zusatz = {
      headline: items.length ? `${de(items.length)} Zusatzstoff${items.length === 1 ? '' : 'e'}` : 'Keine Zusatzstoffe',
      sub: items.length ? items.map(i => i.e).join(', ') : 'Laut Zutatenliste keine E-Nummern.',
      tone: items.some(i => i.warn) ? 'red' : items.length >= 3 || notable.length ? 'orange' : 'green',
      items,
    };
  }

  return {
    name: productName(p),
    brand: (p.brands || '').split(',')[0].trim(),
    image: p.image_front_small_url || p.image_small_url || '',
    severity, rank, tone, headline, sub,
    facts: [...bad, ...goodF],
    basis,
    views: { ampel, zucker, zusatz },
    kpi: {   // Kennzahlen für Steckbrief und Karte – jeweils null, wenn die Daten fehlen
      kcal100: kcal === null ? null : Math.round(kcal),
      kcalPack: kcal !== null && pack ? Math.round(kcal * mult) : null,
      pack: pack ? `${de(pack.amount)} ${pack.unit}` : null,
      per: pack?.unit === 'ml' ? '100 ml' : '100 g',
      nutri: /^[a-e]$/.test(ns) ? ns.toUpperCase() : null,
      nova: [1, 2, 3, 4].includes(nova) ? nova : null,
    },
  };
}

const OFF_FIELDS = [
  'code', 'product_name', 'product_name_de', 'generic_name', 'generic_name_de', 'brands',
  'product_quantity', 'product_quantity_unit', 'quantity', 'nutriments', 'nutriscore_grade',
  'nova_group', 'additives_tags', 'ingredients_n', 'ingredients_analysis_tags', 'image_front_small_url',
].join(',');

if (typeof module !== 'undefined') module.exports = { analyse, OFF_FIELDS, REF, AMPEL };
