# Supermarkt-Scanner

Mobile Web-App fürs iPhone: Kamera am Regal entlangführen. Jeder erkannte Barcode bekommt eine große Live-Einblendung direkt über dem Produkt, provokant, aber wahr. Beispiele: „75 Würfelzucker“, „212 % Tages-Fettlimit“, „Hochverarbeitet“. Die Daten kommen live von [Open Food Facts](https://world.openfoodfacts.org).

## Funktionen

- **Regal-Scan mit mehreren Barcodes gleichzeitig.** Bis zu 12 EAN/UPC-Codes pro Bild werden erkannt. Das läuft über `zxing-wasm` (WebAssembly) in einem Web Worker, deshalb auch in iOS Safari, wo die native `BarcodeDetector`-API fehlt.
- **AR-Einblendung:** Die Karten folgen dem Barcode im Kamerabild. Farbe je nach Befund: rot, orange, grün oder grau.
- **Fakten-Engine** (`facts.js`): Jede Aussage wird nur aus vorhandenen Daten berechnet, die Annahmen stehen im Text.
  - Zucker → Würfelzucker pro Packung (1 Stück ≈ 3 g), Vergleich mit der WHO-Grenze von 50 g
  - Salz → % der WHO-Tageshöchstmenge (5 g)
  - Kalorien → Minuten Joggen (ca. 10 kcal/Min., 70 kg, 8 km/h) und % von 2000 kcal
  - Gesättigte Fette → % der EU-Referenzmenge (20 g)
  - NOVA 4, Nutri-Score D/E, Palmöl, Zusatzstoffe mit Einordnung (z. B. Aspartam: IARC 2B)
  - Positives genauso: Nutri-Score A, unverarbeitet, kaum Zucker, keine Zusatzstoffe
- **„Dein Regal“:** Alle gescannten Produkte als Rangliste. Gewertet wird die Summe aller Befunde; das Produkt an der Spitze bekommt das Abzeichen „Auffälligstes im Regal“.
- Detailansicht mit allen Fakten, Datenbasis und Link zu Open Food Facts. Bei unbekannten Produkten gibt es einen Link zum Eintragen.
- **Steckbrief** in jeder Karte und Detailansicht: kcal pro Packung, Nutri-Score-Skala A–E, Verarbeitungs-Leiste (NOVA 1–4).
- **Tabs Fazit / Ampel / Zuckerwürfel / Zusatzstoffe:** Alle Karten schalten gemeinsam um, ebenso die Detailansicht.
  - *Ampel:* Fett, gesättigte Fette, Zucker und Salz nach dem britischen FSA-Schema, für Getränke mit eigenen Grenzen. Fehlende Werte werden genannt.
  - *Zuckerwürfel:* Würfel-Grafik für die ganze Packung.
  - *Zusatzstoffe:* E-Nummern mit deutschem Namen. Rot nur bei Stoffen mit Warnhinweis, Verbot oder IARC-/EFSA-Bewertung.
- **Lexikon „Begriffe erklärt“:** 20 Einträge mit Bedeutung, Risiko, Einordnung und Quelle. Erreichbar über die Startseite und über „Was heißt das?“ bei jedem Befund.
- **Freeze-Knopf:** Bild anhalten, die Karten bleiben stehen und lassen sich in Ruhe antippen.
- **Packungserkennung per KI (optional):** Liest Marke, Sorte und Menge von bis zu 4 Packungen pro Foto, auch ohne sichtbaren Barcode. Die Werte kommen trotzdem nur aus Open Food Facts; ist der Treffer nicht eindeutig, fragt die App nach. Braucht einen eigenen [API-Schlüssel von Anthropic](https://platform.claude.com/settings/keys), der nur im Browser gespeichert wird. Ein Foto geht nur beim Antippen raus.
- Barcode-Nummer per Hand eingeben, Taschenlampe (wo unterstützt), Bildschirm bleibt an (Wake Lock), Offline-Hülle per Service Worker, Antworten werden 7 Tage gecacht. Installierbar über „Zum Home-Bildschirm“.

## Starten

Die Kamera funktioniert nur über **https**. Es gibt keinen Build-Schritt, der Ordner wird einfach statisch ausgeliefert:

- **GitHub Pages:** Repo anlegen, Dateien pushen, unter *Settings → Pages* den Branch `main` wählen.
- **Netlify Drop:** Den Ordner auf <https://app.netlify.com/drop> ziehen.
- **Lokal testen:** `python3 -m http.server 8000` und dann `http://localhost:8000` aufrufen (localhost zählt als sicher).

## Für Entwickler

Grundregeln, Struktur und Arbeitsweise stehen in [`CLAUDE.md`](CLAUDE.md), Ideen in [`docs/IDEEN.md`](docs/IDEEN.md), der Aufbau in [`docs/ARCHITEKTUR.md`](docs/ARCHITEKTUR.md). Tests: `npm test` und `npm run test:e2e`. In der App gibt es auf der Startseite einen Selbsttest.

## Vorbilder und Recherche

| Repo | Was ich übernommen habe |
|---|---|
| [frontendnetwork/veganify](https://github.com/frontendnetwork/veganify) | Web-App mit EAN-Scan und Open Food Facts. Nutzt quagga2, das nur einen Code pro Bild liest. Deshalb hier zxing-wasm mit Mehrfach-Erkennung. |
| [rizzonicola/Yumi](https://github.com/rizzonicola/Yumi) | Open-Source-Alternative zu Yuka. Daher kommt die Idee, Zusatzstoffe nach Risikogruppen einzuordnen. |
| [Sec-ant/zxing-wasm](https://github.com/Sec-ant/zxing-wasm) | Barcode-Engine (MIT), Version 3.1.8, liegt lokal in `vendor/` |
| [anthropics/anthropic-sdk-typescript](https://github.com/anthropics/anthropic-sdk-typescript) | Offizielle Bibliothek für die KI-Schnittstelle (Apache-2.0), Version 1.24.0, gebündelt in `vendor/` |
| [krmax44/nutri.cam](https://github.com/krmax44/nutri.cam) | Minimaler Kamera-Scanner als Referenz |

## Daten

Open Food Facts, Lizenz ODbL, gepflegt von Freiwilligen. Bei Abweichungen gelten die Angaben auf der Packung. Ein Lizenzhinweis steht in jeder Detailansicht.
