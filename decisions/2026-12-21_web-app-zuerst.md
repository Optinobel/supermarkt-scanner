# Entscheidung: Erst Web-App, native App später

**Datum:** 2026-12-21
**Kontext:** Ziel ist ein Prototyp, der schnell im Laden getestet wird. Eine native iOS-App braucht Mac/Cloud-Build, Apple-Konto und Prüfung durch Apple.
**Entscheidung:** Statische Web-App auf GitHub Pages, ohne Build-Schritt. Barcode-Erkennung über zxing-wasm (läuft auch in iOS Safari, das keinen `BarcodeDetector` hat), fest versioniert in `vendor/`.
**Folgen:** Kamera nur über https; Safari fragt ggf. öfter nach der Kamera. Die Fakten-Logik bleibt eine reine Funktion, damit sie sich später nach Swift übertragen lässt (siehe `docs/IDEEN.md` #13). Neu entscheiden nach den ersten Ladentests.
