# Herkunft aller Grafiken, Töne und Schriften

| Bestand | Quelle | Lizenz / Rechte | Nachweis |
|---|---|---|---|
| `public/art/**` (Fynnox-Posen, Animationsbilder, Münzen, Truhen, Fallen, Brett-Knoten, Icons, Logo, Regions- und Ebenen-Bilder) | KI-Bilder aus Codex (OpenAI), erzeugt 11.09.2026; ausgeschnitten und freigestellt mit `scripts/cut_assets.py` (rembg, lokal) | Nutzung erlaubt (OpenAI-Bedingungen); in DE meist **kein** Urheberrechtsschutz für reine KI-Bilder – nicht als menschengemacht ausgeben | `../Codex-Bild 11. Sept. 2026, *.png` |
| `public/art/hover/*`, `public/art/parallax/hover_*` (Fynnox auf dem Hoverboard, Laser-Pfosten, Neon-Stadt) | ebenfalls Codex-KI-Bilder vom 11.09.2026; `hover/back` (Rückenansicht) ist nur die freigestellte Figur aus dem Entwurf 20_12_00 | wie oben | Bögen 20_11_15, 20_11_02, 20_10_41, 20_12_00 |
| `public/art/dive/*`, `public/art/parallax/dive_*` (Fynnox beim Schwimmen, Qualle, Seeigel, Sauerstoff-Blase, vier Unterwasser-Ebenen) | ebenfalls Codex-KI-Bilder vom 11.09.2026, mit `scripts/cut_assets.py dive` ausgeschnitten | wie oben | Bögen 20_11_20, 20_11_02, 20_11_10, 20_10_41 (Entwurf 20_12_29 ist nur Vorlage, nichts daraus verwendet) |
| `public/art/cave/*`, `public/art/parallax/cave_*` (Stachelblock, Kristall-Haufen, vier Höhlen-Ebenen) | ebenfalls Codex-KI-Bilder vom 11.09.2026, mit `scripts/cut_assets.py cave` ausgeschnitten | wie oben | Bögen 20_11_02, 20_11_42, 20_10_41 (Entwurf 20_12_21 ist nur Vorlage, nichts daraus verwendet) |
| `public/icons/icon-*.png` | aus `fynnox/idle_front` (oben) erzeugt | wie oben | `scripts`-Lauf 11.12.2026 |
| Gelände der Weltkarte, Tempel-Flucht-Ebenen (Hügel, Ruinen, Palmen, Steinboden, Blätter), Würfel, Spitzen | selbst gezeichnet im Code (SVG/Canvas) | eigene Arbeit | `src/board/MapArt.tsx`, `src/games/temple/renderer.ts` |
| Hoverboard-Strecke, Häuser, Palmen, Kisten, Hürden, Laserstrahlen, Zieltor | selbst gezeichnet im Code (Canvas) | eigene Arbeit | `src/games/hover/renderer.ts` |
| Tauchen: Felsen, Korallen, Stachelkorallen, Pflanzen, Ruinen, kleine Fische, Strömung, Schatztor, Luftblasen | selbst gezeichnet im Code (Canvas) | eigene Arbeit | `src/games/dive/reef.ts`, `src/games/dive/renderer.ts` |
| Töne | im Browser erzeugt (Web Audio) | eigene Arbeit | `src/audio/sfx.ts` |
| Schrift Baloo 2 | @fontsource/baloo-2, lokal ausgeliefert | SIL Open Font License 1.1 | `node_modules/@fontsource/baloo-2/LICENSE` |
