<!-- Gleiche Regeln wie CLAUDE.md – für Codex/ChatGPT. Bei Änderungen beide Dateien pflegen. -->
# Fynnox World – Roll & Adventure

Mobile Brettspiel-Web-App (PWA): **Würfeln → Bewegen → Feld auslösen → Abenteuer/Gefahr/Schatz → Belohnung → Fortschritt.**
Vorgabe: `../Masterpromt Fynnox Brettspiel App.docx` (Bildreferenzen: `../Codex-Bild *.png`).
Stand und nächste Schritte: [PROJEKTSTAND.md](PROJEKTSTAND.md). Bildherkunft: [ASSET-HERKUNFT.md](ASSET-HERKUNFT.md).

## Befehle
- `npm run dev` – lokal starten (auch im WLAN erreichbar, `host: true`)
- `npm test` – Logik-Tests (Brett, Spielstand, Zustandsmaschine, Fairness-Bot Tempel-Flucht)
- `npm run build` – Typprüfung + Build nach `dist/`
- `npm run assets` – Grafiken neu aus den Codex-Bögen schneiden (`scripts/cut_assets.py`, rembg lokal; dauert ~15 min)
- Live: Push auf `main` → GitHub Action → https://marcel-fe.github.io/fynnox-world/

## Aufbau
- `src/board/` Brett: Felder/Regionen (`board.ts`), Feldwirkungen + Mut-Probe (`outcomes.ts`), Kartenlage (`layout.ts`), Grafik (`MapArt.tsx`), Bildschirm (`WorldScreen.tsx`)
- `src/games/characterMachine.ts` Figuren-Zustandsmaschine (idle → run → jump_start → … wie im Masterprompt)
- `src/games/temple/` Tempel-Flucht: `sim.ts` (Physik, Streckenbau, ohne Browser testbar), `renderer.ts` (Canvas, 4 Parallax-Ebenen), `TempleScreen.tsx`
- `src/state/` Spielstand: `logic.ts` (reine Regeln), `store.ts` (zustand + localStorage `fynnox-world-save-v1`)
- `public/art/` ausgeschnittene WebP-Grafiken (nie von Hand bearbeiten – Skript ändern und neu schneiden)

## Regeln für dieses Projekt
- Fynnox und MERAQ nie mischen (eigene Marke, eigener Stil).
- Screens aus dem Masterprompt sind nur Referenz – **nie als ganzseitige Hintergründe** verwenden; UI aus echten Bausteinen.
- Kein Druck für Kinder: Tagesserie setzt nie zurück, bei „Erwischt!“ bleibt alles Gesammelte, Energie läuft nach und kommt auch durch Abenteuer. Keine Echtgeld-Käufe, keine Lootboxen mit Geld.
- Keine Daten verlassen das Gerät (kein Tracking, Schrift lokal statt Google Fonts).
- Neue Grafik/Musik nur mit Eintrag in ASSET-HERKUNFT.md.
- Spiellogik als reine Funktionen + Test in `tests/run-all.ts`; neue Hindernisse müssen den Fairness-Bot bestehen.
