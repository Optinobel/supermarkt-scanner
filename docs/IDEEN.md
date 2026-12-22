# Ideen-Eingang

Hier landet jede Idee zuerst. Status: `idee` → `geplant` → `live` (oder `verworfen` mit Grund).
**Prototyp-Filter:** Bevorzugt wird, was sich in einem Abend bauen und am nächsten Tag im Laden testen lässt.

Aufwand: S = wenige Stunden · M = 1–2 Tage · L = eine Woche oder mehr

## Aus dem Vorbild-Video (2026-12-21)

| # | Idee | Nutzen | Aufwand | Datenquelle / Wahrheit | Status |
|---|---|---|---|---|---|
| 1 | **Freeze-Knopf:** Bild anhalten, Karten bleiben stehen | Im Laden in Ruhe lesen, Screenshot machen | S | – | live (2026-12-21) |
| 2 | **kcal pro Packung groß** + kcal pro 100 g klein | Die eine Zahl, die jeder versteht | S | OFF `energy-kcal_100g` × Menge | live (2026-12-21) |
| 3 | **Nutri-Score-Skala A–E** mit hervorgehobenem Buchstaben | Bekanntes Bild, sofort lesbar | S | OFF `nutriscore_grade` | live (2026-12-21) |
| 4 | **Ansichten als Tabs:** Fazit / Ampel / Zuckerwürfel / Zusatzstoffe | Jede Person sucht etwas anderes | M | bestehende Fakten nach Thema | live (2026-12-21) |
| 5 | **Verarbeitungsgrad-Leiste** (NOVA 1–4) | „Hochverarbeitet“ wird anschaulich | S | OFF `nova_group` | live (2026-12-21) |
| 6 | **Preis pro kg** | Vergleich im Regal | M | Open Prices (OFF-Projekt), lückenhaft; alternativ Regaletikett per Texterkennung | idee |
| 7 | **„Packung erkannt (KI)“** ohne Barcode | Funktioniert auch, wenn der Barcode hinten ist | L | Claude liest die Packung, Werte aus OFF; bei Zweifel Auswahl. Eigener API-Schlüssel nötig | live (2026-12-22), Ladentest offen |
| 8 | **„Kinder-Werbung“-Hinweis** | Starker Aufhänger | M | Kein OFF-Feld. Nur mit klar definierter Regel, z. B. Kategorie Kinderprodukt **und** Nutri-Score D/E. Vorher eine Notiz in `decisions/` | idee |

## Weitere Ideen

| # | Idee | Nutzen | Aufwand | Datenquelle / Wahrheit | Status |
|---|---|---|---|---|---|
| 9 | **Bessere Alternative im selben Regal** („Nimm lieber …“) | Aus Provokation wird Hilfe | M | OFF-Suche nach gleicher Kategorie + besserem Nutri-Score | idee |
| 10 | **Teilen-Bild:** Karte als Bild für Social Media | Verbreitung | S | erzeugt aus der Karte | idee |
| 11 | **Vibration/Ton bei rotem Treffer** | Merkt man ohne hinzusehen | S | – (iOS: Ton ja, Vibration nein) | idee |
| 12 | **Zoom-Regler** für hohe Regalböden | Barcodes oben werden lesbar | S | Kamera-`zoom`, falls vom Gerät unterstützt | idee |

## Native iPhone-App

| # | Idee | Nutzen | Aufwand | Hinweis | Status |
|---|---|---|---|---|---|
| 13 | **Swift-App mit VisionKit `DataScannerViewController`** | Apples Scanner erkennt mehrere Barcodes **und** Text live, ist flüssiger, keine Kamera-Nachfragen von Safari | L | `facts.js` 1:1 nach Swift übertragen und dieselben Fixtures als Tests nutzen. Bauen: Mac mit Xcode oder Cloud-Build (GitHub Actions macOS). Verteilen: TestFlight, 99 $/Jahr Apple-Developer | idee |
| 14 | Zwischenschritt **Capacitor** (Web-App in iOS-Hülle + nativer Scanner) | Schneller als Swift, Code bleibt | M | Apple lehnt reine Web-Hüllen ab (Richtlinie 4.2), native Bausteine sind Pflicht | idee |

**Empfohlene Reihenfolge:** ~~1 → 2 → 3 → 5 → 4~~ (erledigt) → Ladentest → erst nach echten Ladentests über 13 entscheiden.

## Erledigt

| Idee | Status |
|---|---|
| Live-Overlay über mehreren Barcodes, Fakten-Engine, Regal-Rangliste | live (2026-12-21) |
| Rangliste nach Summe aller Befunde statt gedeckeltem Einzelwert | live (2026-12-21) |
| Selbsttest in der App + automatische Tests | live (2026-12-21) |
| Lexikon mit Erklärungen zu allen Fachbegriffen (Rückmeldung aus dem ersten iPhone-Test) | live (2026-12-21) |
| Fehler behoben: Licht ließ sich nicht mehr ausschalten (erster iPhone-Test) | live (2026-12-21) |
| Karten überlappen nicht mehr (kompakt ab 2 Karten, Platz über/unter/neben dem Barcode) | live (2026-12-21) |
