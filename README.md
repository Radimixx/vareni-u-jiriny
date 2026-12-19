# 👩‍🍳 Vaření u Jiřiny

Česká mobilní hra pro Android (cooking / time-management). Hosté si objednávají svíčkovou, řízek s bramborovým salátem, kulajdu, ovocné knedlíky, chlebíčky, utopence i moderní avokádový toast nebo kuřecí bowl. Ty bereš suroviny ze spíže, krájíš na prkénku, vaříš na plotýnkách, pečeš v troubě, hlídáš připálení a servíruješ.

**Stažení nejnovější verze:** https://github.com/Radimixx/vareni-u-jiriny/releases/latest/download/vareni-u-jiriny.apk

## Architektura

```
app/src/main/java/cz/radimixx/jirina/
├── MainActivity.kt          – vstup, navigace mezi obrazovkami, snackbar, auto-pauza
├── data/
│   ├── Katalog.kt           – suroviny, recepty, stanice, hosté, hlášky Jiřiny
│   ├── Vylepseni.kt         – obchod (vylepšení + spotřební) a výpočet herních bonusů
│   ├── Ulozeni.kt           – PostupHrace + JSON (autosave i ruční záloha), Pokladna
│   └── UlozisteRepo.kt      – DataStore: postup + checkpoint
├── engine/
│   ├── DenKonfig.kt         – obtížnost dne (počet hostů, trpělivost, čas, cíle hvězd)
│   └── HerniEngine.kt       – čistá herní logika jednoho dne, tick(dt) + akce hráče
├── feedback/ZvukAVibrace.kt – systémové tóny a vibrace
└── ui/                      – Jetpack Compose obrazovky + HerniViewModel
```

* **Herní smyčka** je oddělená od UI: `HerniEngine` je čistý Kotlin bez Androidu (testovatelný unit testy). UI ho pohání přes `withFrameNanos` (synchronně se snímky displeje) a vykresluje neměnné snímky `StavDne`.
* **Ukládání:** postup se ukládá automaticky po každé změně, checkpoint po každém vyhraném dni a před importem/smazáním. Ruční záloha = JSON (soubor nebo schránka).

## Build

GitHub Actions (`.github/workflows/android-build.yml`) při každém pushi do `main` sestaví debug i release APK, nahraje je jako Artifact a vydá GitHub Release.
