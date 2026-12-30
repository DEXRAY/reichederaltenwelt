# Wie die Computerspieler entscheiden

[Zurück zur Spielanleitung](../README.md)

Im Hotseat berechnet der Browser die Computerzüge zwischen den menschlichen Spielern. Online übernimmt das der Host. Alle Spielstärken nutzen dieselben Ressourcen, Kosten, Aktionsgrenzen und Kampfwürfe wie die Menschen.

## Von der Gründung bis zum Zug

1. **Standort wählen.** Der Computer bewertet freie Ecken anhand der angrenzenden Rohstoffe, Trefferzahlen und Vielfalt. Beim zweiten Dorf erhalten bereits erschlossene Rohstoffarten weniger Gewicht. Er berücksichtigt auch den Abstand zur Hauptstadt und prüft, welche Startstraße einen guten Anschluss bietet.
2. **Aktionen prüfen.** Vor jeder Aktion bewertet der Computer die aktuelle Lage neu. Er prüft unter anderem Siedlungen, Straßen, Gebäude, Forschung, Rekrutierung, erreichbare Ziele und ausgewählte Zauber. Eine bedrohte Hauptstadt erhöht beispielsweise die Priorität der Verteidigung.
3. **Vorräte prüfen.** Für sein bevorzugtes Vorhaben ermittelt der Computer fehlende Waren. Bei einer Rekrutierung kalkuliert er den Unterhalt mit den zusätzlichen Truppen. Ein Heldenzug kann fehlende Rohstoffe beschaffen.
4. **Eine Aktion wählen.** Bereits verbrauchte und unbezahlbare Aktionen scheiden aus. Der Computer gibt einen einzelnen Befehl an dieselbe Regelprüfung wie ein menschlicher Spieler. Wenn keine Aktion infrage kommt, passt er.

## Spielstärken

| Stufe | Entscheidung |
| --- | --- |
| Leicht | Zieht dreimal zufällig eine bezahlbare Aktion und wählt die mit der höchsten Priorität. Eine erreichbare Ruine kommt auch mit bis zu 30 Punkten Nachteil infrage. |
| Mittel | Addiert zu jeder Priorität einen Zufallswert von 0 bis unter 36. Greift eine erreichbare Ruine ab Gleichstand der Kampfwerte an. Prüft vor der Rekrutierung, ob die Nahrung ausreicht. |
| Schwer | Gewichtet die Prioritäten ohne zusätzlichen Zufallswert bei der Aktionswahl. Wertet Ausgaben ab, die zu Hunger oder fehlendem Sold führen. Prüft Markttausch, Märsche zu angreifbaren Hauptstädten und Zauber gegen einen Eindringling oder das führende Reich. |

Die Zufallskomponente bei der Gründung ist auf Leicht am größten und auf Schwer am kleinsten. Die Kampfergebnisse bleiben auf allen Stufen zufallsabhängig.

Computer eröffnen keine Handelsangebote an andere Reiche. Für eingehende Angebote gelten auf allen Stufen die [Handelsregeln](../README.md#mit-computerspielern-spielen).

## Code

- [evaluation.js](../src/ai/evaluation.js) bewertet Bauplätze und Erweiterungen des Straßennetzes.
- [strategy.js](../src/ai/strategy.js) stellt mögliche Aktionen mit Priorität, Kosten und Unterhalt zusammen.
- [computer.js](../src/ai/computer.js) wählt die nächste Aktion und verarbeitet die Zugfolge im Hotseat.
- [trade.js](../src/game/trade.js) prüft Handelsangebote. [room.js](../src/multiplayer/room.js) koordiniert Computerzüge beim Online-Host.
