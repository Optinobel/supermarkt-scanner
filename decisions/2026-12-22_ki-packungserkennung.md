# Entscheidung: Packungserkennung per KI

**Datum:** 2026-12-22
**Kontext:** Bei vielen Produkten ist der Barcode im Regal nicht zu sehen. Bisher galt: keine Bilder hochladen. Die KI-Erkennung braucht aber ein Foto. GitHub Pages ist öffentlich und hat keinen Server, der einen Schlüssel verstecken könnte.
**Entscheidung:**
- Der Nutzer trägt seinen eigenen Anthropic-Schlüssel ein. Er liegt nur im Browser-Speicher, die App ruft die Schnittstelle direkt auf.
- Ein Foto geht nur nach Antippen raus, nur der sichtbare Ausschnitt. Kein Dauerbetrieb.
- Die KI liest nur ab. Alle Werte und Aussagen kommen weiter aus Open Food Facts. Automatisch zugeordnet wird nur, wenn Marke, Sorte, Variante und (falls lesbar) Größe genau passen und das Produkt in AT, DE oder CH verkauft wird. Sonst wählt der Nutzer.
- Modell `claude-opus-5-6` mit niedrigem Denkaufwand, grob geschätzt 1 bis 4 US-Cent pro Foto. Lehnt es eine Anfrage ab, übernimmt serverseitig automatisch ein Ersatzmodell (`fallbacks`).
**Folgen:** Für andere Nutzer oder eine Veröffentlichung taugt das nicht: dann braucht es einen kleinen Server mit eigenem Schlüssel und Nutzungsgrenzen. Fotos können bei Anthropic bis zu 30 Tage gespeichert bleiben, das steht auch in der App. Anfragen an die OFF-Suche sind begrenzt, daher höchstens 4 Packungen pro Foto.
