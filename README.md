# Reiche der Alten Welt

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
| Leicht | Probiert verschiedene bezahlbare Aktionen aus. |
| Mittel | Erschließt neue Gebiete und schätzt vor Kämpfen die Stärke der Gegner ein. |
| Schwer | Berücksichtigt zusätzlich Versorgung und Marktgeschäfte, greift gezielt führende Reiche an und plant Feldzüge gegen verwundbare Hauptstädte. |

Alle haben dieselben Startbedingungen für ihr Volk, Kosten, Aktionspunkte und Würfelchancen. Computer handeln selbstständig am Markt. Sie unterbreiten anderen Reichen keine Angebote. Sie nehmen einen Tausch nur an, wenn sie mehr einlagern können, als sie abgeben. Sie bieten nur Waren über dem Durchschnitt ihrer fünf Grundvorräte und nehmen nur Waren unter diesem Durchschnitt an. Mindestens 80 % des bisherigen Durchschnitts müssen von der abgegebenen Ware übrig bleiben. Gold und Nahrung für den Armeeunterhalt bleiben reserviert. Wer mit Truppen an einer ihrer Siedlungen steht, ihren Helden direkt angreifen kann oder ihre Hauptstadt besetzt, erhält eine Absage. Ihre Spielstärke siehst du in der Spielerübersicht, ihre Aktionen in der Chronik.

Online führt nur der Host Computeraktionen aus. Er prüft für jede Aktion den aktuellen Stand. Sind alle Menschen fertig, ziehen die übrigen Computer schneller. Beim Wiedereinstieg bleiben ihre Spielstärken und die bereits verbrauchten Aktionen erhalten.

### Online spielen

1. Der Host wählt **Online spielen**, legt das Ruhmziel fest und klickt auf **Raum eröffnen**. Er teilt den vierstelligen Code mit den Mitspielern. Auch eine führende Null gehört dazu.
2. Alle anderen menschlichen Spieler geben diesen Code unter **Mit Code beitreten** ein. Jeder wählt selbst einen Spitznamen und sein Volk und bestätigt mit **Bereit**. Über **Auswahl ändern** lässt sich die Wahl wieder öffnen.
3. Der Host kann über **+ Computer hinzufügen** weitere Plätze besetzen. Er startet, sobald alle 2 bis 6 Spieler verbunden und bereit sind. Vor dem Start kann er verwaiste Plätze entfernen. Danach bleiben die Plätze für den Wiedereinstieg reserviert.
4. Der Host lost den Startspieler aus. Während der Gründung setzt jeweils nur das angezeigte Reich sein Dorf mit Straße. Nach beiden Durchgängen ziehen alle gleichzeitig. Der Host erstellt die Karte, würfelt die Ergebnisse aus und prüft jede Aktion in der Reihenfolge, in der sie bei ihm eintrifft. Wenn zwei Reiche dieselbe Straße planen, erhält der zweite Spieler eine Nachricht und behält Holz und Aktionspunkt. Über **Handel** in der oberen Leiste könnt ihr Angebote annehmen, ablehnen oder zurückziehen.
5. Mit deiner zweiten Aktion endet dein Zug automatisch. Über **Runde beenden** kannst du früher passen. Oben siehst du, wie viele fertig sind und wer noch zieht. Über den Raumcode öffnest du die vollständige Liste. Karte, Chronik und Übersichten bleiben zugänglich, während du wartest. Erst wenn alle fertig sind, folgen Versorgung, Siegprüfung und gegebenenfalls die nächste Runde.

**Bei einer Unterbrechung** versucht das Spiel automatisch, die Verbindung wiederherzustellen. Nach dem Schließen öffnest du das Spiel im selben Browserprofil unter derselben Adresse und wählst **Wieder einsteigen**. Der Host speichert die Partie lokal und muss zum Weiterspielen ebenfalls zurückkehren. Die Gäste speichern ihren persönlichen Zugang. Bei einer ausstehenden Bestätigung gleicht der Host die Nummer der letzten Anfrage ab, damit ein erneuter Versand keine zweite Aktion auslöst. Wer seine Browserdaten löscht, verliert seinen Zugang, beim Host auch den Spielstand.

**Verbindung und Datenschutz.** Für verschiedene Geräte vermittelt der öffentliche PeerServer von PeerJS die Verbindung. WebRTC nutzt die in PeerJS hinterlegten STUN- und TURN-Dienste von Google und PeerJS. Je nach Netzwerk fließen die verschlüsselten Spieldaten direkt oder über einen TURN-Server. Wie bei anderen Direktverbindungen können IP-Adressen für Teilnehmer und Verbindungsdienste sichtbar sein. Nutzt Spitznamen und teilt den kurzen Code nur mit vertrauten Mitspielern. Er kann erraten werden. Im selben Browserprofil können weitere Tabs der Spielseite auch ohne Vermittlungsdienst beitreten. Ein solcher Gastplatz bleibt an diesen Tab gebunden.

### Spielerübersicht und Minilog

Am unteren Bildschirmrand bleibt die **Spielerübersicht** mit einer Zeile pro Reich sichtbar. Die goldene Markierung zeigt im Hotseat das aktive Reich und online dein eigenes. Über **Spalten** wählst du, welche Werte du neben Reich und Ruhm sehen möchtest. Mit einem Klick auf die Überschrift klappst du die Tabelle oder das **Minilog** unabhängig ein und aus. Die Partie speichert diese Einstellungen für jeden Spieler getrennt.

Im **Minilog** siehst du die Zugänge deines Reichs in der aktuellen Runde, zuerst als Summe je Ressource und darunter nach Quelle. Bereits ausgegebene Rohstoffe und Mana zählen weiterhin zu den Zugängen. In Runde 1 siehst du den Startvorrat, das Volksmana und die Erträge des zweiten Startdorfs getrennt. Daneben findest du deine Truppen nach Typ, ihren Bedarf an Gold und Nahrung, die aktuelle Moralstrafe, eine Warnung bei fehlendem Sold und die aktiven Zauber mit ihren Urhebern. Sofortige gegnerische Zauber erscheinen separat mit ihrer Wirkung. Beim Rundenwechsel beginnt die Liste neu.

Die vollständige **Spielerübersicht** öffnest du oben im Spiel, beim Zugwechsel und am Spielende. Im Mehrspielermodus stehen die Herrschaftspunkte neben dem Ruhm. Die Armeestärke entspricht der Kampfkraft im Heldenprofil. Dörfer, Städte und Metropolen zählen jeweils nur in ihrer aktuellen Stufe. Die Tabelle zeigt außerdem die höchste Magierturmstufe, alle Vorräte, Manafarben und aktiven Effekte. Auf kleinen Bildschirmen kannst du durch die Tabelle wischen.

Das Buch öffnet die Spielregeln. Die Krone zeigt die Wertung. Der Browser speichert den letzten lokalen Spielstand und die letzte Onlinepartie getrennt, sofern der Speicher verfügbar ist. **Partie fortsetzen** lädt eine lokale Partie, **Wieder einsteigen** die Onlinepartie.

**Spielversion.** Ab Version 1.6 müssen alle Teilnehmer exakt dieselbe Spielversion verwenden. Beim Versionswechsel können Solo-, Hotseat- und Onlinepartien der vorherigen Version nicht mehr geladen werden. Die Startseite und die Online-Lobby zeigen die aktuelle Version. Ladet bei Abweichungen die Seite neu.

### Umfang des Prototyps

Auf 91 Hexfeldern spielen fünf Völker mit jeweils einem festen Helden. Es gibt fünf Grundrohstoffe, fünf Manafarben, 25 Zauber, vier Truppenarten, zwölf Gebäudetypen und neun Technologien. Veredelung, Verträge, die globale Bedrohungsleiste und weitere Siegarten aus dem Konzept sind noch offen.

### Völker und Startvorräte

Alle starten mit je 1 Holz, Stein, Nahrung, Erz und Gold sowie 2 Mana der Volksfarbe und je 1 Mana der beiden benachbarten Farben. Die obere Leiste zeigt nur diese drei nutzbaren Farben. Das zweite Startdorf gibt zusätzlich je 1 Einheit pro angrenzendem Produktionsfeld. Zwei Wälder und eine Manaquelle bringen zusammen 2 Holz und 1 zufälliges Mana aus dem eigenen Manakreis. Mindestens eines der beiden Startdörfer muss ein Produktionsfeld erschließen. Der Held erhält sein Mana nur zum Start. Weitere Manaerträge kommen aus Manaquellen, Magiertürmen, dem Waldbonus der Elfen oder Ereignissen. Jedes Volk kann auf seinem eigenen Weg bis zu 3 zusätzliche Ruhmpunkte verdienen.

| Volk | Startbonus | Fähigkeit | Zusätzlicher Ruhm |
| --- | --- | --- | --- |
| Menschen | 2 Licht, 1 Natur, 1 Arkan | +10 Kampfkraft | +1 für die zweite, dritte und vierte Stadt oder Metropole |
| Elfen | 2 Natur, 1 Feuer, 1 Licht | +1 Bewegung, in geraden Runden +1 Naturmana mit Wald | +1 bei 4, 5 und 6 erschlossenen Feldarten mit Produktion |
| Zwerge | 2 Arkan, 1 Licht, 1 Schatten | +10 Kampfkraft, Gebirge kosten 1 Schritt, in geraden Runden +1 Erz mit Gebirge | +1 je abgeschlossenem Forschungszweig |
| Orks | 2 Feuer, 1 Schatten, 1 Natur | +10 Kampfkraft und 1 zusätzliche Miliz je Rekrutierung | +1 für jede erstmals besiegte Ruinenstufe (maximal 3) |
| Schattenelfen | 2 Schatten, 1 Arkan, 1 Feuer | Schattenzauber kosten 1 Mana weniger, mindestens 1 | +1 je Stufe des höchsten Magierturms |

### Wirtschaft und Gebäude

- **Karte und Dörfer** — Gemischt werden 15 Wälder, 13 Hügelländer, 15 Kornfelder, 11 Gebirge, 7 Goldminen, 15 Manaquellen, 14 Ruinen und 1 Drachenhort. Auf den anfänglich 76 Produktionsfeldern liegen je viermal die 2 und 12, die übrigen Zahlen von 3 bis 11 außer der 7 jeweils acht- oder neunmal. Ab Runde 2 fallen dreimal zwei Würfel. Bei jedem Treffer erhält jede angrenzende Siedlung ihren eigenen Ertrag. Das gilt auch für mehrere Siedlungen desselben Reichs und für wiederholte Treffer. Eine 7 löst ein Ereignis aus. Ab der vierten eigenen Siedlung kostet eine Gründung 1 Gold extra, ab der siebten zusätzlich 1 Erz.
- **Siedlungsabstand** — Dörfer, Städte, Metropolen und Hauptstädte aller Reiche müssen mindestens zwei Straßenlängen auseinanderliegen. Auch unbebaute Kanten zählen. Von den drei Eckpunkten rund um eine Y-Kreuzung dürfen höchstens zwei besiedelt sein. Beim Gründen markiert ein goldenes Plus freie Bauplätze am eigenen Netz und ein rotes Kreuz gesperrte Plätze. Die Regeln gelten auch für Computerspieler.
- **Städte und Metropolen** — Der Ausbau richtet sich nach der Zahl deiner eigenen Siedlungen. Nach jedem Ausbau brauchst du von jeder kleineren Stufe noch mindestens genauso viele. Die ausgebaute Siedlung selbst zählt nicht mehr als kleinere Stufe. Der Abstand zu anderen Städten und die Orte der Mitspieler spielen dabei keine Rolle. Das Baumenü zeigt deinen Bestand und bei gesperrtem Ausbau, was noch fehlt. Dieselbe Regel gilt für Computerspieler.

| Ausbau zur | Außer diesem Ort mindestens vorhanden |
| --- | --- |
| 1. Stadt | 1 Dorf |
| 2. Stadt | 2 Dörfer |
| 3. Stadt | 3 Dörfer |
| 1. Metropole | 1 Stadt und 1 Dorf |
| 2. Metropole | 2 Städte und 2 Dörfer |

- **Pionierdörfer** — Bei zwei neuen Produktionsfeldern bekommst du nach der Bezahlung 1 Holz. Bei drei neuen Feldern erhältst du zusätzlich 1 Ertrag eines zufällig ausgewählten neuen Feldes. Nur erstmals für dein Reich erschlossene Felder mit Würfelzahl zählen.
- **Feldertrag** — Ein Dorf und eine Stadt am selben Wald bringen bei einem Treffer 3 Holz, bei zwei Treffern 6 Holz. Grenzt außerdem eine fremde Metropole an diesen Wald, erhält deren Reich pro Treffer 2 Holz. Die Erträge zählen auch bei bereits erschlossenen Feldern. Klicke auf ein Feld, um unter **Dein Ertrag** die Summe deiner angrenzenden Siedlungen pro Treffer zu sehen.
- **Blockade** — Steht beim Würfeln ein Held auf einem Feld, erhalten nur die angrenzenden Siedlungen seines Reichs den Feldertrag. Das gilt auch für Manaquellen. Für die anderen Reiche lösen diese Würfe auf dem besetzten Feld auch keine Forschungsboni aus. Gebäude wie Bauernhöfe produzieren wie gewohnt. Ein roter Ring um die Zahl zeigt dir blockierte Felder deiner Siedlungen. Im Minilog siehst du entgangene Erträge und den Verursacher. Sobald der Held das Feld verlässt, zählen neue Treffer wieder für alle.

| Siedlung | Bauplätze | Einheiten pro angrenzendem Feld und Treffer |
| --- | ---: | ---: |
| Dorf | 1 | 1 |
| Stadt | 2 | 2 |
| Metropole | 4 | 2 |

Die Hauptstadt hat dieselben Werte wie jede andere Siedlung ihrer Stufe.

| Bauvorhaben | Grundkosten |
| --- | --- |
| Straße | 1 Holz, 1 Stein |
| Dorf | 2 Holz, 1 Stein, 2 Nahrung |
| Stadt | 2 Holz, 3 Stein, 2 Nahrung |
| Metropole | 4 Holz, 4 Stein, 3 Gold |

Die beiden Startdörfer und ihre Straßen bleiben kostenlos.

- **Baumenü** — „Bauen“ zeigt für jede Siedlung die freien Bauplätze, die Nachbarfelder und die vorhandenen Gebäude. „Ausbauen“ führt den Ausbau sofort für 1 AP zu den angezeigten Kosten aus. „Gebäude“ öffnet direkt die Auswahl einschließlich möglicher Magierturmausbauten.
- **Gebäude** — Baue höchstens ein Produktionsgebäude je Rohstoff und einen Turm je Siedlung. Rohstoffgebäude liefern in jeder geraden Runde 1 Einheit. Die Siedlungsgröße ändert nur den Feldertrag und die Zahl der Bauplätze. Die grüne Markierung am Gebäudenamen zeigt das erforderliche Nachbarfeld mit Kartensymbol und Namen, etwa „Nur mit Wald“ beim Sägewerk. Ohne passendes Nachbarfeld erscheint das Gebäude gar nicht. Das gilt auch für die Schmiede, die ein Gebirge braucht. Magiertürme benötigen keine Manaquelle und haben ihren eigenen Ertragsplan. Für den Schießplatz brauchst du eine Kaserne im Reich, für den Stall zusätzlich eine Schmiede. Beide dürfen in verschiedenen eigenen Siedlungen stehen. Die Tabelle unter der Bauauswahl zeigt fehlende Voraussetzungen und Vorräte.
- **Forschung** — Handelsgilden liefern in geraden Runden 1 Gold bei mindestens einem eigenen Feldtreffer. Bankwesen bringt alle drei Runden 1 Gold. Forstwirtschaft bringt 1 Holz bei einem Waldtreffer und 1 Stein bei einem Hügellandtreffer. Manaspeicher bringt 1 Mana bei einem Treffer auf einer Manaquelle. Jeder dieser Boni gilt einmal je Sorte und Runde.
- **Handel und Zauber** — Beim Öffnen schlägt der Handel den häufigsten Rohstoff zur Abgabe und den knappsten zum Kauf vor. Bei Gleichstand zählt die Reihenfolge der Vorratsleiste. Beide Waren lassen sich ändern. Am Markt tauschst du 4 gleiche Waren gegen 1 andere. Mit einem Marktplatz kannst du zweimal, mit zwei Marktplätzen dreimal 3 gleiche Waren gegen je 1 andere tauschen. Ab dem dritten Marktplatz gilt 2 zu 1 mit bis zu drei Tauschpaaren. Auch die beiden abgegebenen Waren dürfen verschieden sein. Für 6 gegen 3 wählst du den größten Umfang und legst pro Zeile zwei Waren und das gewünschte Ergebnis fest. Alle abgegebenen Waren müssen vor dem Handel vorhanden sein. Drei Marktplätze sind das Maximum im Reich. Mit Mitspielern vereinbart ihr eigene Mengen. Ein einfacher Rohstoffzauber kostet eine Aktion und bringt 1 Einheit. Zeitfalte ergänzt nur erschlossene Grundwaren, von denen du weniger als 3 hast.
- **Lager** — Nutze Überschüsse bis zum Rundenende. Nach der Versorgung bleiben je Rohstoff höchstens 7 plus die Anzahl deiner Siedlungen, maximal 16. Je Manafarbe bleiben 5 plus 2 pro Stufe des höchsten Turms. Die Vorratsleiste zeigt für jeden Rohstoff und jede Manafarbe den Bestand und das aktuelle Lagerlimit, zum Beispiel 4/8 Holz. Sie markiert drohenden Verfall. Die Chronik zeigt die tatsächlichen Verluste.

### Magie

Der Manakreis verbindet Licht (weiß), Arkan (blau), Schatten (violett), Feuer (rot) und Natur (grün) wieder mit Licht. Jedes Volk beherrscht seine eigene Schule und die beiden direkten Nachbarn. Menschen können also Licht, Arkan und Natur wirken. Manaquellen verteilen jede Einheit einzeln mit 50 % auf die Volksfarbe und je 25 % auf die beiden Nachbarfarben. Das gilt bei Produktion, Pionierbonus und Bewegung. Der Turm und das regelmäßige Volksmana liefern direkt die eigene Farbe.

| Zauberstufe | Eigene Schule | Nachbarschule |
| --- | --- | --- |
| Grundzauber | Ohne Turm | Turm I |
| I | Turm I | Turm II |
| II | Turm II | Turm III |
| III | Turm III | Gesperrt |

Das Zaubermenü zeigt die für das Volk nötige Turmstufe an. Es zählt der höchste eigene Turm. Baue Stufe I als Gebäude und öffne danach die Siedlung für den Ausbau. Jede Stufe kostet die Bauaktion dieser Runde. Der Turm belegt immer nur einen Bauplatz.

| Turm | Standort und Reich | Kosten dieser Stufe | Ertrag |
| --- | --- | --- | --- |
| I | Ab Dorf | 2 Holz, 2 Stein, 1 Gold | 1 Volksmana in geraden Runden |
| II | Stadt oder Metropole, mindestens 2 Siedlungen | 4 Stein, 2 Erz, 3 Gold | 1 Volksmana pro Runde, ermöglicht Kampfmagier |
| III | Metropole, mindestens 3 Siedlungen | 4 Stein, 4 Erz, 4 Gold | 1 Volksmana pro Runde, stärkste Zauber, einmalig 2 Ruhm pro Reich |

### Rekrutierung und Versorgung

Jedes Heer beginnt mit zwei Milizen. Der Zauber **Wolfsrudel** ruft drei weitere Milizen. Für **1 Aktionspunkt** kannst du mehrere Truppenarten gleichzeitig anwerben. Wähle je Typ eine Anzahl aus. Die Obergrenzen gelten für jede Truppenart einzeln und berücksichtigen alle eigenen Siedlungen. Vor dem Bestätigen siehst du die Gesamtkosten, fehlende Vorräte und den künftigen Unterhalt. Orks erhalten pro Aktion eine zusätzliche Miliz. Eine Kaserne stellt außerdem jede dritte Runde eine Miliz, wenn das Heer weniger als 5 Einheiten hat. Weitere Kasernen erhöhen das Rekrutierungslimit.

| Truppenart | Voraussetzung | Höchstmenge je Aktion |
| --- | --- | --- |
| Miliz | Keine | 1 + 1 je Kaserne |
| Bogenschütze | Kaserne und Schießplatz | 1 je Schießplatz |
| Kampfmagier | 2 Siedlungen, darunter eine Stadt oder Metropole, Kaserne und Magierturm II | 1 je Magierturm ab Stufe II |
| Ritter | 2 Siedlungen, darunter eine Stadt oder Metropole, Kaserne, Schmiede und Stall | 1 je Stall |

Ein **Kampfmagier** kostet 2 Gold und 1 Mana des eigenen Volkes. Alle fünf Varianten haben 42 Grundstärke.

| Volk | Kampfmagier | Benötigtes Mana |
| --- | --- | --- |
| Menschen | Sonnenmagier | 1 Lichtmana |
| Elfen | Dornensänger | 1 Naturmana |
| Zwerge | Runenschmied | 1 Arkanmana |
| Orks | Glutschamane | 1 Feuermana |
| Schattenelfen | Nachtweber | 1 Schattenmana |

Am Rundenende kostet jede angefangene Gruppe aus drei Einheiten einen Rohstoff. Ritter und Kampfmagier zählen doppelt. **Logistik** senkt den Gesamtbedarf auf zwei Drittel, aufgerundet. Die Hälfte zahlst du in Gold, die andere Hälfte in Nahrung. Bei ungeradem Bedarf zahlst du ein Gold mehr.

| Gesamtbedarf | Gold | Nahrung |
| ---: | ---: | ---: |
| 1 | 1 | 0 |
| 2 | 1 | 1 |
| 3 | 2 | 1 |
| 4 | 2 | 2 |

Beide Beträge stehen vor den Verlusten fest. Die Abrechnung erfolgt vor der nächsten Produktion.

- **Hunger** kostet dich je fehlender Nahrung eine Einheit. Zuerst gehen Milizen, dann Bogenschützen, dann Kampfmagier und zuletzt Ritter.
- **Fehlender Sold** schwächt alle Truppen in der gesamten Folgerunde, auch neue Rekruten. Fehlt 1 von 2 Gold, sinkt ihre Kampfkraft um 25 %. Fehlt der gesamte Sold, sinkt sie um 50 %. Das gilt für Angriff und Verteidigung einschließlich der Einheitenboni. Held, Gelände und Befestigungen bleiben unverändert. Am nächsten Rundenende wird die Moral neu berechnet.

### Kämpfe und Abenteuer

Zieht dein Held auf ein freies Ressourcenfeld, erhältst du **2 Einheiten** des dortigen Rohstoffs oder Manas. Nur das Zielfeld gibt einen Ertrag. Das Minilog zeigt ihn unter „Bewegung“ an.

Schon in der ersten Runde darf dein Held jedes erreichbare Ziel auch allein angreifen. Ein Angriff kostet 1 AP. Bei einem Sieg betrittst du das Abenteuerfeld, bei einer Niederlage bleibst du am Ausgangsort. Die überlebenden Wächter bleiben zurück. Bewegung, Angriff und Belagerung teilen sich eine Heldenaktion. Nach einem Sieg oder einer Niederlage kannst du erst in der nächsten Runde wieder ziehen oder angreifen.

Die Karte mischt die Positionen aller Ruinen und des Drachenhorts mit den übrigen Feldern. Erst danach verteilt sie die Ruinenstufen. Stufe I hat Vorrang bei der Auswahl weit auseinanderliegender Plätze. Für jede weitere Stufe gilt dasselbe Verfahren mit den übrigen Ruinen.

| Ziel | Anzahl | Milizen | Bogenschützen | Ritter | Kampfmagier | Verteidigung vor Kontern | Ruhm | Trefferzahl nach Sieg |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Ruine I | 5 | 3 | 0 | 0 | 0 | 42 | 1 | 3 oder 11 |
| Ruine II | 4 | 6 | 2 | 0 | 0 | 152 | 1 | 4 oder 10 |
| Ruine III | 3 | 3 | 6 | 1 | 0 | 304 | 2 | 5 oder 9 |
| Ruine IV | 2 | 2 | 2 | 5 | 1 | 428 | 2 | 6 oder 8 |
| Drachenhort | 1 | – | – | – | – | 554 | 4 | – |

Alle 14 Ruinen bringen zusammen 19 Ruhm, mit dem Drachen sind es 23. Der Drache kämpft allein und fällt nur bei einem Sieg des Angreifers. Er behält nach einem abgewehrten Angriff seine gesamte Stärke.

Nach dem Sieg verwandelt sich die Ruine in einen Wald, ein Hügelland, ein Kornfeld, ein Gebirge oder eine Goldmine. Der Zufall bestimmt den Feldtyp und eine der beiden Trefferzahlen. Solange der siegreiche Held dort steht, blockiert er die Feldtreffer für andere Reiche. Der Drachenhort bleibt nach dem Sieg leer und liefert keinen Ertrag.

Die Tabelle enthält bereits den Verteidigungsbonus der Bogenschützen. Mit zwei Startmilizen beträgt die Siegchance gegen Ruine I bei Elfen und Schattenelfen **58,3 %**, bei Menschen, Zwergen und Orks **72,2 %**. Im Mittel über alle fünf Völker sind es **66,7 %**. Gegen Ruine II hat ein menschlicher Held der Stufe 1 ohne weitere Boni mit acht Milizen **8,3 %**, mit zwei Rittern **95 %** Siegchance.

| Truppe | Kosten | Grundstärke | Bonus |
| --- | --- | ---: | --- |
| Miliz | 1 Gold | 14 | keiner |
| Bogenschütze | 1 Holz, 1 Gold | 24 | +13 gegen je 1 Miliz, zusätzlich +10 bei jeder Verteidigung |
| Ritter | 3 Gold, 1 Erz | 58 | +30 gegen je 1 Miliz oder 1 Bogenschützen |
| Kampfmagier | 2 Gold, 1 Volksmana | 42 | +10 gegen Monster und +20 bei Belagerungen auf beiden Seiten |

- **Konter** — Alle Boni sind feste Zahlen. Jede Einheit kontert höchstens eine passende gegnerische Einheit. 5 Bogenschützen gegen 3 Milizen bringen 3 × 13 = +39. 2 Ritter gegen 2 Milizen und 5 Bogenschützen bringen 2 × 30 = +60. Bogenschützen und Ritter zählen ihre Gegner getrennt.
- **Kampfkraft des Helden** — Dein Held bringt +10 je Stufe, dazu den Volksbonus und laufende Zauber wie Flammenschwert oder Fluch. Gegen Monster kommen +10 hinzu. Heldenprofil, Zielauswahl und Kampfansicht zeigen diesen Anteil golden und getrennt von den Truppen. Die Kampfansicht listet für beide Seiten alle Boni auf, die zusammen die Gesamtstärke vor dem Würfeln ergeben. Auch der Kampfbericht nennt den Anteil des Helden.
- **Berufssoldaten** — Die Forschung bringt +5 Kampfkraft je eigener Einheit im Angriff und in der Verteidigung. Mit sechs Einheiten sind das +30. Ohne Truppen entfällt der Bonus.
- **Siegchance** — Beide Seiten addieren je einen W6 × 10. Bei Gleichstand gewinnt die Verteidigung. Wenn eines der Heere rechnerisch über 95 % kommt, kann eine Schicksalswende das Ergebnis mit genau der nötigen Wahrscheinlichkeit umkehren. Die Vorschau berücksichtigt alle 36 Würfelpaare und diese Korrektur. Verluste entstehen gleichzeitig auf beiden Seiten.
- **Verluste** — Das Spiel rundet die Gesamtverluste je Seite und die Durchschnittswerte der Vorschau auf ganze Einheiten auf. Zuerst fallen Milizen, dann Bogenschützen, Kampfmagier und zuletzt Ritter. Bei einem Sieg über eine Ruine zählt die vollständige verbliebene Besatzung als Verlust. Nach einem abgewehrten Angriff bleibt mindestens ein Verteidiger zurück.
- **Belagerung** — Dein Held kann angreifen, wenn er auf einem Feld an der fremd kontrollierten Hauptstadt steht. Zur Verteidigung der eigenen Hauptstadt erhältst du +40 je Siedlungsstufe und je eigener Stadtmauer. Rückeroberungen bringen +20 Angriff.
- **Wertung** — Dörfer zählen 1, Städte 2 und Metropolen 3 Ruhm. Jeder abgeschlossene Forschungszweig bringt 3 Ruhm. Eroberte Hauptstädte zählen für die Mehrheit beim Militärsieg. Hinzu kommen Abenteuer, Ruhmzauber, der erste Turm III, Volks- und Rangboni.

### Monster in Ruinen

Jede Ruine trägt das Zeichen ihrer Fraktion. Ein Schädel steht für Untote, ein Goblinkopf für Goblins und eine rote Kapuze für Räuber. Zwei zufällige Fraktionen besetzen je fünf Ruinen, die dritte vier. Räumlich nahe Ruinen gehören häufig zur gleichen Fraktion.

Gegen **Monster** erhält dein Held **+10 Stärke** und jeder deiner Kampfmagier **+10 Stärke**. Mit zwei Kampfmagiern sind das insgesamt +30. Diese Boni gelten in allen 14 Ruinen. Im Drachenhort gelten die üblichen Kampfwerte ohne Monsterbonus. Grundstärke und Konter entsprechen der jeweiligen Truppenart in der ersten Spalte.

| Truppenart | Untote | Goblins | Räuber |
| --- | --- | --- | --- |
| Miliz | Skelett | Goblinplünderer | Wegelagerer |
| Bogenschütze | Knochenschütze | Giftpfeilschütze | Wildschütz |
| Ritter | Todesritter | Wolfsreiter | Raubritter |
| Kampfmagier | Nekromant | Höhlenschamane | Bannbrecher |

### Stichprobe zur Spielbalance in Version 1.19

In Version 1.19 spielten mit `node scripts/balance.js duel 5` acht Strategien auf fünf Karten jeweils in beiden Sitzreihenfolgen gegeneinander. In den 280 Duellen mit dem Standardziel von 24 Punkten gab es 221 Ruhmessiege und 46 Militärsiege. In 13 Partien war am Ende der Simulation nach 45 Runden noch kein Sieger ermittelt. Die Partiedauer im Spiel ist unbegrenzt.

| Ereignis | Duelle mit diesem Ereignis | Früheste Runde | Median der ersten Runde mit diesem Ereignis |
| --- | ---: | ---: | ---: |
| Militärsieg | 46 | 11 | 18 |
| Ruhmessieg | 221 | 16 | 23 |
| Ruine II besiegt | 124 | 9 | 12 |
| Ruine III besiegt | 42 | 16 | 21 |
| Drachenhort besiegt | 1 | 25 | 25 |

Frühere Erfolge sind möglich. Die Strategieauswahl, die Startplätze und das Würfelglück beeinflussen, wann die Ziele erreicht werden. Für den Drachenhort liegt nur ein Erfolg vor.

Die [frühere Auswertung für Version 1.2](BALANCE.md) dokumentiert den damaligen Stand mit festen Rundengrenzen.

### Entwicklung

Die Startseite zeigt unter dem Startmenü die Spielversion und den Zeitstempel in Berliner Zeit. GitHub Pages liefert den Stand der veröffentlichten Startseite über `Last-Modified`. Vor einer Veröffentlichung die Versionsnummer in `game.js` sowie die Versionsangaben der Dateien in `index.html` erhöhen und den UTC-Zeitstempel in `<meta name="release">` in `index.html` für den Offline-Export aktualisieren. Dieser Wert gilt auch, wenn der Server keinen Zeitstempel liefert.

- `node --test` prüft die Spielregeln und die Host-Logik mit Node.js 20 oder neuer.
- `python3 tests/browser.py` prüft die Einzeldatei in Chromium, unter anderem in einer eingebetteten Ansicht ohne Formularrechte. Dafür sind Python Playwright und Chromium erforderlich.
- `python3 tests/online.py` öffnet getrennte Chromium-Profile und einen lokalen PeerServer. Mit `npm install --prefix /tmp/reiche-peer peer@1.0.2` lässt sich der Server separat installieren. Starte den Test dann mit `PEERJS_BIN=/tmp/reiche-peer/node_modules/.bin/peerjs python3 tests/online.py`. Bei eingeschränkten WebRTC-Netzen kann `PEER_ICE` eine JSON-Liste lokaler TURN-Server angeben.
- `computer.js` plant die Züge der Computerspieler und teilt die Bewertung von Bauplätzen mit `scripts/balance.js`.
- `room.js` regelt Plätze, Aktionen und Antworten des Hosts. `network.js` verbindet die Browser über [PeerJS 1.5.5](vendor/peerjs.min.js) und verwaltet den Wiedereinstieg. Für einen eigenen PeerServer lässt sich in `index.html` beispielsweise `<meta name="peer-server" content="https://spiel.example.org/peerjs/">` setzen. `peer-ice` akzeptiert eine JSON-Liste von `RTCIceServer`-Einträgen. Angaben im HTML sind öffentlich.
- `node scripts/export.js > Reiche-der-Alten-Welt.html` erzeugt eine einzelne, offline spielbare Datei.
- Die Regeln stehen in `game.js`, die Oberfläche in `app.js` und `style.css`, die Kartengrafiken in `art.js`. Die lokalen Schriften [Cinzel](assets/Cinzel-LICENSE.txt) und [Source Sans 3](assets/SourceSans-LICENSE.txt) stehen unter der SIL Open Font License.

## Ursprüngliches Spielkonzept

Reiche der Alten Welt
Ein strategisches Fantasy-Aufbaubrettspiel mit Helden, Wirtschaft, Magie und Eroberung
Ich würde die strategische Tiefe des Amiga-Klassikers Fantasy Empires mit der Wirtschaft und dem Handel von Die Siedler von Catan sowie den Produktionsketten der klassischen Die Siedler-Computerspiele verbinden.

Der besondere Reiz wäre, dass jeder Spieler sein Reich vollkommen unterschiedlich entwickeln kann. Während ein Spieler eine gewaltige Armee aufstellt, setzt ein anderer auf wirtschaftliche Überlegenheit und ein dritter auf mächtige Magier, die ganze Landstriche verwüsten können.
1. Spielübersicht
Eigenschaft	Konzept
Spieler	2–6
Spieldauer	120–240 Minuten
Alter	Ab 12 Jahren
Komplexität	Gehobenes Strategiespiel
Spielfeld	Modular aus Hexagonen
Interaktion	Handel, Diplomatie, Krieg, Magie
Glücksfaktor	Mittel
Spielziel	15 Ruhmespunkte oder militärischer Sieg
Jeder Spieler übernimmt die Herrschaft über ein kleines Königreich in einer weitgehend unerforschten Fantasywelt.

Zu Beginn besitzt jeder Spieler lediglich ein Dorf, einen Helden, einige Soldaten und einen kleinen Vorrat an Rohstoffen.
2. Die Spielwelt
Die Welt wird aus sechseckigen Landschaftsplättchen zusammengesetzt. Dadurch entsteht bei jeder Partie eine neue Karte.

Ein Teil der Welt ist zu Beginn verdeckt und muss erkundet werden.
Landschaften
Landschaft	Rohstoff	Besonderheit
🌲 Wald	Holz	Bonus für Bogenschützen
🌾 Ebene	Nahrung	Günstiger Siedlungsbau
⛰️ Gebirge	Erz	Erschwerte Bewegung
🪨 Hügelland	Stein	Verteidigungsbonus
🐑 Weideland	Wolle	Tierzucht und Handel
💰 Goldgebirge	Gold	Selten und umkämpft
🌋 Vulkan	Rotes Mana	Gefährliche Ereignisse
🌳 Heiliger Hain	Grünes Mana	Regeneration
💎 Kristallfeld	Blaues Mana	Arkane Magie
💀 Sumpf	Schwarzes Mana	Untote und Seuchen
☀️ Heiligtum	Weißes Mana	Heilung und Schutz
🏚️ Ruinen	Schätze	Abenteuer für Helden
🐉 Monsterhöhle	Unterschiedlich	Neutrale Gegner
🌊 Wasser	Fisch	Schifffahrt
Kartengröße
Spieler	Landschaftsfelder
2	37
3	61
4	91
5–6	127
Siedlungen werden wie bei Catan auf den Eckpunkten gebaut. Straßen verlaufen entlang der Kanten. Armeen und Helden bewegen sich hingegen auf den Landschaftsfeldern.

Dadurch existieren zwei miteinander verbundene Spielebenen.
- Wirtschaftsebene mit Siedlungen, Straßen und Handelswegen.
- Militärebene mit Armeen, Helden, Monstern und Gebietskontrolle.
3. Wirtschaft und Rohstoffe
Die Wirtschaft bildet das Fundament jedes Königreiches.
Grundrohstoffe
- Holz
- Stein
- Erz
- Nahrung
- Wolle
- Gold
Veredelte Rohstoffe
Um den Aufbaucharakter der Siedler-Reihe stärker einzubinden, gibt es einfache Produktionsketten.
Gebäude	Verbrauch	Produktion
Sägewerk	2 Holz	3 Bretter
Schmiede	1 Erz + 1 Holz	2 Waffen
Rüstungsschmiede	2 Erz	1 Rüstung
Bäckerei	2 Nahrung	3 Proviant
Weberei	2 Wolle	1 Stoff
Münzprägerei	2 Erz	1 Gold
Alchemistenlabor	1 Gold + 1 Mana	1 Trank
Die Verarbeitung erfolgt automatisch einmal pro Runde, sofern der Spieler sie nutzen möchte.
Rohstoffproduktion
Ähnlich wie bei Catan besitzt jedes normale Landschaftsfeld eine Produktionszahl zwischen 2 und 12.

Zu Beginn einer Runde werden dreimal zwei Würfel geworfen. Alle Spieler erhalten entsprechend ihrer angrenzenden Siedlungen Rohstoffe.
Siedlungsstufe	Ertrag je Treffer
Dorf	1
Stadt	2
Metropole	3
Um extremes Würfelpech zu vermeiden, darf jeder Spieler zusätzlich einmal pro Runde einen beliebigen eigenen Grundrohstoff aus einem angrenzenden Produktionsfeld erhalten.

Bei einer 7 wird eine Weltereigniskarte gezogen.
4. Städtebau
Jede Siedlung besitzt eine begrenzte Anzahl an Bauplätzen. Dadurch müssen sich Städte spezialisieren.
Stufe	Bauplätze	Baukosten
Dorf	2	2 Holz, 1 Stein, 1 Nahrung
Stadt	4	2 Stein, 2 Bretter, 2 Nahrung
Metropole	6	4 Stein, 3 Bretter, 3 Gold
Hauptstadt	8	Einmalig, Startposition
Gebäude
Wirtschaft
Gebäude	Effekt
Marktplatz	Verbesserter Rohstofftausch
Lagerhaus	Schützt vor Plünderung
Bauernhof	Zusätzliche Nahrung
Sägewerk	Produziert Bretter
Schmiede	Produziert Waffen
Hafen	Überseehandel und Schiffe
Militär
Gebäude	Effekt
Kaserne	Rekrutierung von Infanterie
Schießplatz	Rekrutierung von Bogenschützen
Stallungen	Rekrutierung von Kavallerie
Werkstatt	Belagerungsmaschinen
Stadtmauer	Erhöhte Verteidigung
Festung	Stationierung zusätzlicher Truppen
Magie und Helden
Gebäude	Effekt
Taverne	Helden anwerben
Magierturm	Arkane Zauber erforschen
Tempel	Kleriker und Heilmagie
Druidenzirkel	Naturmagie
Nekropole	Untote beschwören
Bibliothek	Zusätzliche Forschung
Portal	Transport zwischen eigenen Portalen
5. Die Völker
Jedes Volk besitzt eigene Fähigkeiten, besondere Gebäude und eine einzigartige Militäreinheit.
Volk	Stärke	Schwäche	Spezialeinheit
Menschen	Handel und Flexibilität	Keine extreme Spezialisierung	Paladin
Elfen	Magie und Fernkampf	Teure Truppen	Waldläufer
Zwerge	Bergbau und Verteidigung	Langsame Armeen	Runenkrieger
Orks	Schnelle Expansion	Schwächere Wirtschaft	Berserker
Untote	Wiederbelebung	Anfällig für heilige Magie	Todesritter
Echsenmenschen	Sümpfe und Naturmagie	Nachteile im Gebirge	Riesenechse
Beispiel – Zwerge
- Gebirge produzieren bei einem Treffer zusätzlich ein Erz, maximal einmal pro Produktionswurf.
- Gebirge kosten keine zusätzliche Bewegung.
- Stadtmauern sind günstiger.
- Kavallerie steht nur eingeschränkt zur Verfügung.
- Runenkrieger besitzen Magieresistenz.
6. Helden – das Herzstück von Fantasy Empires
Helden sollen einen wesentlich höheren Stellenwert besitzen als in klassischen Eroberungsbrettspielen.

Jeder Held besitzt eine eigene Charakterkarte, Erfahrungspunkte, Ausrüstung und individuelle Fähigkeiten.
Heldenklassen
Klasse	Funktion
Krieger	Führt Armeen und kämpft gegen Monster
Magier	Offensive und strategische Zauber
Druide	Naturmagie und Kreaturenbeschwörung
Kleriker	Heilung, Schutz und Wiederbelebung
Schurke	Spionage, Diebstahl und Sabotage
Waldläufer	Erkundung und Monsterjagd
Nekromant	Erschaffung untoter Armeen
Händler	Wirtschaft und diplomatische Vorteile
Beispiel einer Heldenkarte
🧙 Aldemar der Flammenrufer
Klasse Magier · Stufe 3
Attribut	Wert
Kampfkraft	2
Verteidigung	2
Magiekraft	5
Bewegung	3
Lebenspunkte	6
Führungsstärke	4
Spezialfähigkeit – Meister des Feuers

Der erste Feuerzauber jeder Runde kostet ein rotes Mana weniger.

Ausrüstung
- Stab der Glut
- Mantel des Reisenden
- Ein freier Artefaktplatz
Helden können bis Stufe 10 aufsteigen und erhalten dabei neue Fähigkeiten.
Heldenmissionen
Wie bei Fantasy Empires können Helden unabhängig von den eigenen Armeen auf Missionen geschickt werden.
Mission	Schwierigkeit	Mögliche Belohnung
Ruine untersuchen	Leicht	Gold, Erfahrung
Karawane beschützen	Leicht	Rohstoffe
Verlorenen Tempel erkunden	Mittel	Zauberspruch
Feindliche Stadt infiltrieren	Mittel	Informationen
Monsterhöhle säubern	Mittel	Artefakt
Drachen töten	Schwer	Legendärer Gegenstand
Dämonenportal schließen	Sehr schwer	2 Ruhmespunkte
Ein Held kann während einer Mission verwundet, gefangen genommen oder getötet werden.
7. Das Magiesystem
Hier würde ich mich besonders stark am Spielgefühl von Fantasy Empires orientieren.

Magie wird über die gesamte Weltkarte eingesetzt. Ein mächtiger Magier kann dadurch Einfluss auf einen weit entfernten Krieg nehmen, ohne selbst vor Ort zu sein.
Die fünf Manafarben
Mana	Schule	Schwerpunkt
🔴 Rot	Elementarmagie	Zerstörung
🔵 Blau	Arkane Magie	Kontrolle und Manipulation
🟢 Grün	Naturmagie	Wachstum und Beschwörung
⚪ Weiß	Göttliche Magie	Heilung und Schutz
⚫ Schwarz	Dunkle Magie	Tod, Flüche und Seuchen
Mana wird durch kontrollierte magische Orte, Gebäude, Helden und Artefakte erzeugt.

Es kann über mehrere Runden angespart werden.
Beispielzauber
🔴 Elementarmagie
Zauber	Kosten	Wirkung
Blitzschlag	2 🔴	Eine normale Einheit vernichten
Feuerball	4 🔴	Zwei Einheiten treffen
Feuersturm	7 🔴	Bis zu vier Einheiten treffen
Meteor	10 🔴	Armee und Gebäude beschädigen
Vulkanausbruch	15 🔴	Ein Gebiet vorübergehend unbewohnbar machen
🟢 Naturmagie
Zauber	Kosten	Wirkung
Fruchtbarkeit	2 🟢	Zusätzliche Nahrung
Wuchernde Wurzeln	3 🟢	Armee immobilisieren
Wolfsrudel	4 🟢	Zwei temporäre Einheiten
Waldwachstum	6 🟢	Ebene in Wald verwandeln
Erwachen der Wälder	12 🟢	Mächtige Baumwesen beschwören
⚫ Dunkle Magie
Zauber	Kosten	Wirkung
Fluch	2 ⚫	Kampfkraft reduzieren
Tote erwecken	3 ⚫	Gefallene als Skelette zurückholen
Seuche	6 ⚫	Verluste und Produktionsausfall
Hungersnot	8 ⚫	Nahrungsproduktion blockieren
Armee der Toten	14 ⚫	Sechs untote Einheiten beschwören
🔵 Arkane Magie
- Teleportation
- Gegenzauber
- Unsichtbarkeit
- Magische Barriere
- Gedankenkontrolle
- Portalerschaffung
⚪ Göttliche Magie
- Heilung
- Segnung
- Wiederbelebung
- Heiliges Schild
- Vertreibung der Untoten
- Göttliche Intervention
Besonders interessant – kombinierte Zauber
Mächtige Zauber benötigen mehrere Manafarben.
Zauber	Kosten	Wirkung
Kettenblitz	4 🔴 + 2 🔵	Mehrere benachbarte Armeen treffen
Blutregen	4 ⚫ + 3 🔴	Verluste und Moralverlust
Wiedergeburt	5 ⚪ + 3 🟢	Gefallenen Helden zurückholen
Weltentor	6 🔵 + 4 🟢	Dauerhaftes Portal errichten
Sonnenfinsternis	6 ⚫ + 6 🔵	Magieproduktion der Gegner reduzieren
Um übermächtige Magie zu verhindern, benötigt jeder Zauber einen entsprechend ausgebildeten Helden. Außerdem können Gegner mit Gegenzaubern oder Schutzgebäuden reagieren.
8. Militär und Armeen
Anstatt Hunderte einzelne Miniaturen aufzustellen, würde ich mit Armeefiguren und separaten Armeetableaus arbeiten.

Auf der Karte steht beispielsweise eine rote Fahne mit der Nummer 3. Auf dem zugehörigen Tableau befindet sich die tatsächliche Zusammensetzung dieser Armee.
Einheiten
Einheit	Angriff	Verteidigung	Bewegung	Kosten
Miliz	1	1	2	1 Nahrung
Speerträger	2	3	2	1 Waffe
Schwertkämpfer	3	3	2	1 Waffe, 1 Rüstung
Bogenschütze	3	1	2	1 Holz, 1 Waffe
Ritter	5	4	3	2 Gold, 1 Waffe, 1 Rüstung
Katapult	6	1	1	2 Bretter, 2 Erz
Kampfmagier	4	2	2	3 Gold, 2 Mana
Drache	8	7	4	Spezialbedingung
Unterhalt
Große Armeen benötigen eine funktionierende Wirtschaft.
- Je drei reguläre Einheiten kosten eine Nahrung pro Runde, aufgerundet.
- Ritter kosten zusätzlich Gold.
- Untote benötigen schwarzes Mana anstelle von Nahrung.
- Unversorgte Armeen verlieren Kampfkraft und schließlich Einheiten.
Dadurch kann ein wirtschaftlich geschickter Spieler einen militärisch überlegenen Gegner durch die Unterbrechung seiner Versorgung besiegen.
9. Kampfsystem
Das Kampfsystem sollte taktisch sein, aber auch bei großen Schlachten höchstens wenige Minuten dauern.

Eine Schlacht besteht aus fünf Phasen.
1. Zauber und Heldenfähigkeiten
2. Fernkampf
3. Kavallerieangriff
4. Nahkampf
5. Moral und Rückzug
Würfelmechanik
Jede Einheit würfelt einen sechsseitigen Würfel. Ist das Ergebnis kleiner oder gleich ihrem Angriffswert, erzielt sie einen Treffer.

Der Verteidiger darf entsprechend seinem Verteidigungswert einen Rettungswurf durchführen.

Einheiten mit Werten über 6 erhalten zusätzliche Würfel für den überzähligen Wert.
Taktische Vorteile
Situation	Vorteil
Speerträger gegen Kavallerie	+2 Angriff
Bogenschützen im Wald	+1 Angriff
Verteidigung im Gebirge	+1 Verteidigung
Angriff über einen Fluss	−1 Angriff
Stadtmauer	Zusätzliche Trefferpunkte
Angriff aus mehreren Richtungen	+1 Angriff in der ersten Runde
Rettungswürfe gelingen höchstens bei einer 5. So bleiben auch schwer gepanzerte Einheiten verwundbar.
10. Handel und Diplomatie
Der freie Handel von Catan sollte ein wesentlicher Bestandteil bleiben.

Spieler dürfen miteinander handeln und Verträge abschließen.
Handelbare Güter
- Rohstoffe
- Gold
- Mana
- Artefakte
- Söldner
- Informationen
- Durchmarschrechte
Diplomatische Verträge
Vertrag	Effekt
Handelsabkommen	Zusätzliche Einnahmen durch verbundene Städte
Nichtangriffspakt	Frieden für eine festgelegte Rundenzahl
Militärbündnis	Gemeinsame Verteidigung
Forschungsabkommen	Austausch von Zaubersprüchen
Tributvertrag	Regelmäßige Zahlungen für Frieden
Verträge werden mit Vertragsplättchen festgehalten. Ein Vertragsbruch ist möglich, kostet aber zwei Ruhmespunkte.

Damit entsteht Raum für politische Intrigen, wechselnde Bündnisse und Verrat.
11. Die lebendige Spielwelt
Ein Problem vieler Eroberungsspiele ist, dass schwächere Spieler früh ausscheiden und anschließend lange zusehen müssen.

Deshalb würde ich eine unabhängige Bedrohung einbauen, die alle Spieler betrifft.
Die Bedrohungsleiste
Mit jeder Runde steigt die Bedrohung der Welt.
Bedrohungsstufe	Ereignis
1–3	Räuber und kleinere Monster
4–6	Monster beginnen sich auszubreiten
7–9	Untote Armeen erscheinen
10–12	Drachen erwachen
13–15	Dämonenportale öffnen sich
16	Der Weltenverschlinger erscheint
Die Spieler können gemeinsam gegen diese Bedrohungen vorgehen oder versuchen, ihre Konkurrenten die Probleme lösen zu lassen.
Weltereigniskarten
Beispiele wären:
- Goldrausch – Goldminen produzieren doppelt.
- Harter Winter – Armeen benötigen zusätzliche Nahrung.
- Orkinvasion – Eine neutrale Armee erscheint am Kartenrand.
- Magischer Sturm – Alle Manaquellen produzieren doppelt.
- Erdbeben – Straßen und Gebäude können beschädigt werden.
- Wandernder Händler – Seltene Artefakte stehen zum Verkauf.
- Drachenflug – Ein Drache zieht über die Karte und plündert Siedlungen.
- Königsturnier – Helden können gegeneinander antreten.
12. Forschung und Entwicklung
Jeder Spieler besitzt einen eigenen Forschungsbaum mit fünf Bereichen.
#chatgpt-mermaid-_r_o0_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_o0_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_o0_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_o0_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_o0_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_o0_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_o0_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_o0_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_o0_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_o0_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_o0_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_o0_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;font-size:16px;}#chatgpt-mermaid-_r_o0_ p{margin:0;}#chatgpt-mermaid-_r_o0_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_o0_ .label text,#chatgpt-mermaid-_r_o0_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .node rect,#chatgpt-mermaid-_r_o0_ .node circle,#chatgpt-mermaid-_r_o0_ .node ellipse,#chatgpt-mermaid-_r_o0_ .node polygon,#chatgpt-mermaid-_r_o0_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .rough-node .label text,#chatgpt-mermaid-_r_o0_ .node .label text,#chatgpt-mermaid-_r_o0_ .image-shape .label,#chatgpt-mermaid-_r_o0_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_o0_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .rough-node .label,#chatgpt-mermaid-_r_o0_ .node .label,#chatgpt-mermaid-_r_o0_ .image-shape .label,#chatgpt-mermaid-_r_o0_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_o0_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_o0_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_o0_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-_r_o0_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-_r_o0_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_o0_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_o0_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_o0_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-_r_o0_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_o0_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_o0_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_o0_ .icon-shape,#chatgpt-mermaid-_r_o0_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-_r_o0_ .icon-shape p,#chatgpt-mermaid-_r_o0_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-_r_o0_ .icon-shape .label rect,#chatgpt-mermaid-_r_o0_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_o0_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_o0_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_o0_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_o0_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_o0_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_o0_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_o0_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_o0_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_o0_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_o0_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_o0_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_o0_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_o0_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_o0_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_o0_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_o0_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_o0_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_o0_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_o0_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .node rect,#chatgpt-mermaid-_r_o0_ .node circle,#chatgpt-mermaid-_r_o0_ .node ellipse,#chatgpt-mermaid-_r_o0_ .node polygon,#chatgpt-mermaid-_r_o0_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_o0_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_o0_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2px,2px;}#chatgpt-mermaid-_r_o0_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_o0_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_o0_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,Segoe UI,Helvetica,Apple Color Emoji,Arial,sans-serif,Segoe UI Emoji,Segoe UI Symbol;}KönigreichWirtschaftMilitärMagieKulturErkundungHandelsgildenBankwesenBerufssoldatenBelagerungstechnikManaspeicherMeisterzauberUniversitätenWeltwunderKartografieExpeditionen
Jede Forschungsrichtung bietet drei bis fünf Entwicklungsstufen. Forschung kostet Gold und gegebenenfalls weitere Rohstoffe.

Ein Spieler wird innerhalb einer normalen Partie kaum alle Bereiche vollständig entwickeln können.
13. Rundenablauf
Eine Runde entspricht einer Jahreszeit.
Phase 1 – Produktion
- Produktionswürfel werfen.
- Rohstoffe verteilen.
- Mana erzeugen.
- Produktionsgebäude verwenden.
Phase 2 – Handel und Diplomatie
Alle Spieler dürfen gleichzeitig miteinander handeln und verhandeln.
Phase 3 – Aktionen
Jeder Spieler erhält zunächst vier Aktionspunkte. Die Spieler führen reihum jeweils eine Aktion aus, bis alle gepasst oder ihre Punkte verbraucht haben.
Aktion	Aktionspunkte
Bis zu zwei Straßen bauen	1
Siedlung gründen	1
Gebäude errichten	1
Stadt ausbauen	1
Bis zu drei Einheiten rekrutieren	1
Armee bewegen und gegebenenfalls kämpfen	1
Helden bewegen und Mission ausführen	1
Zauber wirken	1
Technologie erforschen	1
Helden anwerben	1
Phase 4 – Weltphase
- Monster bewegen sich.
- Neutrale Armeen greifen an.
- Bedrohungsleiste steigt.
- Zeitlich begrenzte Effekte werden aktualisiert.
Phase 5 – Versorgung
- Armeeunterhalt bezahlen.
- Verwundete Helden regenerieren.
- Ruhmespunkte überprüfen.
- Startspieler wechseln.
Durch die abwechselnden Einzelaktionen bleiben die Wartezeiten überschaubar.
14. Siegbedingungen
Besonders wichtig wäre mir, dass ein Spieler auch ohne große militärische Eroberungen gewinnen kann.

Wer am Ende einer Runde mindestens 15 Ruhmespunkte und die meisten Punkte besitzt, gewinnt.
Errungenschaft	Ruhmespunkte
Dorf	1
Stadt	2
Metropole	3
Größtes Handelsnetz	2
Mächtigste Armee	2
Mächtigster lebender Held	2
Vollständiger Forschungszweig	2
Legendäres Artefakt	1
Besiegter Drache	2
Errichtetes Weltwunder	3
Kontrollierte fremde Hauptstadt	3
Erfüllter geheimer Auftrag	1–3
Siedlungswerte ersetzen sich beim Ausbau.
Alternative Siege
- Militärsieg: Kontrolle über die Mehrheit aller ursprünglichen Hauptstädte für zwei aufeinanderfolgende Runden.
- Magiesieg: Errichtung des Turms der fünf Elemente und Vollendung eines dreiründigen Rituals.
- Wirtschaftssieg: Errichtung der Handelsmetropole und Anhäufung von 40 Gold bei mindestens drei aktiven Handelsrouten.
- Legendärer Sieg: Vernichtung des Weltenverschlingers durch einen eigenen Helden mit drei legendären Artefakten.
15. Beispiel einer Spielsituation
Vier Spieler befinden sich in Runde neun.
🔴 Das Menschenreich
Besitzt fünf Städte und kontrolliert den größten Teil des Handels. Es verfügt über enorme Goldreserven, aber nur über eine kleine Armee.
🔵 Das Zwergenreich
Kontrolliert die Gebirge und produziert große Mengen an Waffen und Rüstungen. Seine Festungen gelten als nahezu uneinnehmbar.
🟢 Das Elfenreich
Hat zwei hochstufige Druiden und kontrolliert drei grüne Manaquellen. Es kann innerhalb einer Runde eine Armee aus Waldwesen erschaffen.
⚫ Das Reich der Untoten
Hat heimlich zwölf schwarze Mana angespart und bereitet eine Invasion vor.

Der Nekromant belegt die größte Menschenstadt mit einer Seuche. Gleichzeitig marschiert seine Armee über die Grenze.

Die Menschen bezahlen die Zwerge mit sechs Gold für militärische Unterstützung. Die Elfen bieten an, die untote Armee durch Wurzeln aufzuhalten, verlangen dafür allerdings die Kontrolle über einen heiligen Hain.

Während die Spieler verhandeln, erwacht im Norden ein Drache und bedroht die einzigen beiden Goldminen der Menschen.

Genau solche Situationen sollten den Kern des Spiels bilden.
16. Benötigtes Spielmaterial
Für eine umfangreiche Grundversion mit vier Spielern:
Material	Anzahl
Landschaftshexagone	91
Siedlungsfiguren	40
Straßen	100
Armeefiguren	24
Heldenfiguren	24
Einheitenplättchen	180
Gebäudeplättchen	120
Heldenkarten	32
Zauberkarten	75
Artefaktkarten	50
Abenteuerkarten	60
Ereigniskarten	50
Geheime Aufträge	24
Rohstoffmarker	300
Manamarker	100
Spielertableaus	4
Armeetableaus	24
Würfel	12
17. Was ich für einen ersten Prototyp vereinfachen würde
Das vollständige Konzept dürfte spielerisch in Richtung eines großen 4X-Strategiespiels gehen. Für einen ersten spielbaren Prototyp würde ich die Komplexität gezielt reduzieren.
Mechanik	Erster Prototyp	Vollversion
Völker	4	6
Landschaftsfelder	61	91–127
Rohstoffarten	5	6 + Veredelung
Manafarben	5	5
Heldenklassen	4	8
Einheitentypen	5	8+
Zaubersprüche	25	75
Gebäudetypen	10	25+
Forschung	9 Technologien	20+
Spieldauer als Ziel	90–150 Min.	120–240 Min.
Die genannten Kosten, Kampfwerte und Siegbedingungen sind erste Entwurfswerte und müssen durch Testpartien ausbalanciert werden.

Meine wichtigste Designentscheidung wäre, die Helden und die strategische Magie bereits im ersten Prototyp vollständig als zentrale Mechaniken einzubauen. Gerade die Möglichkeit, über mehrere Runden Mana anzusparen, Helden auf Abenteuer zu schicken und anschließend mit einem gewaltigen Zauber den Verlauf eines Krieges zu verändern, macht für mich den besonderen Reiz von Fantasy Empires aus.
