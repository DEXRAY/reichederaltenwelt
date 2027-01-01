# Balance prüfen

[Zurück zum Projekt](../README.md)

Die Auswertung wird bei Bedarf mit Node.js gestartet. Die normalen Tests prüfen einzelne Berechnungen. Eine Versuchsreihe startet nur durch den Aufruf von [scripts/balance.js](../scripts/balance.js).

## Versuchsreihen

Die letzte Zahl legt die Anzahl der reproduzierbaren Ausgangssituationen pro Vergleich fest. Ohne Angabe verwendet das Skript fünf. Für einen vollständigen Durchlauf der fünf Völker wähle ein Vielfaches von fünf.

| Aufruf | Vergleich |
| --- | --- |
| `node scripts/balance.js duel 5` | Jede Paarung der acht Spielweisen in beiden Sitzreihenfolgen |
| `node scripts/balance.js four 5` | 14 Vierergruppen mit je vier Sitzreihenfolgen. Jede Paarung kommt gleich oft vor. |
| `node scripts/balance.js solo 5` | Fünf Spielweisen im Standardspiel, mit Rangboni, ohne weiteren Straßenbau oder ohne Siedlungsausbau |
| `node scripts/balance.js biome 5` | Bau, Magie und Ruinen mit je einer anderen Feldart am zweiten Startdorf. Die Trefferzahl des Vergleichsfeldes ist immer 8. |

Beim Biomenvergleich bleibt der Startvorrat nach der Gründung unverändert. Damit misst der Versuch den Einfluss des Feldes im laufenden Spiel. Die Vergleiche ohne Straßenbau behalten beide kostenlosen Startstraßen.

## Spielweisen und Grenzen

Die acht [Versuchsprofile](../scripts/strategies.js) setzen Schwerpunkte auf Ausbau (`build`), Forschung (`study`), Magie (`magic`), Ruinen (`ruins`), gemischtes Spiel (`mix`), schnellen Angriff (`rush`), vorbereitete Belagerung (`siege`) und Verteidigung (`guard`). Sie verwenden die Standortbewertung der Computerspieler und eigene Prioritäten für ihre Aktionen. Die Ergebnisse erlauben Aussagen über diese Profile. Sie messen weder die drei KI-Spielstärken noch das optimale Spiel eines Menschen.

Für jede Partie prüft `World.act` die Aktionen. [random.js](../scripts/random.js) liefert reproduzierbare Zufallsfolgen. Karte, Gründung, Kämpfe und Produktion erhalten eigene Startwerte. Die Partien verteilen sich auf alle Prozessorkerne. Die Zahl der Kerne ändert nur die Dauer, nicht das Ergebnis.

## Spielstärken und Völker vergleichen

[scripts/levels.js](../scripts/levels.js) lässt die Computerspieler selbst gegeneinander antreten. Jede Angabe besteht aus der geprüften Stufe, der Stufe der Gegner und der Zahl der Partien. Sitzt auf allen Plätzen dieselbe Stufe, zählen alle Plätze, sonst nur der erste.

```bash
node scripts/levels.js expert:hard:1000 extreme:extreme:100 --players 4 --target 24
```

Jede Karte kommt einmal je Volk vor, 100 Partien brauchen also 20 Karten. Mit `--from` beginnt ein Teilstück bei einer späteren Karte: Nach `--from 0` mit 100 Partien folgt `--from 20`. Die Siege der Teilstücke lassen sich dann zusammenzählen. `--threads` begrenzt die Prozessorkerne. `--policy`, `--playouts`, `--depth` und `--caution` ändern für Versuche die Vorausschau von Extrem. Ein fairer Anteil von 1 heißt, dass das Volk so oft gewinnt wie bei gleichen Chancen. Eine Partie mit Extrem dauert mehrere hundert Mal so lange wie eine andere. Die Restzeit steht während des Laufs in der Konsole, Strg+C zeigt den Zwischenstand.

Aktuelle Messwerte, Vorgaben und bereits verworfene Ideen stehen im [Stand der Völkerbalance](BALANCE.md).

## Ergebnisse lesen

- Halte für jeden Vergleich Spielversion, Ruhmziel, Modus und Anzahl der Ausgangssituationen fest. Das Skript gibt sie zu Beginn aus.
- `count` zählt die berücksichtigten Fälle, `first` nennt die früheste Runde und `median` den mittleren Rundenwert. Bei Kämpfen um Ruinen und den Drachen zählt der erste Sieg je Stufe und Partie.
- Die Auswertung bricht nach 45 Runden ab. Partien ohne Sieger zählen bei der Berechnung von Siegrunden nicht mit. In den Solo- und Biomentabellen umfasst `meanScore` auch ihren letzten Ruhmstand. Im Spiel selbst gibt es keine solche Rundengrenze.
- Vergleiche Sieghäufigkeit und Rundenzahl gemeinsam. Ein früher Einzelsieg sagt wenig darüber aus, wie zuverlässig eine Strategie funktioniert.
