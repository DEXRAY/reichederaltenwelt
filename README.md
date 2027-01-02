# Reiche der Alten Welt

[Spielregeln](docs/REGELN.md) · [Computerspieler](docs/COMPUTER.md) · [Entwicklung](docs/ENTWICKLUNG.md) · [Balance prüfen](docs/AUSWERTUNG.md)

## Browserspiel starten

Öffne **[Reiche der Alten Welt](https://dexray.github.io/reichederaltenwelt/)** oder die Datei **[index.html](index.html)** in einem aktuellen Browser. Solo und Hotseat funktionieren offline, ohne Installation oder Konto. Wenn dein Browser lokale Dateien blockiert, starte im Projektordner `python3 -m http.server 3000 --bind 127.0.0.1` und öffne `http://127.0.0.1:3000`.

### Spielerfarbe und Wappen

Klickt vor dem Start auf den Schild neben dem Spielernamen. Wählt eine der sechs Farben und ein Motiv. Lokal tauschen zwei Plätze bei Bedarf ihre Farben. Online reserviert **Bereit** die Farbe. Der Host wählt die Wappen der Computer beim Hinzufügen oder Bearbeiten. Straßen, Siedlungen und Helden übernehmen die Spielerfarbe. Haltet den Mauszeiger über ein Symbol, um seine Bedeutung zu lesen.

### Lokal spielen

1. Wählt unter **Lokal** 1 bis 6 Spieler und legt unter **Ruhmpunkte zum Sieg** die Länge der Partie fest. Zur Auswahl stehen **Aufstieg** (24, Standard), **Blütezeit** (36) und **Legende** (48). Ihr könnt auch jede andere ganze Zahl ab 1 eintragen. Tragt eure Namen ein und wählt jeweils ein Volk. Die Startseite zeigt allen, die das Spiel in derselben Viertelstunde öffnen, dieselbe Karte. **Karte mischen** verteilt sie neu. Mit **Karte ändern** wählt ihr ein Beispiel, stellt die sieben [Regler](docs/REGELN.md#karten) ein oder gebt einen Kartencode ein.
2. Wählt **Partie starten**. Setzt in der ausgelosten Reihenfolge jeweils einen goldenen Eckpunkt und daran eine freie Straße. Bestätigt beides gemeinsam. Auch im Solospiel setzt du zweimal.
3. Jeder hat pro Runde normalerweise zwei unterschiedliche Aktionen und kann zusätzlich einmal kostenlos handeln. Fehlt Holz oder Stein für eine Straße, kannst du über „Straße bauen“ den Rohstoff ertauschen, wenn dein Handel frei ist. Bestätigt den Tausch am Markt mit **Tauschen** oder lasst den Handelspartner das Angebot annehmen.
4. Im Hotseat gebt ihr nach der zweiten Hauptaktion oder **Passen** den Rechner weiter. Am Ende jeder Runde wird der Sieg geprüft.

Solo kannst du unter **Rangboni aktivieren** dieselben Boni wie im Mehrspielermodus nutzen. Die Option ist standardmäßig aus.

Das [Zauberbuch](docs/REGELN.md#magie) erklärt Kosten, Varianten und Dauer. Gründung, Aktionen und Siegbedingungen stehen unter [Spielablauf und Sieg](docs/REGELN.md#spielablauf-und-sieg).

### Mit Computerspielern spielen

**Hotseat** · Wähle unter **Lokal** mindestens zwei Plätze aus. Platz 1 ist für dich reserviert. Ab Platz 2 kannst du unter dem Namen für jeden Platz einen Menschen oder einen Computer (KI) mit eigener Spielstärke wählen. Startmana und Boni eines Computervolks stehen hinter dem Buchsymbol. Volk und Name sind frei wählbar. Ohne eigenen Namen heißt ein Computer nach Spielstärke und Volk, etwa Lehrling Torek oder Königin Faye. Computer ziehen automatisch. Die nächste Übergabe zeigt alle ausgeführten Computerzüge zum Aufklappen.

**Online** · Der Host wählt im Raum **+ Computer hinzufügen**, legt Volk und Spielstärke fest und bestätigt mit **Computer hinzufügen**. Über **Ändern** kann er den Platz bis zum Start bearbeiten oder entfernen. Computer sind sofort bereit. Auch ein Host allein kann gegen Computer spielen. Insgesamt stehen sechs Plätze für Menschen und Computer zur Verfügung.

Zur Wahl stehen **Leicht**, **Mittel**, **Schwer**, **Sehr schwer** und **Extrem**. Extrem rechnet vor jeder Aktion voraus und braucht dafür je nach Gerät einige Sekunden pro Runde. Alle Stufen haben dieselben Startbedingungen für ihr Volk, Kosten, Aktionspunkte und Würfelchancen. Wie sie sich unterscheiden und wann sie einen Handel annehmen, steht unter [Computerspieler](docs/COMPUTER.md). Ihre Spielstärke siehst du in der Spielerübersicht, ihre Aktionen in der Chronik.

Online führt nur der Host Computeraktionen aus. Er prüft für jede Aktion den aktuellen Stand. Sind alle Menschen fertig, ziehen die übrigen Computer schneller. Beim Wiedereinstieg bleiben ihre Spielstärken und die bereits verbrauchten Aktionen erhalten.

### Online spielen

1. Der Host wählt **Online spielen**, legt das Ruhmziel fest und klickt auf **Raum eröffnen**. Er teilt den vierstelligen Raumcode mit den Mitspielern. Auch eine führende Null gehört dazu.
2. Alle sehen im Raum die Karte und ihren Code. Der Raum übernimmt zuerst die Karte der Startseite. Bis zum Start kann der Host sie mit **Karte ändern** wechseln. Danach müssen alle Menschen erneut bestätigen, dass sie bereit sind.
3. Alle anderen menschlichen Spieler geben den Raumcode unter **Mit Code beitreten** ein. Jeder wählt selbst einen Spitznamen und sein Volk und bestätigt mit **Bereit**. Über **Auswahl ändern** lässt sich die Wahl wieder öffnen.
4. Der Host kann über **+ Computer hinzufügen** weitere Plätze besetzen. Er startet, sobald alle 2 bis 6 Spieler verbunden und bereit sind. Vor dem Start kann er verwaiste Plätze entfernen. Danach bleiben die Plätze für den Wiedereinstieg reserviert.
5. Der Host lost den Startspieler aus. Während der Gründung setzt jeweils nur das angezeigte Reich sein Dorf mit Straße. Nach beiden Durchgängen ziehen alle gleichzeitig. Der Host würfelt die Ergebnisse aus und prüft jede Aktion in der Reihenfolge, in der sie bei ihm eintrifft. Wenn zwei Reiche dieselbe Straße planen, erhält der zweite Spieler eine Nachricht und behält Holz, Stein und Aktionspunkt. Über **Handel** in der oberen Leiste könnt ihr Angebote annehmen, ablehnen oder zurückziehen.
6. Mit dem letzten Aktionspunkt endet dein Zug automatisch. Über **Beenden** kannst du früher passen. Oben siehst du, wie viele fertig sind und wer noch zieht. Über den Raumcode öffnest du die vollständige Liste. Karte, Chronik und Übersichten bleiben zugänglich, während du wartest. Erst wenn alle fertig sind, folgen Versorgung, Siegprüfung und gegebenenfalls die nächste Runde.

**Bei einer Unterbrechung** versucht das Spiel automatisch, die Verbindung wiederherzustellen. Nach dem Schließen öffnest du das Spiel im selben Browserprofil unter derselben Adresse und wählst **Wieder einsteigen**. Der Host speichert die Partie lokal und muss zum Weiterspielen ebenfalls zurückkehren. Die Gäste speichern ihren persönlichen Zugang. Bei einer ausstehenden Bestätigung gleicht der Host die Nummer der letzten Anfrage ab, damit ein erneuter Versand keine zweite Aktion auslöst. Wer seine Browserdaten löscht, verliert seinen Zugang, beim Host auch den Spielstand.

**Verbindung und Datenschutz.** Für verschiedene Geräte vermittelt der öffentliche PeerServer von PeerJS die Verbindung. WebRTC nutzt die in PeerJS hinterlegten STUN- und TURN-Dienste von Google und PeerJS. Je nach Netzwerk fließen die verschlüsselten Spieldaten direkt oder über einen TURN-Server. Wie bei anderen Direktverbindungen können IP-Adressen für Teilnehmer und Verbindungsdienste sichtbar sein. Nutzt Spitznamen und teilt den kurzen Code nur mit vertrauten Mitspielern. Er kann erraten werden. Im selben Browserprofil können weitere Tabs der Spielseite auch ohne Vermittlungsdienst beitreten. Ein solcher Gastplatz bleibt an diesen Tab gebunden.

### Karte bewegen und vergrößern

- **Maus** — Das Mausrad vergrößert die Karte an der Stelle des Zeigers. Mit gedrückter Taste ziehst du sie.
- **Finger** — Zwei Finger vergrößern, verkleinern und verschieben die Karte. Auf der vergrößerten Karte genügt zum Verschieben einer.
- **Tasten** — `+` und `-` ändern die Größe, `0` zeigt die ganze Karte, die Pfeiltasten verschieben sie.

Über die Knöpfe am Kartenrand springst du zu deinem Helden oder zurück zur ganzen Karte. Der gewählte Ausschnitt bleibt beim Ziehen und Bauen erhalten. Jeder Ort hat einen festen Namen. In der Bauübersicht und in der Siedlungsverwaltung zeigt eine kleine Karte, wo er liegt. Ein Klick darauf führt dich hin.

### Gegner einschätzen

Die Kampfkraft allein täuscht, weil Konter, Zauber und Boni in der Verteidigung fehlen. Deshalb rechnet das Spiel für jeden gegnerischen Helden ein Duell in beide Richtungen aus. Ein Zeichen am Helden auf der Karte fasst es zusammen: ein grüner Kreis mit Pfeil heißt überlegen, ein gelbes Quadrat ausgeglichen, eine rote Raute gefährlich. In der Spielerübersicht steht unter **Duell** zuerst deine Siegchance als Angreifer, dann die des Gegners. Ein Klick auf den Helden zeigt beides genauer und auf Wunsch seine **Reichweite** auf der Karte.

Ein gestrichelter Aktionsknopf nennt, was dir für die günstigste Möglichkeit noch fehlt. Er lässt sich trotzdem öffnen.

Ein kleines **Buchsymbol** blendet die Regel zu einer Stelle ein, etwa zum Kampf, zum Ausbau oder zum Magierturm. Mit der Maus genügt es, darauf zu zeigen. Ein Klick oder Antippen hält den Text offen.

### Spielerübersicht und Botenbericht

Am unteren Bildschirmrand zeigt die **Spielerübersicht** über die ganze Breite eine Zeile pro Reich, auch mit Truppen nach Art, Rohstoffen und aktiven Effekten. Auf breiten Bildschirmen kommen Siedlungsstufen und Mana hinzu. Die goldene Markierung zeigt im Hotseat das aktive Reich und online dein eigenes. Über **Spalten** wählst du, welche Werte du neben Reich und Ruhm sehen möchtest. Mit einem Klick auf die Überschrift klappst du die Tabelle ein und aus. Auf kleinen Bildschirmen ist sie anfangs eingeklappt, damit Karte und Aktionen Platz haben. Die Partie speichert diese Einstellungen für jeden Spieler getrennt.

In der Seitenleiste neben der Karte stehen unter deinem Helden Ertrag, Unterhalt und die vier dringendsten Meldungen, Nachteile zuerst. Der Knopf **Botenbericht** zählt neue Ereignisse. Ab einer Siegchance von 50 % für einen Angreifer trägt er das Zeichen **Gefahr**. Dahinter steht ausführlich, was dein Reich betrifft:

- **Ertrag** zeigt die Zugänge der aktuellen Runde als Summe und nach Quellen, dazu entgangene Erträge. Bereits ausgegebene Rohstoffe und Mana zählen weiterhin mit.
- **Lage** zeigt, was gerade gilt: Gegner, die deinen Helden oder deine Hauptstadt mit Aussicht auf Erfolg erreichen, besetzte Hauptstädte, die Mehrheit der Hauptstädte, wirkende Zauber mit ihren Urhebern, die Moralstrafe, fehlenden Sold oder fehlende Nahrung sowie Heer und Unterhalt. Vorteile sind grün, Nachteile rot.
- **Diese Runde** und **Letzte Runde** listen getrennt deine Angriffe und Zauber, Angriffe und Zauber gegen dich, Verluste durch Hunger und jede eroberte Hauptstadt, jeweils mit Kampfwerten und Verlusten beider Seiten. **Neu** markiert, was andere seit dem Ende deines letzten Zuges getan haben.

In Runde 1 siehst du beim Ertrag Startvorrat, Volksmana und die Erträge des zweiten Startdorfs getrennt. Die **Chronik** ist das Protokoll aller Reiche. Sie enthält jede Runde in der Reihenfolge der Züge, das Neueste steht unten. **Chronik kopieren** legt sie mit Spielversion, Völkern und Ruhm als Text in die Zwischenablage, zum Beispiel für Fragen an eine KI.

Die vollständige **Spielerübersicht** öffnest du oben im Spiel, beim Zugwechsel und am Spielende. Im Mehrspielermodus stehen die Herrschaftspunkte neben dem Ruhm. Die Armeestärke entspricht der Kampfkraft im Heldenprofil. Dörfer, Städte und Metropolen zählen jeweils nur in ihrer aktuellen Stufe. Die Tabelle zeigt außerdem die höchste Magierturmstufe, alle Vorräte, Manafarben und aktiven Effekte. Auf kleinen Bildschirmen kannst du durch die Tabelle wischen.

Das Buch öffnet die Spielregeln. Die Krone zeigt die Wertung mit Anzahl und Punkten je Ruhmquelle. Der Browser speichert den letzten lokalen Spielstand und die letzte Onlinepartie getrennt, sofern der Speicher verfügbar ist. **Partie fortsetzen** lädt eine lokale Partie, **Wieder einsteigen** die Onlinepartie.

**Spielversion.** Alle Teilnehmer müssen dieselbe Spielversion verwenden. Beim Versionswechsel können Solo-, Hotseat- und Onlinepartien der vorherigen Version nicht mehr geladen werden. Die Startseite und die Online-Lobby zeigen die aktuelle Version. Ladet bei Abweichungen die Seite neu.
