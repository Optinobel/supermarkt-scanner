// Lexikon: erklärt die Fachbegriffe der App. Nur Daten und reine Funktionen, kein DOM.
// Regel wie in facts.js: nichts behaupten, was die Quelle nicht hergibt. Deshalb hat jeder Eintrag
// neben "warum" (weshalb es ein Thema ist) auch "ruhig" (was man fairerweise dazusagen muss).
'use strict';

const LMIV = ['EU-Verordnung 1169/2011 (LMIV)', 'https://eur-lex.europa.eu/eli/reg/2011/1169/oj'];
const ZUSATZ_VO = ['EU-Verordnung 1333/2008 (Zusatzstoffe)', 'https://eur-lex.europa.eu/eli/reg/2008/1333/oj'];
const WHO_DIET = ['WHO: Healthy diet', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'];
const UK_AMPEL = ['Britische Regierung: Front-of-Pack-Leitfaden', 'https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf'];

const GLOSSAR = [
  // ---------- Nährwerte ----------
  { id: 'zucker', g: 'Nährwerte', t: 'Zucker und Würfelzucker',
    was: 'Die App rechnet den Zucker der ganzen Packung in Würfel um (1 Stück ≈ 3 g). Gezählt wird der Gesamtzucker, also auch natürlicher Zucker aus Milch oder Obst.',
    warum: 'Zu viel freier Zucker begünstigt Übergewicht und Karies. Die WHO empfiehlt, weniger als 10 % der Energie aus freiem Zucker zu beziehen. Das sind etwa 50 g am Tag, besser wären unter 25 g.',
    ruhig: 'Die Empfehlung gilt für freien Zucker: zugesetzten Zucker, Honig, Sirup und Saft. Milchzucker im Naturjoghurt oder Zucker im ganzen Apfel zählen nicht dazu. Und kaum jemand isst jede Packung allein an einem Tag.',
    q: [WHO_DIET] },
  { id: 'salz', g: 'Nährwerte', t: 'Salz',
    was: 'Die Prozentzahl vergleicht das Salz der ganzen Packung mit der WHO-Empfehlung: weniger als 5 g am Tag, etwa ein Teelöffel.',
    warum: 'Zu viel Salz kann den Blutdruck erhöhen. Hoher Blutdruck ist ein wichtiger Risikofaktor für Herzinfarkt und Schlaganfall.',
    ruhig: 'Salz ist lebensnotwendig, es kommt auf die Menge an. Entscheidend ist der ganze Tag, nicht ein einzelnes Produkt.',
    q: [WHO_DIET] },
  { id: 'gesfett', g: 'Nährwerte', t: 'Gesättigte Fettsäuren',
    was: 'Eine Fettart, die vor allem in Butter, Käse, Wurst, Kokos- und Palmfett steckt. Verglichen wird mit der EU-Referenzmenge von 20 g am Tag.',
    warum: 'Viel gesättigtes Fett erhöht das LDL-Cholesterin und damit das Risiko für Herz-Kreislauf-Krankheiten. Die WHO rät zu höchstens 10 % der Energie.',
    ruhig: 'Die 20 g sind ein Orientierungswert für einen durchschnittlichen Erwachsenen, keine Gefahrengrenze. Günstig ist, gesättigte durch ungesättigte Fette zu ersetzen, etwa aus Raps- oder Olivenöl und Nüssen.',
    q: [WHO_DIET, LMIV] },
  { id: 'fett', g: 'Nährwerte', t: 'Fett',
    was: 'Der gesamte Fettgehalt, also gesättigte und ungesättigte Fette zusammen.',
    warum: 'Fett liefert mit 9 kcal pro Gramm mehr als doppelt so viel Energie wie Zucker oder Eiweiß.',
    ruhig: 'Fett ist lebenswichtig, und die Art zählt mehr als die Menge. Nüsse und Olivenöl sind in der Ampel rot und trotzdem empfehlenswert.',
    q: [WHO_DIET, UK_AMPEL] },
  { id: 'kcal', g: 'Nährwerte', t: 'Kalorien (kcal) und Joggen',
    was: 'kcal messen den Energiegehalt. Die EU-Referenz für einen durchschnittlichen Erwachsenen sind 2.000 kcal am Tag. „Min. Joggen“ rechnet grob mit 10 kcal pro Minute (70 kg, 8 km/h).',
    warum: 'Wer dauerhaft mehr Energie aufnimmt als verbraucht, nimmt zu.',
    ruhig: 'Der Bedarf hängt von Alter, Größe und Bewegung ab. Der Körper verbraucht auch in Ruhe Energie, man muss Essen also nicht „abjoggen“. Die Zahl soll nur ein Gefühl für die Menge geben.',
    q: [LMIV] },

  // ---------- Bewertungen ----------
  { id: 'nutri', g: 'Bewertungen', t: 'Nutri-Score',
    was: 'Eine Skala von A (günstig) bis E (ungünstig), berechnet pro 100 g oder 100 ml. Zucker, Salz, gesättigtes Fett und Energie verschlechtern den Wert. Ballaststoffe, Eiweiß, Obst und Gemüse verbessern ihn.',
    warum: 'D und E zeigen: Im Vergleich zu ähnlichen Produkten ist die Nährwertbilanz ungünstig.',
    ruhig: 'E heißt nicht giftig oder verboten, nur: besser seltener und in kleinen Mengen. Sinnvoll ist der Vergleich innerhalb einer Produktgruppe, also Joghurt mit Joghurt. Zusatzstoffe und Verarbeitung fließen kaum ein. Die App zeigt den Wert aus Open Food Facts, er kann vom Aufdruck abweichen.',
    q: [['Verbraucherzentrale: Nutri-Score', 'https://www.verbraucherzentrale.de/wissen/lebensmittel/kennzeichnung-und-inhaltsstoffe/nutriscore-das-bedeutet-die-kennzeichnung-76209']] },
  { id: 'nova', g: 'Bewertungen', t: 'NOVA und „hochverarbeitet“',
    was: 'NOVA teilt Lebensmittel nach Verarbeitung ein: 1 unverarbeitet, 2 Zutaten wie Öl und Zucker, 3 verarbeitet wie Käse oder Brot, 4 hochverarbeitet. Gruppe 4 enthält oft Zutaten, die man zu Hause nicht hat, etwa Aromen, Emulgatoren oder Süßstoffe.',
    warum: 'Eine große Auswertung im BMJ (2024) fand Zusammenhänge zwischen vielen hochverarbeiteten Lebensmitteln und 32 gesundheitlichen Problemen, darunter Herzkrankheiten und Diabetes. In einem kontrollierten Versuch mit 20 Personen aßen die Teilnehmenden damit rund 500 kcal mehr am Tag.',
    ruhig: 'Die meisten Studien zeigen Zusammenhänge, keine bewiesene Ursache, und die Belege sind unterschiedlich stark. Die Gruppe ist zudem sehr breit: Auch manches Vollkornbrot aus der Packung fällt darunter.',
    q: [['BMJ 2024: Übersichtsarbeit', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10899807'], ['Hall 2019: Versuch mit 20 Personen', 'https://pubmed.ncbi.nlm.nih.gov/31105044/']] },
  { id: 'ampel', g: 'Bewertungen', t: 'Ampel (britisches Schema)',
    was: 'Grün, Gelb und Rot zeigen, ob Fett, gesättigtes Fett, Zucker und Salz pro 100 g niedrig, mittel oder hoch sind. Für Getränke gelten strengere Grenzen.',
    warum: 'Mehrmals Rot heißt: Von diesen Nährstoffen steckt viel drin. Lieber seltener oder weniger davon essen.',
    ruhig: 'Die Ampel ist in Großbritannien freiwillig, in Deutschland gibt es sie offiziell nicht. Sie bewertet 100 g, nicht deine Portion: Senf ist beim Salz rot, obwohl man nur einen Klecks isst.',
    q: [UK_AMPEL] },

  // ---------- Zutaten ----------
  { id: 'palmoel', g: 'Zutaten', t: 'Palmöl',
    was: 'Ein günstiges, festes Pflanzenfett aus der Ölpalme. Es macht Aufstriche cremig und Gebäck haltbar.',
    warum: 'Es besteht etwa zur Hälfte aus gesättigten Fettsäuren. Beim starken Erhitzen in der Raffination können Schadstoffe entstehen (3-MCPD- und Glycidyl-Fettsäureester). Glycidylester stuft die EU-Behörde EFSA als erbgutschädigend und krebserregend ein. Für den Anbau wird außerdem Regenwald gerodet.',
    ruhig: 'Die Schadstoffe kommen auch in anderen raffinierten Ölen vor, und die EU begrenzt sie. Ob ein bestimmtes Produkt belastet ist, kann die App nicht erkennen.',
    q: [['EFSA: Schadstoffe in Pflanzenölen', 'https://www.efsa.europa.eu/en/press/news/160503a'], ['BfR: Fragen und Antworten', 'https://www.bfr.bund.de/fragen-und-antworten/thema/fragen-und-antworten-zur-kontamination-von-lebensmitteln-mit-3-mcpd-2-mcpd-und-glycidyl-fettsaeureestern/']] },

  // ---------- Zusatzstoffe ----------
  { id: 'enummer', g: 'Zusatzstoffe', t: 'Zusatzstoffe und E-Nummern',
    was: 'Zusatzstoffe machen haltbar, färben, süßen oder verdicken. Die E-Nummer heißt: Der Stoff ist EU-weit geregelt und wurde auf Sicherheit geprüft.',
    warum: 'Viele Zusatzstoffe sind ein Hinweis auf starke Verarbeitung. Einige wenige stehen wegen möglicher Risiken in der Kritik. Nur diese markiert die App rot.',
    ruhig: 'Eine E-Nummer allein ist kein Warnsignal. E300 ist Vitamin C, E330 Citronensäure, E322 Lecithin. Auch die reine Anzahl sagt nichts über eine Gefahr.',
    q: [ZUSATZ_VO] },
  { id: 'nitrit', g: 'Zusatzstoffe', t: 'Nitrit und Nitrat (E249–E252)',
    was: 'Pökelstoffe für Wurst, Schinken und Speck. Sie halten das Fleisch rosa und hemmen gefährliche Bakterien.',
    warum: 'Aus Nitrit können Nitrosamine entstehen, von denen mehrere krebserregend sind. Die WHO-Krebsforscher (IARC) stufen verarbeitetes Fleisch als krebserregend ein: Pro 50 g täglich steigt das relative Darmkrebsrisiko um etwa 18 %.',
    ruhig: 'Die Einstufung sagt, wie sicher der Beleg ist, nicht wie groß die Gefahr ist. 18 % ist ein relativer Anstieg eines eher kleinen Grundrisikos. Ab und zu eine Scheibe Schinken ist etwas anderes als täglich Wurst.',
    q: [['IARC: Fragen und Antworten zu Fleisch', 'https://www.iarc.who.int/wp-content/uploads/2018/11/Monographs-QA_Vol114.pdf'], ['BfR zu Nitrosaminen (2023)', 'https://www.bfr.bund.de/cm/343/nitrosamine-in-lebensmitteln-efsa-veroeffentlicht-neue-stellungnahme-zu-gesundheitlichen-risiken.pdf']] },
  { id: 'azo', g: 'Zusatzstoffe', t: 'Farbstoffe mit Warnhinweis',
    was: 'Sechs künstliche Farbstoffe für Süßigkeiten und Getränke: E102, E104, E110, E122, E124 und E129.',
    warum: 'Auf der Packung muss stehen: „Kann Aktivität und Aufmerksamkeit bei Kindern beeinträchtigen“. Anlass war eine britische Studie von 2007.',
    ruhig: 'Die EFSA hielt diese Studie nicht für eindeutig genug, um einen Zusammenhang zu belegen. Der Hinweis ist eine Vorsichtsmaßnahme. Die Farbstoffe haben keinen Nutzen für die Ernährung, man kann sie leicht meiden.',
    q: [['LGL Bayern: Azofarbstoffe', 'https://www.lgl.bayern.de/lebensmittel/warengruppen/wc_57_zusatzstoffe/et_azofarbstoffe.htm'], ZUSATZ_VO] },
  { id: 'aspartam', g: 'Zusatzstoffe', t: 'Aspartam (E951)',
    was: 'Ein Süßstoff, rund 200-mal so süß wie Zucker. Häufig in Light- und Zero-Getränken.',
    warum: 'Die IARC stufte Aspartam 2023 als „möglicherweise krebserregend“ ein (Gruppe 2B). Das heißt: Es gibt begrenzte Hinweise, keinen Nachweis. Für Menschen mit der Stoffwechselkrankheit Phenylketonurie ist es gefährlich, deshalb steht der Hinweis auf der Packung.',
    ruhig: 'Der zuständige WHO-Fachausschuss (JECFA) ließ die zulässige Tagesmenge 2023 unverändert bei 40 mg pro kg Körpergewicht. Ein Erwachsener mit 70 kg müsste mehr als 9 bis 14 Dosen am Tag trinken, um sie zu überschreiten.',
    q: [['WHO: Bewertung von Aspartam 2023', 'https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released']] },
  { id: 'suessstoff', g: 'Zusatzstoffe', t: 'Süßstoffe',
    was: 'Süßen fast ohne Kalorien, zum Beispiel Acesulfam K (E950), Cyclamat (E952), Saccharin (E954), Sucralose (E955) und Stevia (E960).',
    warum: 'Die WHO rät seit 2023 davon ab, damit das Gewicht zu steuern: Ein langfristiger Nutzen ist nicht belegt, und Beobachtungsstudien deuten auf mögliche Nachteile hin, etwa mehr Typ-2-Diabetes.',
    ruhig: 'Das ist eine bedingte Empfehlung bei unsicherer Datenlage und keine Aussage zur Giftigkeit. Für Menschen mit Diabetes gilt sie nicht. Als Ersatz für viel Zucker können Süßstoffe Kalorien sparen.',
    q: [['WHO: Leitlinie zu Süßstoffen 2023', 'https://www.who.int/news/item/15-05-2023-who-advises-not-to-use-non-sugar-sweeteners-for-weight-control-in-newly-released-guideline']] },
  { id: 'zuckeralkohol', g: 'Zusatzstoffe', t: 'Zuckeralkohole',
    was: 'Süßungsmittel mit weniger Kalorien als Zucker, etwa Sorbit (E420), Maltit (E965) und Xylit (E967). Häufig in zuckerfreien Bonbons und Kaugummi.',
    warum: 'Größere Mengen können Blähungen und Durchfall auslösen. Ab 10 % Anteil muss auf der Packung stehen: „kann bei übermäßigem Verzehr abführend wirken“.',
    ruhig: 'In kleinen Mengen meist gut verträglich. Achtung bei Haustieren: Xylit ist für Hunde giftig.',
    q: [LMIV] },
  { id: 'glutamat', g: 'Zusatzstoffe', t: 'Glutamat (E620–E625)',
    was: 'Geschmacksverstärker mit herzhaftem „Umami“-Geschmack, oft in Chips, Fertigsuppen und Würzmischungen. Glutamat kommt auch natürlich in Tomaten und Parmesan vor.',
    warum: 'Die EFSA legte 2017 eine zulässige Tagesmenge von 30 mg pro kg Körpergewicht fest. Wer viele solcher Produkte isst, kann darüberliegen, vor allem Kinder. Sehr hohe Mengen werden mit Kopfschmerzen in Verbindung gebracht.',
    ruhig: 'Die Menge steht nicht auf der Packung. Die App weiß also nur, dass Glutamat drin ist, nicht wie viel.',
    q: [['EFSA: Glutamate in Lebensmitteln', 'https://www.efsa.europa.eu/en/press/news/170712']] },
  { id: 'phosphat', g: 'Zusatzstoffe', t: 'Phosphate (E338–E343, E450–E452)',
    was: 'Säuern, binden Wasser oder halten Pulver rieselfähig. Häufig in Cola, Schmelzkäse, Wurst und Backpulver.',
    warum: 'Die EFSA schätzte 2019, dass vor allem Kinder die zulässige Tagesmenge von 40 mg Phosphor pro kg Körpergewicht überschreiten können. Zu viel Phosphat belastet die Nieren.',
    ruhig: 'Phosphor ist lebensnotwendig und steckt auch natürlich in vielen Lebensmitteln. Besonders aufpassen müssen Menschen mit Nierenkrankheiten.',
    q: [['EFSA: Bewertung von Phosphaten', 'https://www.efsa.europa.eu/en/press/news/190612']] },
  { id: 'karamell', g: 'Zusatzstoffe', t: 'Zuckerkulör (E150a–E150d)',
    was: 'Brauner Farbstoff aus erhitztem Zucker, typisch für Cola, Soßen und Malzbier.',
    warum: 'Bei der Herstellung von E150c und E150d kann der Stoff 4-MEI entstehen, der in Tierversuchen mit Krebs in Verbindung gebracht wurde.',
    ruhig: 'Die EFSA sah 2011 bei den üblichen Mengen keinen Grund zur Sorge. Für 4-MEI gelten Höchstwerte. Die App markiert E150d deshalb nicht rot.',
    q: [['EFSA: Bewertung von Zuckerkulör', 'https://www.efsa.europa.eu/en/press/news/ans110308']] },
  { id: 'titandioxid', g: 'Zusatzstoffe', t: 'Titandioxid (E171)',
    was: 'Weißes Pigment, früher in Kaugummi, Dragees und Überzügen.',
    warum: 'Die EFSA konnte 2021 nicht ausschließen, dass es das Erbgut schädigt. Seit 2022 ist es in der EU als Lebensmittelzusatz verboten.',
    ruhig: 'Zeigt die App E171 an, ist der Datensatz vermutlich veraltet oder stammt aus einem Land außerhalb der EU. Schau auf die Packung.',
    q: [['BfR: Titandioxid', 'https://www.bfr.bund.de/cm/343/neubewertung-von-titandioxid-bfr-zieht-aehnliche-schluesse-wie-die-europaeische-behoerde-fuer-lebensmittelsicherheit.pdf']] },
  { id: 'sulfit', g: 'Zusatzstoffe', t: 'Sulfite und Schwefel (E220–E228)',
    was: 'Konservieren und verhindern, dass Trockenobst, Wein oder Kartoffelprodukte braun werden.',
    warum: 'Empfindliche Menschen, vor allem mit Asthma, können mit Atemnot oder Kopfschmerzen reagieren. Ab 10 mg pro kg oder Liter müssen Sulfite wie ein Allergen gekennzeichnet sein.',
    ruhig: 'Die meisten Menschen vertragen die üblichen Mengen ohne Beschwerden.',
    q: [LMIV] },
];

const termById = id => GLOSSAR.find(x => x.id === id) || null;

// Welcher Eintrag erklärt welchen Befund aus facts.js? (Test: jeder Befund hat eine Erklärung)
const TITLE_TERMS = [
  [/Würfelzucker|Zucker$/, 'zucker'], [/Salz/, 'salz'], [/Joggen/, 'kcal'], [/ges\. Fett/, 'gesfett'],
  [/^Hochverarbeitet|^Unverarbeitet/, 'nova'], [/Zusatzstoff/, 'enummer'], [/Palmöl/, 'palmoel'], [/^Nutri-Score/, 'nutri'],
];
const termForTitle = title => TITLE_TERMS.find(([re]) => re.test(title))?.[1] || null;

// Welcher Eintrag erklärt welche E-Nummer? Ohne besonderen Eintrag gilt der allgemeine.
function termForAdditive(e) {
  const n = +(/^e(\d+)/i.exec(e)?.[1] || 0);
  const within = (a, b) => n >= a && n <= b;
  if ([102, 104, 110, 122, 124, 129].includes(n)) return 'azo';
  if (n === 150) return 'karamell';
  if (n === 171) return 'titandioxid';
  if (within(220, 228)) return 'sulfit';
  if (within(249, 252)) return 'nitrit';
  if (within(338, 343) || within(450, 452)) return 'phosphat';
  if (within(620, 625)) return 'glutamat';
  if (n === 951) return 'aspartam';
  if ([950, 952, 954, 955, 957, 959, 960, 961, 962, 969].includes(n)) return 'suessstoff';
  if ([420, 421, 953, 965, 966, 967, 968].includes(n)) return 'zuckeralkohol';
  return 'enummer';
}

if (typeof module !== 'undefined') module.exports = { GLOSSAR, termById, termForTitle, termForAdditive };
