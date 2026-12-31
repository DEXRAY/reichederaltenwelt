# Entwicklung

[Zurück zum Projekt](../README.md)

Das Spiel lädt die Dateien direkt aus `index.html`. Für Solo und Hotseat sind alle benötigten Dateien im Projekt enthalten. Die Reihenfolge der Stylesheets und Skripte gilt auch für den Offline-Export.

Welche Datei wofür zuständig ist und wo man etwas ändert, steht in [AGENTS.md](../AGENTS.md). KI-Werkzeuge lesen diese Datei automatisch. Die [Anleitung zur Balanceprüfung](AUSWERTUNG.md) beschreibt die getrennt aufrufbaren Versuchsreihen.

Die [Designregeln für Zauber](ZAUBERDESIGN.md) erklären, wie man Gegenwert, Timing und Bedienung beim Entwurf beurteilt.

## Tests

- `node --test --test-reporter=dot` prüft mit Node.js 20.1 oder neuer die Spielregeln, Computerentscheidungen, Host-Logik, Dateiverweise und den Export. Die Ausgabe bleibt kurz und zeigt nur fehlgeschlagene Tests im Detail. Ohne die Option listet Node.js jeden Test einzeln auf.
- `python3 tests/browser.py` prüft die Einzeldatei in Chromium, unter anderem in einer eingebetteten Ansicht ohne Formularrechte. Dafür sind Python Playwright und Chromium erforderlich.
- `python3 tests/online.py` öffnet getrennte Chromium-Profile und einen lokalen PeerServer. Mit `npm install --prefix /tmp/reiche-peer peer@1.0.2` lässt sich der Server separat installieren. Starte den Test dann mit `PEERJS_BIN=/tmp/reiche-peer/node_modules/.bin/peerjs python3 tests/online.py`. Bei eingeschränkten WebRTC-Netzen kann `PEER_ICE` eine JSON-Liste lokaler TURN-Server angeben.

## Veröffentlichung und Offline-Datei

1. Ändere `version` in [src/game/rules.js](../src/game/rules.js). Ein Versionswechsel sperrt ältere Spielstände in allen Modi.
2. Führe `node scripts/release.js` aus. Das Skript setzt in `index.html` den UTC-Zeitstempel und die Versionsangaben für alle Skripte und Stylesheets. Die Startseite zeigt die Berliner Ortszeit an. Auf dem Server hat `Last-Modified` Vorrang vor dem eingebetteten Zeitpunkt.
3. Führe die Tests aus und übernimm die Änderung in `main`. GitHub Pages veröffentlicht den Branch `gh-pages`, der per Fast-Forward auf denselben Stand kommt. Auf einem anderen Server brauchst du `index.html` mit den Verzeichnissen `src`, `styles`, `assets` und `vendor`.
4. Mit `node scripts/export.js > Reiche-der-Alten-Welt.html` kannst du zusätzlich eine einzelne Datei zum Offline-Spielen erzeugen.

## Verbindungen und Lizenzen

Für Onlinepartien nutzt das Spiel [PeerJS 1.5.5](../vendor/peerjs.min.js). Für einen eigenen PeerServer lässt sich in `index.html` beispielsweise `<meta name="peer-server" content="https://spiel.example.org/peerjs/">` setzen. `peer-ice` akzeptiert eine JSON-Liste von `RTCIceServer`-Einträgen. Angaben im HTML sind öffentlich.

Die lokalen Schriften [Cinzel](../assets/fonts/Cinzel-LICENSE.txt) und [Source Sans 3](../assets/fonts/SourceSans-LICENSE.txt) stehen unter der SIL Open Font License.
