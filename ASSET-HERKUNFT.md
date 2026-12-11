# Herkunft aller Grafiken, Töne und Schriften

| Bestand | Quelle | Lizenz / Rechte | Nachweis |
|---|---|---|---|
| `public/art/**` (Fynnox-Posen, Animationsbilder, Münzen, Truhen, Fallen, Brett-Knoten, Icons, Logo, Regions- und Ebenen-Bilder) | KI-Bilder aus Codex (OpenAI), erzeugt 11.09.2026; ausgeschnitten und freigestellt mit `scripts/cut_assets.py` (rembg, lokal) | Nutzung erlaubt (OpenAI-Bedingungen); in DE meist **kein** Urheberrechtsschutz für reine KI-Bilder – nicht als menschengemacht ausgeben | `../Codex-Bild 11. Sept. 2026, *.png` |
| `public/icons/icon-*.png` | aus `fynnox/idle_front` (oben) erzeugt | wie oben | `scripts`-Lauf 11.12.2026 |
| Gelände der Weltkarte, Tempel-Flucht-Ebenen (Hügel, Ruinen, Palmen, Steinboden, Blätter), Würfel, Spitzen | selbst gezeichnet im Code (SVG/Canvas) | eigene Arbeit | `src/board/MapArt.tsx`, `src/games/temple/renderer.ts` |
| Töne | im Browser erzeugt (Web Audio) | eigene Arbeit | `src/audio/sfx.ts` |
| Schrift Baloo 2 | @fontsource/baloo-2, lokal ausgeliefert | SIL Open Font License 1.1 | `node_modules/@fontsource/baloo-2/LICENSE` |
