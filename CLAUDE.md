# Supermarkt-Scanner – Repo-Kontext

**Das hier ist ein Prototyp.** Ziel ist, im echten Supermarkt schnell zu lernen, ob die Idee trägt. Kein Produktionssystem. Im Zweifel gilt: einfach statt vollständig, und lieber testen als planen.

## Was die App ist

Mobile Web-App (Deutsch) für das iPhone. Man schwenkt die Kamera übers Regal, die App erkennt die EAN-Barcodes und blendet über jedem Produkt eine große, provokante, aber **wahre** Aussage ein. Die Daten kommen live von Open Food Facts.

- Live: https://optinobel.github.io/supermarkt-scanner/ (GitHub Pages, Branch `main`, Ordner `/`)
- Kein Build-Schritt. Was in `main` liegt, ist 1–2 Minuten nach dem Push live.

## Struktur

| Datei | Rolle |
|---|---|
| `index.html`, `style.css` | Oberfläche (Startseite, Scanner, Dialoge) |
| `app.js` | Kamera, Scan-Schleife, Overlay-Platzierung, Open-Food-Facts-Abruf + Cache, Regal-Liste, Selbsttest |
| `facts.js` | **Fakten-Engine**: OFF-Produkt → Aussagen, Kennzahlen (`kpi`) und Tab-Ansichten (`views`: Ampel, Zucker, Zusatzstoffe). Reine Funktion `analyse(product)`, kein DOM, kein Netz |
| `glossar.js` | **Lexikon**: Erklärung, Risiko, Einordnung und Quelle je Begriff; ordnet Befunde und E-Nummern den Einträgen zu |
| `ki.js` | **Packungserkennung per KI** (optional): Anfrage an Claude, strenger Abgleich mit OFF (`abgleich`, reine Funktion), Suche, Fehlertexte |
| `scan-worker.js` + `vendor/` | Barcode-Erkennung (zxing-wasm 3.1.8) im Web Worker; `vendor/anthropic-sdk.js` (1.24.0) wird erst beim ersten KI-Foto geladen |
| `sw.js`, `manifest.webmanifest` | Offline-Hülle, Home-Bildschirm |
| `tests/` | Selbsttests (siehe unten), `fixtures/` = echte OFF-Antworten |
| `docs/IDEEN.md` | Ideen-Eingang mit Status |
| `docs/ARCHITEKTUR.md` | Aufbau, Datenfluss, Erweiterungspunkte |
| `decisions/` | Kurze Entscheidungsnotizen (warum etwas so ist) |

## Grundregeln (verbindlich)

1. **Wahrheitsregel:** Jede Aussage auf einer Karte wird aus vorhandenen OFF-Daten berechnet. Fehlt ein Wert, gibt es keine Aussage. Annahmen stehen im Text („1 Stück ≈ 3 g“). Neue Aussagen kommen nur mit Test in `tests/facts.test.js` hinzu. → `decisions/2026-12-21_wahrheitsregel.md`
   Das gilt auch fürs Lexikon: jeder Eintrag mit Quelle und fairer Einordnung („Wie schlimm ist das wirklich?“). Neue Befunde brauchen einen Eintrag, ein Test prüft das.
   Die KI liefert **nie** Aussagen oder Nährwerte, nur Marke, Name, Menge und Position. Ist der OFF-Treffer nicht eindeutig, fragt die App nach. → `decisions/2026-12-22_ki-packungserkennung.md`
2. **Gute Produkte werden grün gezeigt.** Provokant heißt nicht einseitig.
3. **Fremddaten sind Text, nie HTML.** Alles aus OFF und von der KI geht durch `esc()` bzw. `textContent`.
4. **Keine Konten, kein Tracking, keine Bilder ohne Antippen.** An OFF gehen nur Barcode-Nummer oder Suchwörter. Ein Foto geht nur an Anthropic, nur wenn der Nutzer die KI eingerichtet hat und den Knopf antippt, und nur der sichtbare Ausschnitt.
   Der API-Schlüssel gehört dem Nutzer und liegt nur in seinem Browser. **Nie einen Schlüssel ins Repo legen**, die Seite ist öffentlich.
5. **Keine Pakete im Browser-Code.** Bibliotheken liegen fest versioniert in `vendor/`. npm ist nur für Tests da.

## Selbsttests

```bash
npm test            # Fakten-Engine + KI-Abgleich, ~0,1 s, ohne Abhängigkeiten
npm install && npx playwright install chromium
npm run test:e2e    # App im Browser: Fake-Kamera zeigt Regal mit 3 Barcodes, OFF aus Fixtures
```

- Beide laufen bei jedem Push in GitHub Actions (`.github/workflows/tests.yml`).
- **In der App:** Startseite → „Selbsttest“ prüft auf dem Gerät https, Kamera, Scanner, Fakten-Engine, Erreichbarkeit von OFF und Speicher. Das ist der erste Schritt, wenn im Laden etwas nicht geht.

## Arbeitsweise

- Neue Idee → Zeile in `docs/IDEEN.md` (Status `idee`).
- Umsetzen → kleiner Commit auf `main`, Tests grün, live auf dem iPhone prüfen → Status `live`.
- Entscheidung mit Tragweite (z. B. native App, neue Datenquelle, KI-Erkennung) → eine Notiz in `decisions/`.
- Bei jeder Änderung `VERSION` in `app.js` und den Cache-Namen in `sw.js` und die `?v=` in `index.html` gemeinsam hochzählen (Test prüft das). Die Version steht oben auf der Startseite.
- Sprache in App und Doku: Deutsch.
