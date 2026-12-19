# 👩‍🍳 Vaření u Jiřiny 3D

Česká cooking / time-management hra pro Android **ve 3D z pohledu kuchaře**. Rozhlížíš se po kuchyni tažením prstu, bereš suroviny do ruky, krájíš na prkénku, smažíš na plotně, pečeš v troubě, skládáš talíře, točíš pivo a kofolu a podáváš hostům přes výdejní okno.

**Stažení nejnovější verze:** https://github.com/Radimixx/vareni-u-jiriny/releases/latest/download/vareni-u-jiriny.apk

## Architektura

```
web/                         – samotná hra (JavaScript + three.js), sestavuje se esbuildem
├── src/katalog.js           – suroviny, recepty, nápoje, hosté, obchod, hlášky Jiřiny
├── src/engine.js            – čistá herní logika (ruka, stanice, talíře, výčep, hosté, ekonomika, postup)
├── src/svet.js              – 3D svět: kuchyně, jídelna, postavičky, ruce, částice, kamera, raycast
├── src/modely.js            – procedurální 3D modely surovin (syrové / nakrájené / uvařené / spálené)
├── src/textury.js           – textury kreslené na canvas (obklad, dřevo, ubrus…)
├── src/zvuk.js              – syntetizované zvuky (Web Audio) a vibrace
├── src/ulozeni.js           – autosave, checkpoint, export/import JSON
├── src/main.js              – herní smyčka, HUD, menu, obchod, nastavení
└── test/engine.test.js      – testy logiky (node --test)
app/                         – tenký Android obal v Kotlinu (WebView, ukládání, vibrace, záloha)
```

* Herní logika je oddělená od 3D vykreslování – engine se dá testovat bez grafiky.
* 3D bez externích modelů: vše je procedurální → APK má jen pár MB.
* Kvalita grafiky (stíny, rozlišení) se dá přepnout a při sekání se sama sníží.

## Build

GitHub Actions (`.github/workflows/android-build.yml`) při pushi do `main` spustí testy logiky, sestaví 3D hru, zbuildí debug i release APK a vydá GitHub Release.

Lokálně: `cd web && npm install && npm test && npm run build`, pak hru otevřeš v prohlížeči z `app/src/main/assets/hra/index.html` (přes lokální server).
