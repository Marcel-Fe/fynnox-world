# Projektstand Fynnox World

## 14.12.2026 – Tauchen nachgebessert (Marcel am Abend: „bitte live speichern“)
- Level 8–12 waren für Kinder zu schwer. Jetzt steigt die Schwierigkeit gleichmäßig: etwas langsamer, größere Lücken, nach einer Strömung mehr ruhiges Wasser, kurz vor dem Ziel keine Strömung mehr
- Wer das Ziel mit dem letzten Atemzug erreicht, hat gewonnen. Ein Pfeil hat sofort Vorrang vor dem Nachschwimmen zum Finger
- Korallenwand beginnt sauber an der Wasseroberfläche; beim App-Wechsel oder Drehen bleibt das Bild erhalten
- **Gemessen (200 Läufe je Level):** „Kind“ schafft es beim ersten Mal in Level 1–7 zu 83–96 %, in Level 8–12 zu 67–79 % (vorher 9–26 %), nie mehr als 5 Versuche
- Neuer Test für alle Spiele: mindestens 40 % der „Kinder“ schaffen jedes Level beim ersten Mal – gilt auch für die Kristallhöhle
- 48 Tests grün; Level 8 (390×844) und Level 12 (375×667) im Browser bis ins Ziel gespielt. **Nicht geprüft:** echtes iPhone, echte Kinder

## 14.12.2026 – Kristallhöhle (ANGEFANGEN, noch nicht spielbar, nirgends eingebunden)
**Von Marcel entschieden (14.12.):** Fynnox klettert **nach oben** zum Höhlenausgang. Auf dem Brett kommt die Höhle ins **Vulkanreich** (ersetzt dort die Tempel-Flucht).

**Fertig**
- Grafiken `public/art/cave/` (Stachelblock, Kristall-Haufen) und `parallax/cave_*`. Kristall selbst: vorhandenes `fx/crystal` mit gemaltem Leuchten (der Leucht-Kristall im Bogen bekommt beim Freistellen einen weißen Rand). Bretter und Felsen im Code malen, im Bogen sind sie schräg von oben
- Erster, noch **ungemessener** Entwurf der 12 Stufen: `src/games/cave/levels.ts`

**Als Nächstes:** `sim.ts` + `playCave` in `tests/human.ts` + Tests, erst danach zeichnen. Geplant, noch nicht ausprobiert:
- Meter, y nach oben, Höhle 10 m breit; Laufen 4,6 m/s, Sprung 4,5 m hoch, Antippen 3,7 m (jede Pflichtstufe ist höchstens 3,3 m, also auch mit Antippen schaffbar)
- Etagen im Zickzack; Absturz = mehr als 8,5 m unter die letzte Standhöhe ohne Landung → 1 Herz, zurück auf den letzten festen Fels an eine Stelle ohne Gefahr
- Breiter Fels mit Stachelblock oder Felssturz hat auf der Ankunftsseite immer etwa 2,3 m sichere Zone
- 20 Höhlenkristalle je Level als Zähler „x/20“, ausgezahlt 1 Kristall je 4 gefundene (die anderen Spiele haben 1–11 je Runde); das Ergebnisfenster muss genau das zeigen

## 14.12.2026 – Version 0.3 „Tauchen“ (veröffentlicht am 14.12.2026 auf Marcels Ansage)
Drittes Minispiel. Marcel hat die Richtung bestätigt: Fynnox taucht **nach unten**, gesteuert wird nur links/rechts.

**Neu**
- 12 Level: Felsen → Quallen → Seeigel → Strömung → knappe Luft → Felsentore → zwei Quallen → Mischungen; Ziel ist das Schatztor
- Steuerung: Pfeilknöpfe halten, Finger im Bild (Fynnox schwimmt unter den Finger), antippen, Tasten ←/→ und A/D
- Luft sinkt langsam, Blasen füllen sie zur Hälfte auf. Leer = 1 Herz und wieder halb voll. Ab der Fahne volle Luft
- Brett: Leuchtturm-Bucht führt jetzt zum Tauchen (vorher Tempel-Flucht); alte Spielstände bekommen Tauchen Level 1 dazu
- **Fehler aus 0.2 behoben:** In neuen Edge-/Chrome-Versionen stürzte die Level-Auswahl aller Spiele ab (blauer Bildschirm), weil `scrollIntoView` dort ein Promise zurückgibt

**Gemessen:** Testspieler „Kind“ braucht je Level höchstens 3 Versuche, „normal“ gewinnt mindestens 97 % der Läufe. Werte nur in `src/games/dive/levels.ts` ändern, danach `npm test`.

**Vorschlag, nicht bestätigt:** Luft-Regel, Reihenfolge der Neuheiten, Tauchen nur in der Leuchtturm-Bucht.

## 14.12.2026 – Version 0.2 (veröffentlicht am 14.12.2026 auf Marcels Ansage)
Auftrag Marcel: „dass die Spiele sich sehr schön spielen lassen … dass man in den Levels auch weiterkommt“.

**Gemessen, was an 0.1 nicht stimmte:** Kinder-Testspieler schaffte die Tempel-Flucht nur in 31 % der Läufe (alter Bot reagierte bildgenau und bewies nur Machbarkeit). Auf dem Handy war ein Hindernis erst rund eine halbe Sekunde vorher zu sehen. Es gab keine Level. Brett: Ziel per „Rückenwind“ erreicht → Region nie abgeschlossen; App zu während des Zugs → Feldwirkung weg; nach der letzten Region ging es nicht weiter.

**Neu**
- 12 Level je Spiel mit Sternen, Level-Auswahl, „Nächstes Level“, Geschenk beim ersten Mal, Hilfsherzen, „Ab der Fahne weiter“
- Tempel-Flucht: Kamera weiter weg (mind. 0,85 s Sicht), Rutschen halten, Eingaben werden gemerkt, Tippen/Wischen reagiert sofort, vier Tageszeiten
- Hoverboard-Rush: 3 Spuren, Kisten/Hürden/Laser, Boost, Truhen, Fahne, Wischen/Tippen/Tasten; auf dem Brett in Sonnenküste, Neon-Distrikt, Schneegipfel
- Brett: offene Feldwirkung überlebt Neustart, Ziel zählt auch durch Ereignis, neue Weltreise nach allen 7 Regionen, alte Spielstände werden übernommen und repariert
- Pause stoppt auch beim App-Wechsel, danach 3-2-1; Beute überlebt, wenn das Handy die App beendet
- Ladebildschirm hängt nicht mehr an einem einzelnen Bild (höchstens 8 s)

**Geprüft:** 35 Logik-Tests grün; QA- und Datenschutz-Prüfer über die Änderungen, Funde behoben; im Browser (390×844) ganze Level beider Spiele bis ins Ziel, Verlierer-Weg, Fingergesten, ganze Weltreise mit Neustarts mitten im Zug. Testspieler „Kind“ braucht je Level meist 1, fast immer höchstens 3 Versuche. **Nicht geprüft:** echtes iPhone, echte Kinder.

**Offen – braucht Marcel:** Impressum (Name + Anschrift öffentlich) fehlt auf der Live-Seite.

## 11.12.2026 – Version 0.1 (erste spielbare Fassung)
Marcel hat die Regel „Brettspiel ruhen lassen“ (Rechte-Check 14.10.) am 11.12. mit „weiter“ aufgehoben.

**Fertig und getestet**
- Startbildschirm (Logo, Holzmenü, Fynnox, Spielen-Knopf, tägliches Geschenk im 7-Tage-Kreis ohne Zurücksetzen)
- Weltkarte: 7 Regionen (Fynnox City → Waldreich → Sonnenküste → Leuchtturm-Bucht → Neon-Distrikt → Vulkanreich → Schneegipfel), 63 Felder, Würfel, Fynnox hüpft Feld für Feld
- Feldtypen: Pfad, Schatz, Kristall, Ereignis (7 Ereigniskarten), Gefahr + Falle (Mut-Probe: im grünen Bereich tippen), Bonus (Gratiswurf), Abenteuer, Ziel (Region abschließen → Abzeichen, Welt-Token, nächste Region frei)
- Tempel-Flucht: echtes Lauf-Spiel mit Zustandsmaschine, 4 Parallax-Ebenen, Stacheln/Kisten/Schranken/Lücken, Münzen, Kristalle, 2 Truhen, Checkpoint-Fahne (+1 Herz), 3 Herzen, rollender Felsen, Ziel nach 400 m; Belohnung fließt in den Spielstand
- Abenteuer-Menü, Level/XP, Energie (5, +1 alle 3 Min, +1 je geschafftes Abenteuer), Einstellungen (Ton, Vibration), selbst erzeugte Töne
- Speicherung im Gerät: Level, Münzen, Kristalle, Energie, Brettposition, Regionen, Figuren, Outfits, Sammlung, Tagesbelohnung, Einstellungen
- 18 Logik-Tests grün; Browser-Probe (390×844) ohne Fehler

**Vorschlag, nicht bestätigt:** Energie-Werte (5 max, 3 Min), Belohnungshöhen, Startregion Fynnox City.

## Nächste Sitzungen (je eine kurze)
1. Kristallhöhle weiterbauen (siehe oben)
2. Sammlung & Belohnungen (Seite statt „bald“)
3. Charaktere & Fortschritt (Werte Abenteuer/Tempo/Mut/Geschick, Outfits)
4. Am echten iPhone prüfen: Statusleiste oben, Steuerung, Update der installierten App

## Bekannte Grenzen
- Alle Grafiken sind KI-Bilder (Codex) – nutzbar, aber nicht urheberrechtlich geschützt; vor Verkauf/Förderantrag Master-Design (siehe `../../FYNNOX_Rechte-Check_2026-10-14.md`).
- Reiter Karts, Charaktere, Shop, Sammlung zeigen „kommt bald“.
