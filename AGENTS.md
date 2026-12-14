<!-- Gleiche Regeln wie CLAUDE.md – für Codex/ChatGPT. Bei Änderungen beide Dateien pflegen. -->
# Fynnox World – Roll & Adventure

Mobile Brettspiel-Web-App (PWA): **Würfeln → Bewegen → Feld auslösen → Abenteuer/Gefahr/Schatz → Belohnung → Fortschritt.**
Vorgabe: `../Masterpromt Fynnox Brettspiel App.docx` (Bildreferenzen: `../Codex-Bild *.png`).
Stand und nächste Schritte: [PROJEKTSTAND.md](PROJEKTSTAND.md). Bildherkunft: [ASSET-HERKUNFT.md](ASSET-HERKUNFT.md).

## Befehle
- `npm run dev` – lokal starten (auch im WLAN erreichbar, `host: true`)
- `npm test` – Logik-Tests (Brett, Spielstand, Zustandsmaschinen, Spielbarkeit mit menschlichen Fehlern; dauert ~15 s)
- `npm run build` – Typprüfung + Build nach `dist/`
- `npm run assets` – Grafiken neu aus den Codex-Bögen schneiden (`scripts/cut_assets.py`, rembg lokal; dauert ~15 min; nur eine Gruppe: `python -I scripts/cut_assets.py dive`)
- Live: Push auf `main` → GitHub Action → https://marcel-fe.github.io/fynnox-world/

## Aufbau
- `src/board/` Brett: Felder/Regionen (`board.ts`), Feldwirkungen + Mut-Probe (`outcomes.ts`), Kartenlage (`layout.ts`), Grafik (`MapArt.tsx`), Bildschirm (`WorldScreen.tsx`)
- `src/games/characterMachine.ts` Figuren-Zustandsmaschine (idle → run → jump_start → … wie im Masterprompt)
- `src/games/GameShell.tsx` gemeinsamer Rahmen aller Minispiele (Schleife, Anzeige, Pause + Countdown, Ergebnis, Sterne); neues Spiel liefert nur `Engine` + Steuerung. `levels.ts` Level-Regeln, `info.ts` Namen/Texte, `LevelSelect.tsx` Auswahl, `reward.ts` Belohnungen
- `src/games/temple/` Tempel-Flucht und `src/games/hover/` Hoverboard-Rush: je `levels.ts` (12 Stufen), `sim.ts` (Regeln, Strecke, ohne Browser testbar), `renderer.ts` (Canvas), Bildschirm mit Steuerung
- `src/games/dive/` Tauchen: ebenso aufgebaut, dazu `reef.ts` (gemaltes Riff: Felsen, Korallen, Schatztor – einmal gezeichnet, danach nur verschoben). `src/games/draw.ts` Zeichenhilfen für alle Spiele
- Neues Spiel anbinden: `GameId` + `GAME_IDS` (`levels.ts`), `GAME_INFO`, `GAME_SCREENS` (`App.tsx`), `initialState`/`normalizeSave`, `PLAY` (Tests), `PATTERN` (Brett), `PRELOAD`
- `src/state/` Spielstand: `logic.ts` (reine Regeln, `normalizeSave` repariert/ergänzt alte Stände), `store.ts` (zustand + localStorage `fynnox-world-save-v1`)
- `public/art/` ausgeschnittene WebP-Grafiken (nie von Hand bearbeiten – Skript ändern und neu schneiden)

## Regeln für dieses Projekt
- Fynnox und MERAQ nie mischen (eigene Marke, eigener Stil).
- Screens aus dem Masterprompt sind nur Referenz – **nie als ganzseitige Hintergründe** verwenden; UI aus echten Bausteinen.
- Kein Druck für Kinder: Tagesserie setzt nie zurück, bei „Erwischt!“ bleibt alles Gesammelte, Energie läuft nach und kommt auch durch Abenteuer. Keine Echtgeld-Käufe, keine käuflichen Zufallstruhen – auch nicht gegen Spielwährung.
- Wir sammeln keine Daten: kein Tracking, Schrift lokal statt Google Fonts, Spielstand nur im Gerät. (Nur GitHub als Anbieter sieht beim Laden die IP – so steht es auch in den Einstellungen.)
- **Man muss weiterkommen** (Marcel 14.12.2026: „ganz, ganz wichtig“): Jedes Minispiel hat 12 Level, 1 Stern reicht fürs nächste. Jede frühe Stufe bringt genau eine neue Sache. Hilfsherz nach 2/4 Fehlversuchen, „Ab der Fahne weiter“, offene Feldwirkung wird gespeichert, nach der letzten Region neue Weltreise.
- **Spielbarkeit mit menschlichen Fehlern messen**, nicht mit einem perfekten Bot: `tests/human.ts` (geübt/normal/Kind, mit Sehweite und Reaktionszeit). Neues Spiel = eigener Eintrag in `PLAY`.
- Neue Grafik/Musik nur mit Eintrag in ASSET-HERKUNFT.md.
- Spiellogik als reine Funktionen + Test in `tests/run-all.ts`; neue Hindernisse müssen den Fairness-Bot bestehen.
