# Reiche der Alten Welt

Browser-Strategiespiel ohne Build-Schritt. `index.html` lädt die Skripte direkt. Oberfläche, Doku und Commits sind deutsch, Code, Kommentare und Testnamen englisch.

## Ein Feature eingrenzen

1. Kläre aus dem Auftrag, welches Verhalten sich für den Spieler ändert und was gleich bleiben soll. Bei einem Fehler zuerst den kleinsten reproduzierbaren Fall finden.
2. Wähle aus der Tabelle den Einstieg und den passenden Test. Lies dort zuerst eine ähnliche Funktion und den zugehörigen Test. Kurznamen wie `combat` stehen für `tests/combat.test.js`.
3. Suche nach dem konkreten Funktionsnamen, Befehl oder CSS-Selektor. Verfolge die Treffer bis zur Berechnung, ihren Aufrufern und den betroffenen Anzeigen. Erweitere die Suche, wenn eine Abhängigkeit oder ein Test darauf hinweist.
4. Ändere die gemeinsame Regel an einer Stelle. Ergänze einen Test für das gewünschte Verhalten und bei Bedarf einen Grenzfall. Prüfe während der Arbeit gezielt, zum Abschluss vollständig.

## Wo was steht

| Thema | Code | Test in `tests/` |
| --- | --- | --- |
| Version, Völker, Kosten, Forschung, Aktionsgrenzen | `src/game/rules.js` | `game` |
| Befehle: `World.act` prüft und verarbeitet jeden Zug | `src/game/game.js` | `game` |
| Karte, Straßen, Bewegung, Ruinen- und Monsterwerte | `src/game/map.js` | `expansion`, `ruins` |
| Veränderte Karten, Kartencode, Karte der Viertelstunde | `src/game/atlas.js` (Auswahl und Vorschau in `src/ui/workshop.js`) | `atlas`, `browser.py` |
| Siedlungen, Gebäude, Ortsnamen, fehlende Vorräte je Aktion (`shortfall` in `game.js`) | `src/game/buildings.js` | `buildings`, `expansion` |
| Truppen, Front und Reserve, Unterhalt, Moral, Rückkehr der Ruinenwächter | `src/game/army.js` | `army`, `ruins` |
| Kampf, Konter, Zermürben, Vorschau, Belagerung, Duellwert (`duel`) und Bedrohungen (`threats`), angezeigt von `src/ui/duel.js` | `src/game/combat.js` | `combat`, `ruins`, `browser.py` |
| Würfelerträge, Blockaden, Lager | `src/game/economy.js` | `production`, `economy` |
| Zauber, Türme | `src/game/magic.js` | `magic` |
| Handel | `src/game/trade.js` | `trade`, `economy` |
| Heldenstufen, Kampf-EP, Tavernen und Runden-EP | `army.js`, `combat.js`, `buildings.js`, `economy.js` in `src/game/` | `experience` |
| Ruhm, Rangboni, Sieg | `src/game/scoring.js` | `scoring`, `expansion` |
| Computerspieler (`evaluation.js` bewertet Standorte und enthält die Stufen, `strategy.js` plant mit einer Prioritätentabelle für alle Stufen und Karten, `search.js` rechnet für Extrem voraus, `computer.js` wählt, `team.js` verteilt die Vorausschau im Browser auf Threads) | `src/ai/` | `computer` |
| Onlinespiel (`room.js` Host-Regeln, `network.js` Verbindung) | `src/multiplayer/` | `room`, `online.py` |
| Botenbericht: `dispatch` in `rules.js` speichert Ereignisse, `src/ui/dispatch.js` zeigt sie kurz neben der Karte (`card`) und ganz im Fenster (`details`) | `src/game/`, `src/ui/` | `dispatch`, `browser.py` |
| Chronik: `log` in `rules.js` speichert alle Züge in Reihenfolge, `src/ui/chronicle.js` zeigt und kopiert sie | `src/game/`, `src/ui/` | `game`, `browser.py` |
| Ansichten, Zustand in `view`, Partie in `view.game` | `src/ui/app.js`, gemeinsame Elemente in `components.js`, Layout in `styles/` | `browser.py` |
| Regelhinweise hinter dem Buchsymbol (`rule` für feste Texte, `note` für eigene) | `src/ui/hints.js`, `styles/hints.css` | `browser.py` |
| Zoom und Verschieben der Karte mit Fingern, Maus und Tasten | `src/ui/camera.js`, `styles/camera.css` | `browser.py` |
| Karte, Bau, Heldenziele, Dialoge, Spielerübersicht | `board.js`, `construction.js`, `hero.js`, `dialogs.js`, `dashboard.js` in `src/ui/` | `browser.py` |
| Ladereihenfolge, Versionsangaben, Offline-Export | `index.html`, `scripts/release.js`, `scripts/export.js` | `release` |

## Was je nach Änderung zu prüfen ist

- **Darstellung.** Vom sichtbaren Text oder `data-do` in `src/ui/` zur Komponente und ihrem Selektor in `styles/` gehen. Bei reinen Layoutänderungen die betroffenen Ansichten und Bildschirmgrößen prüfen.
- **Spielregel.** Werte und Berechnungen im zuständigen Spielmodul halten. Über `World` (meist `W`) in Vorschau, Oberfläche und KI wiederverwenden. Bei geänderten Kosten oder Belohnungen prüfen, ob Vorschau und tatsächliches Ergebnis übereinstimmen.
- **Neuer Befehl.** Einer ähnlichen Aktion von `submit` in `src/ui/app.js` bis `World.act` und `execute` in `src/game/game.js` folgen. `actionType` in `map.js`, `actionGroup` in `rules.js` und Verbrauch von Aktionspunkten prüfen. Ungültige Befehle vor der ersten Zustandsänderung abweisen.
- **Zwischenspeicher.** Die Vorausschau merkt sich in ihren Kopien Suchergebnisse zu Gelände, Straßen und Siedlungen (`byLayout` und `byRealm` in `map.js`). Wer daran etwas ändert, ruft `remapped` auf, bei Ausbau und Gebäuden genügt `rebuilt`. Gemerkte Ergebnisse dürfen von nichts anderem abhängen und werden nie verändert. `computer` vergleicht ganze Partien mit und ohne Speicher.
- **Online und KI.** Online verarbeitet nur der Host Spielbefehle. Bei neuen Befehlsdaten `validateCommand` und `action` in `src/multiplayer/room.js` prüfen. Bei neuen Entscheidungen für Computer die Kandidaten in `strategy.js` und die Auswahl in `computer.js` prüfen. Für alle Stufen gilt eine Logik, niedrigere übersehen nur mehr Möglichkeiten (`blindness`). Keine Sonderregeln je Stufe, Karte oder Spielerzahl einbauen. Werte nach Regeländerungen mit `scripts/learn.js` neu lernen. Für Balanceversuche siehe `docs/AUSWERTUNG.md`. Vor Änderungen an Völkern `docs/BALANCE.md` lesen und danach die Messwerte dort aktualisieren.
- **Neue Dateien.** Skripte und Stylesheets in `index.html` in Ladereihenfolge einbinden. Bei neuen Modulen die vorhandene Einbindung für Browser und Node übernehmen. Die Tabelle bei geänderten Zuständigkeiten mitpflegen.

## Token sparen beim Lesen und Testen

- Bei vielen Treffern zuerst mit `rg -l` die Dateinamen ermitteln. Mit `rg -n` die relevanten Zeilen lesen und bei Bedarf mit `-C 3` oder einem größeren Ausschnitt den Zusammenhang prüfen. Die erste Zeile jedes Spielskripts beschreibt seine Aufgabe.
- Beim Tavernenbonus findet `rg -l 'tavern(Bonus|Limit)' src tests` auch Vorschau und Hilfe. `rg -n 'tavernBonus\(' src/game` zeigt die Aufrufe in Kampf und Rundenertrag. `rg -n '^test\(' tests/experience.test.js` listet die vorhandenen Fälle.
- Große Dateien über Funktionsnamen oder Überschriften erschließen, etwa `rg -n '^def ' tests/browser.py` und `rg -n '^##' docs/REGELN.md`. Nach Änderungen den Diff lesen, bereits bekannten Code nur bei Bedarf erneut laden.
- `vendor/` nie lesen oder durchsuchen. `rg` beachtet `.ignore`. Bei `grep -r` mit `--exclude-dir=vendor` ausschließen. Den erzeugten HTML-Export, eingebettete Grafiken und lange Testprotokolle nicht vollständig ausgeben.
- Für Regeltests die Testpartien aus `tests/helpers.js` nutzen. Mit `low` und `high` gezielt Würfelergebnisse steuern. Während der Umsetzung z. B. `node --test --test-reporter=dot tests/experience.test.js` ausführen. Bei Fehlern zuerst die fehlgeschlagene Prüfung und die zugehörige Codezeile untersuchen. Für einen einzelnen Fall vor dem Dateinamen z. B. `--test-name-pattern=taverns` einsetzen.
- Vor dem Versionswechsel `git status --short` und `git diff HEAD --stat` prüfen. Neue Dateien und Änderungen an `index.html` einschließlich Ladereihenfolge separat ansehen. Erst danach kann `git diff HEAD -- . ':!index.html'` die vielen erzeugten Versionsangaben ausblenden.

## Lange Messungen auf dem Rechner des Nutzers

Die Cloud-Umgebung hat nur wenige, langsame Kerne. Der Nutzer hat das Projekt unter WSL in `~/reichederaltenwelt` und führt längere Messungen dort auf 8 Kernen mit 16 Threads aus. Das ist etwa sechsmal so schnell.

- **Wann.** Messungen, die hier voraussichtlich länger als 5 Minuten dauern, dem Nutzer als Befehl anbieten. Kürzere und alle Tests hier ausführen. Ist der Nutzer nicht da, hier weiterrechnen.
- **Balance über alle Modi.** Völker nicht nur zu viert bis 24 Ruhm beurteilen, sondern mit `--all` über Spielerzahlen und Ruhmziele. Der Rahmen steht in `docs/BALANCE.md`. Diese Messung darf länger dauern: `extreme:extreme:25 --all` braucht auf dem Rechner geschätzt eine halbe Stunde. Gemessen sind 16 Minuten für 25 Partien je Modus mit `--players 2,4,6 --target 24,36,48`. Mit `--quick` sind es 5:26 Minuten bei ähnlicher Spielstärke und Balance, daher für Völker zuerst `--quick` nutzen. Gleiche Angaben ergeben gleiche Partien, für mehr Daten mit `--from` neue Karten wählen. Maßstab ist die Standardkarte, andere Karten nur auf Wunsch mit `--map CODE` messen.
- **Sonst höchstens 5 Minuten je Durchlauf.** Die Dauer vorher mit wenigen Partien schätzen und angeben. Größere Messungen in Teilstücke mit eigenem Befehl und verschiedenen Karten zerlegen, bei `scripts/levels.js` mit `--from`. Keine langen Ketten mit `&&`. Nach jedem Teilstück entscheiden, ob das nächste noch nötig ist.
- **Richtwert.** Mit `--threads 14` schafft der Rechner in 5 Minuten rund 600 Plätze mit Extrem bei 4 Spielern und Ziel 24. Das sind 600 Partien `extreme:expert` oder 150 Partien `extreme:extreme`. Zu zweit sind es 300 Partien `extreme:extreme` in gut 2 Minuten. Der Wert zu viert ist mit Version 1.46 gemessen (75 Partien `extreme:extreme` in 2:26 Minuten), der zu zweit hochgerechnet. Bei Ziel 48 etwa die Hälfte einplanen. Ändert sich die Rechenzeit von Extrem, den Wert anpassen.
- **Vorbereiten.** Skript und Code zuerst kurz hier testen, committen und auf den Arbeitsbranch pushen. Dann `git fetch`, den Branch und `git pull` als eigene Befehle nennen. Nur `--threads 14` verwenden, damit der Rechner benutzbar bleibt. Während einer Messung keinen neuen Stand holen lassen.
- **Skripte.** Neue Messskripte nutzen `scripts/parallel.js`, zeigen Fortschritt und Restzeit, geben bei Strg+C den Zwischenstand aus und enden mit einer kurzen Tabelle zum Kopieren.

## Regeltexte

- `docs/REGELN.md` ist die vollständige Fassung. `README.md` beschreibt nur Start und Bedienung, `docs/COMPUTER.md` das Verhalten der Computer. Regeln dort verlinken, nicht wiederholen.
- `src/ui/help.js` ist die Kurzfassung im Spiel, sie muss offline funktionieren. Bei einer Regeländerung nur das betroffene Kapitel anpassen und Zahlen möglichst aus `W` einsetzen. Steht die Regel auch in `src/ui/hints.js`, dort mitändern. Ansichten zeigen nur, was für die aktuelle Entscheidung zählt. Allgemeine Regeln gehören hinter das Buchsymbol.

## Abschluss

Alte Spielstände und Versionen nie berücksichtigen: keine Migration, keine Ersatzwerte für fehlende Felder, keine Kompatibilitätspfade. Der Spielstand darf sich jederzeit ändern, die Versionsprüfung sperrt alte Partien.

Bei Spieländerungen genau einmal am Ende `version` in `src/game/rules.js` erhöhen und `node scripts/release.js` ausführen. Reine Dokumentationsänderungen lassen die Spielversion unverändert. Alle Tests ausführen, für Node mit `node --test --test-reporter=dot`. Browser- und Onlinetests sowie Export sind in `docs/ENTWICKLUNG.md` beschrieben.

Sind alle Tests grün, jede Änderung ohne Rückfrage übernehmen. Zuerst den Arbeitsbranch pushen, dann `main` per Fast-Forward: `git push origin HEAD:main`. Bei Änderungen am Spiel danach dieselbe Version veröffentlichen: `git push origin HEAD:gh-pages`. GitHub Pages liefert `gh-pages` aus und steht immer auf einem Stand von `main`. Nie mit Force pushen. Ist `main` weitergelaufen, erst zusammenführen und erneut testen.
