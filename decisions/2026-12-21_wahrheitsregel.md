# Entscheidung: Wahrheitsregel für alle Aussagen

**Datum:** 2026-12-21
**Kontext:** Die App soll provozieren. Eine einzige falsche oder aufgeblasene Aussage zerstört aber die Glaubwürdigkeit und kann Hersteller zu Recht verärgern.
**Entscheidung:** Jede Aussage wird in `facts.js` aus vorhandenen Open-Food-Facts-Werten berechnet. Fehlt ein Wert, entfällt die Aussage. Annahmen und Bezugsgrößen stehen im Text (1 Würfelzucker ≈ 3 g, WHO 50 g Zucker / 5 g Salz, EU-Referenz 2000 kcal / 20 g gesättigte Fette, Joggen ≈ 10 kcal/Min.). Jede Karte zeigt ihre Datenbasis und verlinkt die Quelle.
**Folgen:** Neue Aussagen nur mit Testfall in `tests/facts.test.js`. Wertende Aussagen ohne OFF-Feld (z. B. „Kinder-Werbung“) brauchen vorher eine eigene Notiz mit der genauen Regel.
