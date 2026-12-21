# Architektur (Prototyp)

## Datenfluss

```
Kamera (getUserMedia)
   │  alle ~90 ms ein Bild, max. 1280 px
   ▼
scan-worker.js  ── zxing-wasm ──►  [{text: EAN, x, y, w, h}, …]   (bis 12 pro Bild)
   │
   ▼
app.js: anchors (EAN → Position, geglättet)  ──►  Overlay-Karten (Position folgt dem Barcode)
   │
   ▼
lookup(EAN) ── Cache (localStorage, 7 Tage) ── sonst ──► Open Food Facts API v2
   │
   ▼
facts.js: analyse(produkt)  ──►  {headline, sub, tone, severity, rank, facts[], basis[]}
   │
   ▼
Karte + Detailansicht + Regal-Liste (sortiert nach rank)
```

## Die drei Schichten

| Schicht | Datei | Regel |
|---|---|---|
| **Erkennen** | `scan-worker.js` | Kennt nur Bilder und Barcodes. Austauschbar, z. B. später durch VisionKit oder KI-Packungserkennung |
| **Wissen** | `facts.js` | Reine Funktion ohne DOM und ohne Netz. Hier liegt die ganze inhaltliche Logik, deshalb ist sie am besten getestet. Lässt sich 1:1 in eine native App übertragen |
| **Zeigen** | `app.js`, `style.css` | Kamera, Platzierung, Dialoge. Behandelt Fremddaten nur als Text |

Neue Datenquellen (z. B. Open Prices) kommen als eigene `lookup`-Funktion dazu und liefern Felder an `analyse()`. Die Anzeige rechnet nie selbst.

## Was wir vom Crypto-Repo übernommen haben – und was nicht

| Übernommen (klein) | Bewusst weggelassen (zu schwer für einen Prototyp) |
|---|---|
| **Eine Orientierungsdatei** (`CLAUDE.md`) statt verstreuter Hinweise | Agent-Council, Handoffs, Work Packages |
| **Entscheidungsnotizen** (`decisions/JJJJ-MM-TT_thema.md`): Kontext, Entscheidung, Folgen | Nummerierte ADR-Registry mit Index |
| **Ideen-Eingang mit Status** (wie „Strategy Inbox“): erst sammeln, dann bauen | Mehrstufige Freigabe Inbox → Review → Dev → Staging → Gate → Prod |
| **Fail-closed-Regel**, übersetzt: ohne Daten keine Aussage | Branch-Leiter `dev` → `main` → `prod` (hier reicht `main` = live) |
| **CI mit Tests bei jedem Push**, Pfade einfach gehalten | Self-hosted Runner, Prod-Gate-Workflow |
| **Read-only-Selbstprüfung** (wie `bot_status_observer`): Selbsttest-Dialog in der App | systemd, Status-Exporte, Memory-Logs |

**Wann aufrüsten?** Sobald andere Leute die App regelmäßig nutzen: dann einen Branch `dev` mit eigener Vorschau einführen, sodass `main` stabil bleibt.

## Selbsttests – drei Ebenen

| Ebene | Was | Wo | Dauer |
|---|---|---|---|
| 1. Fakten-Engine | 12 Tests: Wahrheitsregel, Rechnungen, Grenzfälle, echte Produkte als Regression | `npm test`, CI | < 1 s |
| 2. App im Browser | Fake-Kamera mit Regalbild (3 Barcodes), OFF aus Fixtures: Erkennung, Karten, Abzeichen, Liste, Selbsttest, keine JS-Fehler | `npm run test:e2e`, CI | ~15 s |
| 3. Gerät im Laden | Selbsttest-Dialog: https, Kamera, Scanner, Fakten-Engine, OFF erreichbar, Speicher | Startseite → Selbsttest | ~2 s |

Nicht automatisch testbar: echtes Licht, Bewegungsunschärfe, Spiegelungen. Dafür gibt es den Ladentest. Auffälligkeiten von dort kommen als Fixture oder Testfall zurück ins Repo.
