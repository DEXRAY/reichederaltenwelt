# Wie die Computerspieler entscheiden

[Zurück zur Spielanleitung](../README.md)

Im Hotseat berechnet der Browser die Computerzüge zwischen den menschlichen Spielern. Online übernimmt das der Host. Alle Spielstärken nutzen dieselben Ressourcen, Kosten, Aktionsgrenzen und Kampfwürfe wie die Menschen.

## Von der Gründung bis zum Zug

1. **Standort wählen.** Der Computer bewertet freie Ecken anhand der angrenzenden Rohstoffe, Trefferzahlen und Vielfalt. Beim zweiten Dorf erhalten bereits erschlossene Rohstoffarten weniger Gewicht. Er berücksichtigt auch den Abstand zur Hauptstadt und prüft, welche Startstraße einen guten Anschluss bietet.
2. **Aktionen prüfen.** Vor jeder Aktion bewertet der Computer die aktuelle Lage neu. Er prüft unter anderem Siedlungen, Straßen, Gebäude, Forschung, Rekrutierung, erreichbare Ziele und ausgewählte Zauber. Eine bedrohte Hauptstadt erhöht beispielsweise die Priorität der Verteidigung.
3. **Vorräte prüfen.** Für sein bevorzugtes Vorhaben ermittelt der Computer fehlende Waren. Bei einer Rekrutierung kalkuliert er den Unterhalt mit den zusätzlichen Truppen. Ein Heldenzug kann fehlende Rohstoffe beschaffen.
4. **Eine Aktion wählen.** Bereits verbrauchte und unbezahlbare Aktionen scheiden aus. Der Computer gibt einen einzelnen Befehl an dieselbe Regelprüfung wie ein menschlicher Spieler. Wenn keine Aktion infrage kommt, passt er.

## Zauber

Der Computer prüft dieselben [Zaubervarianten](REGELN.md#magie) wie das Menü. Er kann Engpässe etwa mit Keimsegen oder Goldgriff ausgleichen. Vor einem schwierigen Angriff berücksichtigt er die verfügbaren Vorbereitungen, gegnerische Konter und leichte Einheiten. Bei Beschwörungen beachten Mittel und Schwer den unmittelbaren Nahrungsbedarf.

Sehr schwer zieht Zauber vor, die seinem Volk noch [Ruhm](REGELN.md#ruhm-der-völker) bringen. Mit Orks bereitet es dafür auch Angriffe vor, die es ohnehin gewinnen würde.

Die Doppelrune kommt nur bei einer bezahlbaren Wiederholung infrage. Nach dem Wirken prüft der Computer die freigeschalteten Aktionen erneut. Ist etwa ein geplanter Bauplatz inzwischen besetzt, sucht er eine andere Möglichkeit. Fehlt jede sinnvolle Aktion, passt er.

## Spielstärken

| Stufe | Entscheidung |
| --- | --- |
| Leicht | Zieht dreimal zufällig eine bezahlbare Aktion und wählt die mit der höchsten Priorität. Eine erreichbare Ruine kommt auch mit bis zu 30 Punkten Nachteil infrage. |
| Mittel | Addiert zu jeder Priorität einen Zufallswert von 0 bis unter 36. Greift eine erreichbare Ruine ab Gleichstand der Kampfwerte an. Prüft vor der Rekrutierung, ob die Nahrung ausreicht. |
| Schwer | Gewichtet die Prioritäten ohne zusätzlichen Zufallswert bei der Aktionswahl. Wertet Ausgaben ab, die zu Hunger oder fehlendem Sold führen. Prüft Markttausch, Märsche zu angreifbaren Hauptstädten und Zauber gegen einen Eindringling oder das führende Reich. Gründet weiter Dörfer, baut früh eine Taverne und geht dann über Schmiede und Stall auf Ritter. Baut bevorzugt die Siedlung mit dem Magierturm aus, damit der Turm mitwachsen kann. Rekrutiert ab 6 Einheiten zunehmend seltener. Stellt eine Eroberung zurück, wenn sie noch keine Mehrheit der Hauptstädte bringt. |
| Sehr schwer | Handelt wie Schwer, setzt aber andere Prioritäten. Taverne, Forschung und der Ausbau zu Städten und Metropolen kommen früher, Kaserne, Markt und Rekrutierung später. Ab vier Spielern baut es früh einen Magierturm. Tauscht am Markt nur, wenn der Handel den geplanten Kauf abschließt. Bei zwei oder drei Spielern gelten eigene Gewichte: Je näher der stärkste Gegner an der Eroberung der Hauptstadt ist, desto wichtiger werden Kaserne, Schießplatz, Mauer und Truppen. |
| Extrem | Spielt mögliche Aktionen vor jeder Entscheidung mehrfach durch und wählt danach. Siehe [Vorausschau](#vorausschau). |

Die Zufallskomponente bei der Gründung ist auf Leicht am größten und ab Schwer am kleinsten. Die Kampfergebnisse bleiben auf allen Stufen zufallsabhängig.

## Vorausschau

Extrem prüft auch Aktionen, die den festen Prioritäten entgehen: jeden bezahlbaren Zauber, riskantere Angriffe, weitere Bauplätze, einzelne Truppenarten und das Passen.

1. **Auswählen.** Der Zug, den Sehr schwer machen würde, und die aussichtsreichsten Alternativen kommen in die engere Wahl.
2. **Weiterspielen.** Auf einer Kopie der Partie folgt auf jede Aktion ein Ausblick über drei Runden. Darin spielen alle Reiche wie Sehr schwer. Jede Aktion trifft auf dieselben Würfelfolgen, damit der Vergleich fair bleibt.
3. **Bewerten.** Am Ende des Ausblicks schätzt eine Bewertung die Siegchance aus Ruhm, Erträgen, Siedlungen, Forschung, Türmen und weiteren öffentlichen Werten. Ihre Gewichte stammen aus Partien zwischen Computern.
4. **Halbieren.** Nach jedem Durchgang fällt die schwächere Hälfte weg. Die übrigen Aktionen erhalten mehr Ausblicke. Dieses Verfahren heißt Sequential Halving.
5. **Entscheiden.** Extrem weicht nur vom Zug von Sehr schwer ab, wenn die Alternative in den Ausblicken deutlich besser abschneidet.

Die Ausblicke würfeln mit eigenen Zufallszahlen. Extrem kennt also weder die nächste Produktion noch das Ergebnis eines Kampfes. Im Hotseat zeigt das Spiel währenddessen an, welcher Computer überlegt.

Der Browser verteilt die Ausblicke auf bis zu acht Hintergrundthreads und lässt einen Prozessorkern für die Seite frei. Die Kopien der Partie merken sich außerdem, was nur von Gelände, Straßen und Siedlungen abhängt, bis sich daran etwas ändert. Beides verkürzt nur die Wartezeit, die Entscheidungen bleiben gleich. Sind keine Threads verfügbar, etwa beim Öffnen von `index.html` ohne Server, rechnet die Seite selbst. Auch die Auswertung mit `scripts/levels.js` rechnet jede Partie in einem Thread, weil sie schon alle Kerne mit eigenen Partien belegt. Online muss Extrem neu überlegen, wenn inzwischen jemand gezogen hat.

## Handel

Ab **Schwer** handeln Computer selbstständig am Markt. Computer unterbreiten anderen Reichen keine Angebote. Für eingehende Angebote gilt auf allen Stufen:

- Sie nehmen einen Tausch nur an, wenn sie mehr einlagern können, als sie abgeben.
- Sie bieten nur Waren über dem Durchschnitt ihrer fünf Grundvorräte und nehmen nur Waren unter diesem Durchschnitt an.
- Mindestens 80 % des bisherigen Durchschnitts müssen von der abgegebenen Ware übrig bleiben. Gold und Nahrung für den Armeeunterhalt bleiben reserviert.
- Wer mit Truppen an einer ihrer Siedlungen steht, ihren Helden direkt angreifen kann oder ihre Hauptstadt besetzt, erhält eine Absage.

## Feldblockaden

Ein Held kann beim nächsten Produktionswurf die Erträge gegnerischer Siedlungen auf seinem Feld verhindern. Eigene Siedlungen und Gebäude produzieren weiter. Wer den Helden auf ein anderes Feld zieht, gibt die bisherige Blockade auf.

- **Leicht** achtet bei der Rohstoffsuche auf den eigenen Bedarf. Eine Blockade ergibt sich dabei zufällig.
- **Mittel** vergleicht den erwarteten Würfelertrag auf den erreichbaren freien Feldern. Es zählt der gesamte Ertrag aller angrenzenden gegnerischen Siedlungen. Vorräte und alternative Bezugsquellen der Gegner spielen dabei keine Rolle.
- **Schwer** und höhere Stufen gewichten den entgangenen Ertrag für jedes betroffene Reich einzeln. Eine Blockade lohnt sich besonders, wenn der Vorrat nach dem Unterhalt klein ist, andere Felder wenig liefern oder das Reich kurz vor dem Sieg steht. Sichere Einnahmen aus Gebäuden in der nächsten Runde mildern einen Engpass. Bei Mana zählen die drei nutzbaren Farben mit ihrer jeweiligen Wahrscheinlichkeit.

Eine Stadt an einer 6 erhält im Schnitt 0,83 Rohstoffe pro Runde. Bei drei Würfen gibt es je fünf passende Würfelpaare von 36, und jeder Treffer liefert zwei Rohstoffe. Zwei Dörfer an einer 5 kommen zusammen auf 0,67. Mittel bevorzugt bei der Blockade die Stadt. Hat ihr Besitzer bereits reichlich Holz, während die beiden Dörfer die einzige Getreidequelle für ein großes Heer sind, kann Schwer stattdessen das Kornfeld wählen.

Mittel und Schwer berücksichtigen auch den Wert der aktuellen Position. Sie können den Helden stehen lassen und andere Aktionen nutzen. Ein Angriff, die Rückeroberung der Hauptstadt oder die eigene Versorgung können wichtiger sein als eine Blockade.

## Rekrutierung

Der Computer vergleicht einzelne Truppen und gemischte Aufträge bis zu den Ausbildungslimits seiner Gebäude. Das gilt auch für Armeen mit mehr Einheiten, als an der [Front](REGELN.md#kämpfe-und-abenteuer) Platz haben. Was in der Reserve landet, zählt dabei nur mit +5. Er berechnet für den gesamten Auftrag die Kosten, die neue Kampfkraft und den Unterhalt. Bei den Orks zählt die zusätzliche Miliz einmal pro Auftrag. Bei einer Bedrohung der Hauptstadt erhält der Verteidigungsbonus der Bogenschützen zusätzliches Gewicht.

Unter den bezahlbaren Aufträgen bevorzugt er den größten Zuwachs an Kampfkraft. Bei gleicher Stärke spart er Gold. Mittel prüft, ob die Nahrung für das vergrößerte Heer reicht. Schwer lässt beim Kauf außerdem genug Gold für den Sold übrig. Der beste Auftrag konkurriert anschließend mit den übrigen Aktionen des Zuges.

## Code

- [evaluation.js](../src/ai/evaluation.js) bewertet Bauplätze, Erweiterungen des Straßennetzes und Feldblockaden.
- [strategy.js](../src/ai/strategy.js) vergleicht Rekrutierungsaufträge und stellt mögliche Aktionen mit Priorität, Kosten und Unterhalt zusammen.
- [search.js](../src/ai/search.js) spielt mögliche Aktionen für Extrem voraus und bewertet das Ergebnis.
- [computer.js](../src/ai/computer.js) wählt die nächste Aktion und verarbeitet die Zugfolge im Hotseat.
- [team.js](../src/ai/team.js) verteilt die Vorausschau auf Threads.
- [trade.js](../src/game/trade.js) prüft Handelsangebote. [room.js](../src/multiplayer/room.js) koordiniert Computerzüge beim Online-Host.
