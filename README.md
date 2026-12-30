# Reiche der Alten Welt

[Spielregeln](docs/REGELN.md) · [Computerspieler](docs/COMPUTER.md) · [Entwicklung](#entwicklung) · [Balance prüfen](docs/AUSWERTUNG.md)

## Browserspiel starten

Öffne **[Reiche der Alten Welt](https://dexray.github.io/reichederaltenwelt/)** oder die Datei **[index.html](index.html)** in einem aktuellen Browser. Solo und Hotseat funktionieren offline, ohne Installation oder Konto. Wenn dein Browser lokale Dateien blockiert, starte im Projektordner `python3 -m http.server 3000 --bind 127.0.0.1` und öffne `http://127.0.0.1:3000`.

### Spielerfarbe und Wappen

Klickt vor dem Start auf den Schild neben dem Spielernamen. Wählt eine der sechs Farben und ein Motiv. Lokal tauschen zwei Plätze bei Bedarf ihre Farben. Online reserviert **Bereit** die Farbe. Der Host wählt die Wappen der Computer beim Hinzufügen oder Bearbeiten. Straßen, Siedlungen und Helden übernehmen die Spielerfarbe. Haltet den Mauszeiger über ein Symbol, um seine Bedeutung zu lesen.

### Lokal spielen

1. Wählt unter **Lokal** 1 bis 6 Spieler und legt unter **Ruhmpunkte zum Sieg** eine ganze Zahl ab 1 fest (Standard 24). Tragt eure Namen ein und wählt jeweils ein Volk. Die Karte lässt sich vor dem Start neu mischen.
2. Wählt **Partie starten**. Das Los bestimmt den Startplatz in der Reihenfolge. Wählt reihum einen goldenen Eckpunkt und daran eine freie Straße. Bestätigt beides gemeinsam. Das erste Dorf wird zur Hauptstadt. Nur Hauptstädte tragen ein Fähnchen. Haus und Zahl 1 stehen für ein Dorf, das Stadttor mit 2 für eine Stadt und die Burg mit 3 für eine Metropole. Der Held beginnt auf einem möglichst nahen freien Feld ohne Gegner. Der letzte Spieler gründet sofort das zweite Dorf mit Straße, dann geht es in umgekehrter Reihenfolge zurück. Das zweite Dorf braucht keine Verbindung zur Hauptstadt. Beide Gründungen sind kostenlos und bringen keinen Pionierbonus. Auch im Solospiel setzt du zweimal.
3. In Runde 1 beginnt der ausgeloste Spieler. Jeder hat zwei unterschiedliche Aktionen hintereinander. Baut zum Beispiel eine Straße und rekrutiert Truppen. Pro Runde darf jeder einmal ziehen oder angreifen und höchstens eine Bauaktion ausführen. Dorfgründung, Siedlungsausbau, Gebäudebau und Magierturmausbau teilen sich die Bauaktion. Der Straßenbau zählt separat. Jede Straße kostet 1 Holz, 1 Stein und eine Aktion. Fehlt Holz oder Stein, kannst du über „Straße bauen“ den fehlenden Rohstoff ertauschen, wenn dein Handel frei ist. Fremde Straßen oder Siedlungen sperren den gemeinsamen Eckpunkt für deine Straße. Damit könnt ihr einander den Weg abschneiden. Das gilt auch für beide kostenlosen Startstraßen.
4. Pro Zug könnt ihr zusätzlich einmal kostenlos handeln. Bestätigt den Tausch am Markt mit **Tauschen** oder lasst den Handelspartner das Angebot annehmen. Im Hotseat gebt ihr nach der zweiten Hauptaktion oder **Runde passen** den Rechner weiter. Die Reihenfolge bleibt auch an der Rundengrenze gleich.
5. **Am Ende jeder Runde** wird der Sieg geprüft. Solo genügt es, das Ruhmziel zu erreichen. Im Mehrspielermodus muss dein Reich für den Ruhmessieg außerdem allein führen.

Für den **Militärsieg** zählen Ruhm und Herrschaftspunkte zusammen. Wer am Rundenende mehr als die Hälfte aller Hauptstädte kontrolliert, erhält 2 Herrschaftspunkte. Bei Verlust der Mehrheit verfallen sie sofort. Erreicht die Summe das eingestellte Ziel, hat der Militärsieg Vorrang. Bei einem Ziel von 24 reichen mit 22 Ruhm schon die ersten 2 Herrschaftspunkte. Mit 18 Ruhm brauchst du 6 Herrschaftspunkte. Solo gibt es keine Herrschaftspunkte.

**Rangboni** bringen je 2 Ruhm für die alleinige Führung in einer Kategorie. Dafür brauchst du mindestens 4 Abschnitte in deiner längsten durchgehenden Straße, 100 Truppenstärke ohne Helden und Boni oder 6 Helden-EP. Bei Gleichstand oder Unterschreiten der jeweiligen Schwelle verlierst du den Bonus. Am Abzweig zählt der längste Weg. Schleifen sind erlaubt, jede Kante zählt einmal. Eine fremde Siedlung unterbricht den Weg. Die Übersicht zeigt die Gesamtzahl der Straßen und die längste Strecke getrennt. Solo kannst du unter **Rangboni aktivieren** dieselben Schwellen nutzen. Die Option ist standardmäßig aus.

### Mit Computerspielern spielen

**Hotseat** · Wähle unter **Lokal** mindestens zwei Plätze aus. Platz 1 ist für dich reserviert. Ab Platz 2 kannst du unter **Spielertyp** für jeden Platz einen Menschen oder einen Computer mit eigener Spielstärke wählen. Name und Volk sind frei wählbar. Computer ziehen automatisch. Die nächste Übergabe zeigt alle ausgeführten Computerzüge zum Aufklappen.

**Online** · Der Host wählt im Raum **+ Computer hinzufügen**, legt Volk und Spielstärke fest und bestätigt mit **Computer hinzufügen**. Über **Ändern** kann er den Platz bis zum Start bearbeiten oder entfernen. Computer sind sofort bereit. Auch ein Host allein kann gegen Computer spielen. Insgesamt stehen sechs Plätze für Menschen und Computer zur Verfügung.

| Spielstärke | Spielweise |
| --- | --- |
| Leicht | Probiert verschiedene bezahlbare Aktionen aus. Blockaden entstehen zufällig. |
| Mittel | Erschließt neue Gebiete, schätzt die Kampfstärke ein und blockiert bevorzugt Felder mit hohem gegnerischem Würfelertrag. |
| Schwer | Beachtet bei Blockaden auch Vorräte, Ersatzquellen, Armeebedarf und Siegchancen der Gegner. Plant Marktgeschäfte und Feldzüge gegen verwundbare Hauptstädte. |

Alle haben dieselben Startbedingungen für ihr Volk, Kosten, Aktionspunkte und Würfelchancen. Auf jeder Stufe können Computer mehrere Einheiten und unterschiedliche Truppenarten in einer Aktion anwerben. Die [Entscheidungen der Computerspieler](docs/COMPUTER.md) sind mit Beispielen beschrieben.

Auf **Schwer** handeln Computer selbstständig am Markt. Sie unterbreiten anderen Reichen keine Angebote. Sie nehmen einen Tausch nur an, wenn sie mehr einlagern können, als sie abgeben. Sie bieten nur Waren über dem Durchschnitt ihrer fünf Grundvorräte und nehmen nur Waren unter diesem Durchschnitt an. Mindestens 80 % des bisherigen Durchschnitts müssen von der abgegebenen Ware übrig bleiben. Gold und Nahrung für den Armeeunterhalt bleiben reserviert. Wer mit Truppen an einer ihrer Siedlungen steht, ihren Helden direkt angreifen kann oder ihre Hauptstadt besetzt, erhält eine Absage. Ihre Spielstärke siehst du in der Spielerübersicht, ihre Aktionen in der Chronik.

Online führt nur der Host Computeraktionen aus. Er prüft für jede Aktion den aktuellen Stand. Sind alle Menschen fertig, ziehen die übrigen Computer schneller. Beim Wiedereinstieg bleiben ihre Spielstärken und die bereits verbrauchten Aktionen erhalten.

### Online spielen

1. Der Host wählt **Online spielen**, legt das Ruhmziel fest und klickt auf **Raum eröffnen**. Er teilt den vierstelligen Code mit den Mitspielern. Auch eine führende Null gehört dazu.
2. Alle anderen menschlichen Spieler geben diesen Code unter **Mit Code beitreten** ein. Jeder wählt selbst einen Spitznamen und sein Volk und bestätigt mit **Bereit**. Über **Auswahl ändern** lässt sich die Wahl wieder öffnen.
3. Der Host kann über **+ Computer hinzufügen** weitere Plätze besetzen. Er startet, sobald alle 2 bis 6 Spieler verbunden und bereit sind. Vor dem Start kann er verwaiste Plätze entfernen. Danach bleiben die Plätze für den Wiedereinstieg reserviert.
4. Der Host lost den Startspieler aus. Während der Gründung setzt jeweils nur das angezeigte Reich sein Dorf mit Straße. Nach beiden Durchgängen ziehen alle gleichzeitig. Der Host erstellt die Karte, würfelt die Ergebnisse aus und prüft jede Aktion in der Reihenfolge, in der sie bei ihm eintrifft. Wenn zwei Reiche dieselbe Straße planen, erhält der zweite Spieler eine Nachricht und behält Holz, Stein und Aktionspunkt. Über **Handel** in der oberen Leiste könnt ihr Angebote annehmen, ablehnen oder zurückziehen.
5. Mit deiner zweiten Aktion endet dein Zug automatisch. Über **Runde beenden** kannst du früher passen. Oben siehst du, wie viele fertig sind und wer noch zieht. Über den Raumcode öffnest du die vollständige Liste. Karte, Chronik und Übersichten bleiben zugänglich, während du wartest. Erst wenn alle fertig sind, folgen Versorgung, Siegprüfung und gegebenenfalls die nächste Runde.

**Bei einer Unterbrechung** versucht das Spiel automatisch, die Verbindung wiederherzustellen. Nach dem Schließen öffnest du das Spiel im selben Browserprofil unter derselben Adresse und wählst **Wieder einsteigen**. Der Host speichert die Partie lokal und muss zum Weiterspielen ebenfalls zurückkehren. Die Gäste speichern ihren persönlichen Zugang. Bei einer ausstehenden Bestätigung gleicht der Host die Nummer der letzten Anfrage ab, damit ein erneuter Versand keine zweite Aktion auslöst. Wer seine Browserdaten löscht, verliert seinen Zugang, beim Host auch den Spielstand.

**Verbindung und Datenschutz.** Für verschiedene Geräte vermittelt der öffentliche PeerServer von PeerJS die Verbindung. WebRTC nutzt die in PeerJS hinterlegten STUN- und TURN-Dienste von Google und PeerJS. Je nach Netzwerk fließen die verschlüsselten Spieldaten direkt oder über einen TURN-Server. Wie bei anderen Direktverbindungen können IP-Adressen für Teilnehmer und Verbindungsdienste sichtbar sein. Nutzt Spitznamen und teilt den kurzen Code nur mit vertrauten Mitspielern. Er kann erraten werden. Im selben Browserprofil können weitere Tabs der Spielseite auch ohne Vermittlungsdienst beitreten. Ein solcher Gastplatz bleibt an diesen Tab gebunden.

### Spielerübersicht und Minilog

Am unteren Bildschirmrand bleibt die **Spielerübersicht** mit einer Zeile pro Reich sichtbar. Die goldene Markierung zeigt im Hotseat das aktive Reich und online dein eigenes. Über **Spalten** wählst du, welche Werte du neben Reich und Ruhm sehen möchtest. Mit einem Klick auf die Überschrift klappst du die Tabelle oder das **Minilog** unabhängig ein und aus. Die Partie speichert diese Einstellungen für jeden Spieler getrennt.

Im **Minilog** siehst du die Zugänge deines Reichs in der aktuellen Runde, zuerst als Summe je Ressource und darunter nach Quelle. Bereits ausgegebene Rohstoffe und Mana zählen weiterhin zu den Zugängen. In Runde 1 siehst du den Startvorrat, das Volksmana und die Erträge des zweiten Startdorfs getrennt. Daneben findest du deine Truppen nach Typ, ihren Bedarf an Gold und Nahrung, die aktuelle Moralstrafe, eine Warnung bei fehlendem Sold und die aktiven Zauber mit ihren Urhebern. Sofortige gegnerische Zauber erscheinen separat mit ihrer Wirkung. Beim Rundenwechsel beginnt die Liste neu.

Die vollständige **Spielerübersicht** öffnest du oben im Spiel, beim Zugwechsel und am Spielende. Im Mehrspielermodus stehen die Herrschaftspunkte neben dem Ruhm. Die Armeestärke entspricht der Kampfkraft im Heldenprofil. Dörfer, Städte und Metropolen zählen jeweils nur in ihrer aktuellen Stufe. Die Tabelle zeigt außerdem die höchste Magierturmstufe, alle Vorräte, Manafarben und aktiven Effekte. Auf kleinen Bildschirmen kannst du durch die Tabelle wischen.

Das Buch öffnet die Spielregeln. Die Krone zeigt die Wertung. Der Browser speichert den letzten lokalen Spielstand und die letzte Onlinepartie getrennt, sofern der Speicher verfügbar ist. **Partie fortsetzen** lädt eine lokale Partie, **Wieder einsteigen** die Onlinepartie.

**Spielversion.** Alle Teilnehmer müssen dieselbe Spielversion verwenden. Beim Versionswechsel können Solo-, Hotseat- und Onlinepartien der vorherigen Version nicht mehr geladen werden. Die Startseite und die Online-Lobby zeigen die aktuelle Version. Ladet bei Abweichungen die Seite neu.

## Entwicklung

Das Spiel lädt die Dateien direkt aus `index.html`. Für Solo und Hotseat sind alle benötigten Dateien im Projekt enthalten. Die Reihenfolge der Stylesheets und Skripte gilt auch für den Offline-Export.

| Bereich | Einstieg |
| --- | --- |
| Spielregeln | [src/game/game.js](src/game/game.js) stellt `World` bereit. `World.act` prüft und verarbeitet Spielbefehle. Die Regeln für Karte, Gebäude, Armeen, Einkommen, Wertung, Kampf, Magie und Handel stehen in eigenen Dateien in [src/game](src/game). |
| Computerspieler | [src/ai](src/ai) trennt Standortwahl, mögliche Aktionen und Entscheidung nach Spielstärke. |
| Mehrspieler | [room.js](src/multiplayer/room.js) prüft Anfragen beim Host. [network.js](src/multiplayer/network.js) verbindet die Browser und verwaltet den Wiedereinstieg. |
| Oberfläche | [src/ui/app.js](src/ui/app.js) verwaltet die Ansicht und Eingaben. Die Ansichten in [src/ui](src/ui) teilen sich den Zustand `view`. `view.game` enthält die Partie. |
| Darstellung | [art.js](src/ui/art.js) zeichnet Karte, Symbole und Wappen. [styles](styles) enthält das CSS, [assets](assets) die Hintergründe, Schriften und die Krone. |
| Auswertung | Die [Anleitung zur Balanceprüfung](docs/AUSWERTUNG.md) beschreibt die getrennt aufrufbaren Versuchsreihen. |

### Tests

- `node --test` prüft mit Node.js 20.1 oder neuer die Spielregeln, Computerentscheidungen, Host-Logik, Dateiverweise und den Export.
- `python3 tests/browser.py` prüft die Einzeldatei in Chromium, unter anderem in einer eingebetteten Ansicht ohne Formularrechte. Dafür sind Python Playwright und Chromium erforderlich.
- `python3 tests/online.py` öffnet getrennte Chromium-Profile und einen lokalen PeerServer. Mit `npm install --prefix /tmp/reiche-peer peer@1.0.2` lässt sich der Server separat installieren. Starte den Test dann mit `PEERJS_BIN=/tmp/reiche-peer/node_modules/.bin/peerjs python3 tests/online.py`. Bei eingeschränkten WebRTC-Netzen kann `PEER_ICE` eine JSON-Liste lokaler TURN-Server angeben.

### Veröffentlichung und Offline-Datei

1. Ändere `version` in [src/game/rules.js](src/game/rules.js). Ein Versionswechsel sperrt ältere Spielstände in allen Modi.
2. Führe `node scripts/release.js` aus. Das Skript setzt in `index.html` den UTC-Zeitstempel und die Versionsangaben für alle Skripte und Stylesheets. Die Startseite zeigt die Berliner Ortszeit an. Auf dem Server hat `Last-Modified` Vorrang vor dem eingebetteten Zeitpunkt.
3. Führe die Tests aus und veröffentliche `index.html` zusammen mit den zugehörigen Verzeichnissen `src`, `styles`, `assets` und `vendor`.
4. Mit `node scripts/export.js > Reiche-der-Alten-Welt.html` kannst du zusätzlich eine einzelne Datei zum Offline-Spielen erzeugen.

### Verbindungen und Lizenzen

Für Onlinepartien nutzt das Spiel [PeerJS 1.5.5](vendor/peerjs.min.js). Für einen eigenen PeerServer lässt sich in `index.html` beispielsweise `<meta name="peer-server" content="https://spiel.example.org/peerjs/">` setzen. `peer-ice` akzeptiert eine JSON-Liste von `RTCIceServer`-Einträgen. Angaben im HTML sind öffentlich.

Die lokalen Schriften [Cinzel](assets/fonts/Cinzel-LICENSE.txt) und [Source Sans 3](assets/fonts/SourceSans-LICENSE.txt) stehen unter der SIL Open Font License.
