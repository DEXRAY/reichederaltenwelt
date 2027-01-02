# Wie die Computerspieler entscheiden

[Zurück zur Spielanleitung](../README.md)

Im Hotseat berechnet der Browser die Computerzüge zwischen den menschlichen Spielern. Online übernimmt das der Host. Alle Spielstärken nutzen dieselben Ressourcen, Kosten, Aktionsgrenzen und Kampfwürfe wie die Menschen.

## Von der Gründung bis zum Zug

1. **Standort wählen.** Der Computer bewertet freie Ecken anhand der angrenzenden Rohstoffe, Trefferzahlen und vor allem der Vielfalt. Beim zweiten Dorf zählen bereits erschlossene Rohstoffarten wenig. Mana spielt beim Start keine Rolle. Er berücksichtigt auch den Abstand zur Hauptstadt und prüft, welche Startstraße einen guten Anschluss bietet. Später sucht er bis zu sechs Straßen weit nach dem besten Bauplatz, auch über Landbrücken.
2. **Aktionen prüfen.** Vor jeder Aktion bewertet der Computer die aktuelle Lage neu. Er prüft unter anderem Siedlungen, Straßen, Gebäude, Forschung, Rekrutierung, erreichbare Ziele und ausgewählte Zauber. Eine bedrohte Hauptstadt erhöht beispielsweise die Priorität der Verteidigung.
3. **Vorräte prüfen.** Für sein bevorzugtes Vorhaben ermittelt der Computer fehlende Waren. Bei einer Rekrutierung kalkuliert er den Unterhalt mit den zusätzlichen Truppen. Ein Heldenzug kann fehlende Rohstoffe beschaffen.
4. **Eine Aktion wählen.** Bereits verbrauchte und unbezahlbare Aktionen scheiden aus. Der Computer gibt einen einzelnen Befehl an dieselbe Regelprüfung wie ein menschlicher Spieler. Wenn keine Aktion infrage kommt, passt er.

## Zauber

Der Computer prüft dieselben [Zaubervarianten](REGELN.md#magie) wie das Menü. Er kann Engpässe etwa mit Keimsegen oder Goldgriff ausgleichen. Vor einem schwierigen Angriff berücksichtigt er die verfügbaren Vorbereitungen, gegnerische Konter und leichte Einheiten. Bei Beschwörungen beachtet er den unmittelbaren Nahrungsbedarf. Zauber, die seinem Volk noch [Ruhm](REGELN.md#ruhm-der-völker) bringen, zieht er vor. Mit Orks bereitet er dafür auch Angriffe vor, die er ohnehin gewinnen würde.

Die Doppelrune kommt nur bei einer bezahlbaren Wiederholung infrage. Nach dem Wirken prüft der Computer die freigeschalteten Aktionen erneut. Ist etwa ein geplanter Bauplatz inzwischen besetzt, sucht er eine andere Möglichkeit. Fehlt jede sinnvolle Aktion, passt er.

## Spielstärken

Alle Stufen nutzen dieselben Überlegungen und dieselbe Tabelle mit Prioritäten, auf jeder Karte und mit jeder Spielerzahl. Jede Verbesserung kommt deshalb allen Stufen zugute, und die Reihenfolge der Stufen bleibt überall gleich.

Niedrigere Stufen übersehen jede Möglichkeit mit einer festen Wahrscheinlichkeit. Das gilt für Bauplätze beim Start, Markttausch und alle Aktionen. Übersieht ein Computer alles, passt er.

| Stufe | Übersieht |
| --- | --- |
| Leicht | 72 % |
| Mittel | 60 % |
| Schwer | 35 % |
| Sehr schwer | nichts |
| Extrem | nichts, und spielt mögliche Aktionen vor jeder Entscheidung mehrfach durch. Siehe [Vorausschau](#vorausschau) |

Die Prioritäten stammen aus Zehntausenden Partien zwischen Computern auf allen Kartentypen. Jeder Platz spielte mit leicht veränderten Zahlen, und was häufiger gewann, zählt seitdem mehr. Das Verfahren steht unter [Werte der Computer lernen](AUSWERTUNG.md#werte-der-computer-lernen). Wichtig sind danach vor allem neue Dörfer, Ruinen, Städte, Forschung und Tavernen. Heere, Blockaden und Feldzüge auf fremde Hauptstädte bringen den Computern wenig.

So oft gewinnt ein Platz gegen lauter Gegner einer anderen Stufe, 1 wäre gleich stark. Gemessen auf allen acht Beispielkarten mit 2, 3, 4 und 6 Spielern bis 24 und 48 Ruhm, je 320 Partien. Ausnahmen: Mittel gegen Leicht auf zwei Karten mit 480 Partien, Extrem auf fünf Karten mit 2 und 4 Spielern, 120 Partien und `--quick`.

| Vergleich | Anteil | ± |
| --- | --- | --- |
| Mittel gegen Leicht | 2,09 | 0,19 |
| Schwer gegen Mittel | 2,27 | 0,22 |
| Sehr schwer gegen Schwer | 2,01 | 0,22 |
| Extrem gegen Sehr schwer | 1,42 | 0,25 |

Mit der früheren Logik gewann Mittel seltener als Leicht (0,74). Gegen dieselbe Stufe von damals gewinnt Leicht jetzt 1,28-mal so oft wie fair, Mittel 2,69-mal, Schwer 2,68-mal und Sehr schwer 2,57-mal. Die Kampfergebnisse bleiben auf allen Stufen zufallsabhängig.

## Vorausschau

Extrem prüft auch Aktionen, die den festen Prioritäten entgehen: jeden bezahlbaren Zauber, riskantere Angriffe, weitere Bauplätze, einzelne Truppenarten und das Passen.

1. **Auswählen.** Der Zug, den Sehr schwer machen würde, und die aussichtsreichsten Alternativen kommen in die engere Wahl.
2. **Weiterspielen.** Auf einer Kopie der Partie folgt auf jede Aktion ein Ausblick über drei Runden. Darin spielen alle Reiche wie Sehr schwer. Jede Aktion trifft auf dieselben Würfelfolgen, damit der Vergleich fair bleibt.
3. **Bewerten.** Am Ende des Ausblicks schätzt eine Bewertung die Siegchance aus Ruhm, Erträgen, Siedlungen, Forschung, Türmen und weiteren öffentlichen Werten. Ihre Gewichte stammen ebenfalls aus Partien zwischen Computern.
4. **Halbieren.** Nach jedem Durchgang fällt die schwächere Hälfte weg. Die übrigen Aktionen erhalten mehr Ausblicke. Dieses Verfahren heißt Sequential Halving.
5. **Entscheiden.** Extrem weicht nur vom Zug von Sehr schwer ab, wenn die Alternative in den Ausblicken deutlich besser abschneidet.

Die Ausblicke würfeln mit eigenen Zufallszahlen. Extrem kennt also weder die nächste Produktion noch das Ergebnis eines Kampfes. Im Hotseat zeigt das Spiel währenddessen an, welcher Computer überlegt.

Der Browser verteilt die Ausblicke auf bis zu acht Hintergrundthreads und lässt einen Prozessorkern für die Seite frei. Die Kopien der Partie merken sich außerdem, was nur von Gelände, Straßen und Siedlungen abhängt, bis sich daran etwas ändert. Beides verkürzt nur die Wartezeit, die Entscheidungen bleiben gleich. Sind keine Threads verfügbar, etwa beim Öffnen von `index.html` ohne Server, rechnet die Seite selbst. Auch die Auswertung mit `scripts/levels.js` rechnet jede Partie in einem Thread, weil sie schon alle Kerne mit eigenen Partien belegt. Online muss Extrem neu überlegen, wenn inzwischen jemand gezogen hat.

## Handel

Computer tauschen am Markt, wenn der Handel den geplanten Kauf abschließt. Sie unterbreiten anderen Reichen keine Angebote. Für eingehende Angebote gilt auf allen Stufen:

- Sie nehmen einen Tausch nur an, wenn sie mehr einlagern können, als sie abgeben.
- Sie bieten nur Waren über dem Durchschnitt ihrer fünf Grundvorräte und nehmen nur Waren unter diesem Durchschnitt an.
- Mindestens 80 % des bisherigen Durchschnitts müssen von der abgegebenen Ware übrig bleiben. Gold und Nahrung für den Armeeunterhalt bleiben reserviert.
- Wer mit Truppen an einer ihrer Siedlungen steht, ihren Helden direkt angreifen kann oder ihre Hauptstadt besetzt, erhält eine Absage.

## Feldblockaden

Ein Held kann beim nächsten Produktionswurf die Erträge gegnerischer Siedlungen auf seinem Feld verhindern. Eigene Siedlungen und Gebäude produzieren weiter. Wer den Helden auf ein anderes Feld zieht, gibt die bisherige Blockade auf.

Zuerst holt der Held Waren, die für das wichtigste Vorhaben fehlen. Unter gleich nützlichen Feldern wählt er das mit der besten Blockade. Der Computer gewichtet den entgangenen Ertrag für jedes betroffene Reich einzeln: Eine Blockade lohnt sich besonders, wenn der Vorrat nach dem Unterhalt klein ist, andere Felder wenig liefern oder das Reich kurz vor dem Sieg steht. Sichere Einnahmen aus Gebäuden in der nächsten Runde mildern einen Engpass. Bei Mana zählen die drei nutzbaren Farben mit ihrer jeweiligen Wahrscheinlichkeit.

Blockaden um jeden Preis lohnen sich nicht. In den Lernpartien gewannen Computer häufiger, wenn sie stattdessen fehlende Waren holten.

## Rekrutierung

Weil eine Rekrutierung keine Aktion kostet, kommt sie im Zug zuerst. Der Computer legt dafür die Kosten seiner zwei wichtigsten anderen Vorhaben zurück und rüstet mit dem Rest auf. Was ihm weniger wichtig ist als Truppen, zählt dabei nicht mit. Bei einer bedrohten Hauptstadt werden Truppen dringender, in den ersten Runden sind sie weniger dringend.

Er vergleicht einzelne Truppen und gemischte Aufträge bis zu den Ausbildungslimits seiner Gebäude. Das gilt auch für Armeen mit mehr Einheiten, als an der [Front](REGELN.md#kämpfe-und-abenteuer) Platz haben. Was in der Reserve landet, zählt dabei nur mit +5. Er berechnet für den gesamten Auftrag die Kosten, die neue Kampfkraft und den Unterhalt. Bei den Orks zählt die zusätzliche Miliz einmal pro Auftrag. Bei einer Bedrohung der Hauptstadt erhält der Verteidigungsbonus der Bogenschützen zusätzliches Gewicht.

Unter den bezahlbaren Aufträgen bevorzugt er den größten Zuwachs an Kampfkraft. Bei gleicher Stärke spart er Gold. Die Nahrung muss für das vergrößerte Heer reichen, und nach dem Kauf muss genug Gold für den Sold übrig bleiben.

## Code

- [evaluation.js](../src/ai/evaluation.js) bewertet Bauplätze, Erweiterungen des Straßennetzes und Feldblockaden.
- [strategy.js](../src/ai/strategy.js) vergleicht Rekrutierungsaufträge und stellt mögliche Aktionen mit Priorität, Kosten und Unterhalt zusammen.
- [search.js](../src/ai/search.js) spielt mögliche Aktionen für Extrem voraus und bewertet das Ergebnis.
- [computer.js](../src/ai/computer.js) wählt die nächste Aktion und verarbeitet die Zugfolge im Hotseat.
- [team.js](../src/ai/team.js) verteilt die Vorausschau auf Threads.
- [trade.js](../src/game/trade.js) prüft Handelsangebote. [room.js](../src/multiplayer/room.js) koordiniert Computerzüge beim Online-Host.
