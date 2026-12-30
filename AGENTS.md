# Reiche der Alten Welt

Browser-Strategiespiel ohne Build-Schritt und ohne Abhängigkeiten. `index.html` lädt die Skripte direkt. Oberfläche, Doku und Commits sind deutsch, Code, Kommentare und Testnamen englisch.

## Wo was steht

| Thema | Code | Test in `tests/` |
| --- | --- | --- |
| Version, Völker, Kosten, Forschung, Aktionsgrenzen | `src/game/rules.js` | `game` |
| Befehle: `World.act` prüft und verarbeitet jeden Zug | `src/game/game.js` | `game` |
| Karte, Straßen, Bewegung, Ruinen- und Monsterwerte | `src/game/map.js` | `expansion`, `ruins` |
| Siedlungen, Gebäude | `src/game/buildings.js` | `buildings`, `expansion` |
| Truppen, Unterhalt, Moral | `src/game/army.js` | `army` |
| Kampf, Vorschau, Belagerung | `src/game/combat.js` | `combat`, `ruins` |
| Würfelerträge, Blockaden, Lager | `src/game/economy.js` | `production`, `economy` |
| Zauber, Türme | `src/game/magic.js` | `magic` |
| Handel | `src/game/trade.js` | `trade`, `economy` |
| Heldenstufen, EP, Tavernen | `army.js`, `combat.js`, `buildings.js` in `src/game/` | `experience` |
| Ruhm, Rangboni, Sieg | `src/game/scoring.js` | `scoring`, `expansion` |
| Computerspieler (`strategy.js` plant, `computer.js` wählt) | `src/ai/` | `computer` |
| Onlinespiel (`room.js` Host-Regeln, `network.js` Verbindung) | `src/multiplayer/` | `room`, `online.py` |
| Botenbericht: `dispatch` in `rules.js` speichert Ereignisse, `src/ui/dispatch.js` zeigt sie | `src/game/`, `src/ui/` | `dispatch`, `browser.py` |
| Ansichten, Zustand in `view`, Partie in `view.game` | `src/ui/`, Einstieg `app.js` | `browser.py` |

Die erste Zeile jedes Skripts nennt seine Aufgabe. Gemeinsame Testpartien stehen in `tests/helpers.js`. Neue Skripte und Stylesheets müssen in `index.html` an der passenden Stelle der Ladereihenfolge stehen.

## Token sparen

- Tests immer mit kurzer Ausgabe: `node --test --test-reporter=dot`, einzeln z. B. `node --test --test-reporter=dot tests/combat.test.js`.
- `vendor/` nie lesen oder durchsuchen. `rg` lässt es dank `.ignore` aus, bei `grep -r` `--exclude-dir=vendor` angeben.
- Große Dateien nur ausschnittweise lesen, erst suchen: `tests/browser.py`, `tests/room.test.js`, `src/ui/art.js`, `src/ui/help.js`, `docs/REGELN.md`.
- Diffs ohne die erzeugten Versionsangaben ansehen: `git diff -- . ':!index.html'`.

## Regeltexte

- `docs/REGELN.md` ist die vollständige Fassung. `README.md` beschreibt nur Start und Bedienung, `docs/COMPUTER.md` das Verhalten der Computer. Regeln dort verlinken, nicht wiederholen.
- `src/ui/help.js` ist die Kurzfassung im Spiel, sie muss offline funktionieren. Bei einer Regeländerung nur das betroffene Kapitel anpassen und Zahlen möglichst aus `W` einsetzen.

## Abschluss

Alte Spielstände und Versionen nie berücksichtigen: keine Migration, keine Ersatzwerte für fehlende Felder, keine Kompatibilitätspfade. Der Spielstand darf sich jederzeit ändern, die Versionsprüfung sperrt alte Partien.

Version bei jeder Änderung am Spiel erhöhen, genau einmal ganz am Ende: `version` in `src/game/rules.js` ändern, `node scripts/release.js` ausführen, alle Tests starten. Browser- und Onlinetests sowie Export: `docs/ENTWICKLUNG.md`.

Sind alle Tests grün, jede Änderung ohne Rückfrage übernehmen. Zuerst den Arbeitsbranch pushen, dann `main` per Fast-Forward: `git push origin HEAD:main`. Bei Änderungen am Spiel danach dieselbe Version veröffentlichen: `git push origin HEAD:gh-pages`. GitHub Pages liefert `gh-pages` aus und steht immer auf einem Stand von `main`. Nie mit Force pushen. Ist `main` weitergelaufen, erst zusammenführen und erneut testen.
