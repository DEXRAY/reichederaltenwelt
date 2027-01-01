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

## Andere Karten

Ohne Angabe spielen beide Skripte auf Varianten der Standardkarte. Darauf beziehen sich auch alle Messwerte in [BALANCE.md](BALANCE.md). Mit `--map` und einem [Kartencode](REGELN.md#karten) läuft dieselbe Auswertung auf einer anderen Karte. Die Ausgabe nennt ihren Namen und Code.

```bash
node scripts/levels.js expert:expert:1000 --map HWR82Y
```

```bash
node scripts/balance.js four 5 --map HWR82Y
```

Ein Code ohne Zahl stellt nur die Regler ein, jede Ausgangssituation bekommt dann eine eigene Karte dieser Art. Ein Code mit Zahl wie `HWR82Y-4192` spielt immer genau diese Karte. Eigene Codes zeigt das Spiel unter **Karte ändern**. Die Beispiele haben diese Codes:

| Karte | Code | Karte | Code |
| --- | --- | --- | --- |
| Standardkarte | `A77F95` | Versiegelte Täler | `DZN8ZB` |
| Landenge | `AKH67P` | Inselreich | `HWR82Y` |
| Drei Reiche | `ACY2VN` | Zerklüftet | `B9VCE3` |
| Bewachte Minen | `AHKXV7` | Großer Krieg | `P1FK8W` |

## Spielweisen und Grenzen

Die acht [Versuchsprofile](../scripts/strategies.js) setzen Schwerpunkte auf Ausbau (`build`), Forschung (`study`), Magie (`magic`), Ruinen (`ruins`), gemischtes Spiel (`mix`), schnellen Angriff (`rush`), vorbereitete Belagerung (`siege`) und Verteidigung (`guard`). Sie verwenden die Standortbewertung der Computerspieler und eigene Prioritäten für ihre Aktionen. Die Ergebnisse erlauben Aussagen über diese Profile. Sie messen weder die drei KI-Spielstärken noch das optimale Spiel eines Menschen.

Für jede Partie prüft `World.act` die Aktionen. [random.js](../scripts/random.js) liefert reproduzierbare Zufallsfolgen. [maps.js](../scripts/maps.js) wählt die Karten. Karte, Gründung, Kämpfe und Produktion erhalten eigene Startwerte. Die Partien verteilen sich auf alle Prozessorkerne. Die Zahl der Kerne ändert nur die Dauer, nicht das Ergebnis.

## Spielstärken und Völker vergleichen

[scripts/levels.js](../scripts/levels.js) lässt die Computerspieler selbst gegeneinander antreten. Jede Angabe besteht aus der geprüften Stufe, der Stufe der Gegner und der Zahl der Partien. Sitzt auf allen Plätzen dieselbe Stufe, zählen alle Plätze, sonst nur der erste.

```bash
node scripts/levels.js expert:hard:1000 extreme:extreme:100 --players 4 --target 24
```

Jede Karte kommt einmal je Volk vor, 100 Partien brauchen also 20 Karten. Mit `--from` beginnt ein Teilstück bei einer späteren Karte: Nach `--from 0` mit 100 Partien folgt `--from 20`. Die Siege der Teilstücke lassen sich dann zusammenzählen. `--threads` begrenzt die Prozessorkerne. `--policy`, `--playouts`, `--depth`, `--width` und `--caution` ändern für Versuche die Vorausschau von Extrem. Ein fairer Anteil von 1 heißt, dass das Volk so oft gewinnt wie bei gleichen Chancen. Eine Partie mit Extrem dauert mehrere hundert Mal so lange wie eine andere. Die Restzeit steht während des Laufs in der Konsole, Strg+C zeigt den Zwischenstand.

### Mehrere Spielerzahlen und Ruhmziele zusammen

`--players` und `--target` nehmen mehrere Werte mit Komma. Das Skript spielt dann jede Kombination mit der angegebenen Zahl von Partien und gibt am Ende eine gemeinsame Tabelle aus. `--all` steht für 2 bis 6 Spieler mit den drei Partielängen der Startauswahl (24, 36 und 48 Ruhm), zusammen 15 Modi. Einzelne Angaben schränken `--all` ein.

```bash
node scripts/levels.js extreme:extreme:25 --all --threads 14
```

```bash
node scripts/levels.js extreme:extreme:75 --players 2,4 --target 24,48 --threads 14
```

- Die oberen Zeilen zeigen jeden Modus, `alle` mittelt über Ruhmziele oder Spielerzahlen. Jeder Modus zählt gleich viel. Die letzte Zeile ist der Gesamtwert.
- `±` ist die Schwankung durch Zufall für ein einzelnes Volk. Ein einzelner Modus schwankt stark, das Mittel über viele Modi deutlich weniger.
- Darunter steht je Volk, was außerhalb des Rahmens aus den [Vorgaben zur Balance](BALANCE.md#vorgaben) liegt. `unsicher` heißt, dass auch Zufall die Abweichung erklären kann.
- Die Modi kommen abwechselnd an die Reihe. Strg+C zeigt deshalb auch nach kurzer Zeit eine brauchbare Übersicht. Mit `--from` lässt sich die Messung auf weiteren Karten fortsetzen: Nach 25 Partien je Modus folgt `--from 5`.
- `--quick` lässt Extrem nur 8 statt 16 Aktionen mit 12 statt 48 Ausblicken vergleichen, siehe [Schnelle Vorausschau](#schnelle-vorausschau).
- Die Rechenzeit wächst etwa mit dem Quadrat der Spielerzahl und mit dem Ruhmziel.

### Schnelle Vorausschau

```bash
node scripts/levels.js extreme:extreme:25 --all --quick --threads 14
```

Mit `--quick` braucht eine Partie etwa ein Drittel der Zeit. Extrem im Spiel bleibt unverändert, der Schalter gilt nur für die Auswertung. Die Ausgabe nennt die verkürzte Vorausschau, damit sich ihre Werte nicht mit vollen Messungen vermischen.

So oft gewann der erste Platz gegen lauter Gegner mit „Sehr schwer“ (Version 1.46, zu viert wären 25 % fair, zu zweit 50 %):

| Aktionen, Ausblicke, Runden | 4 Spieler, 24 Ruhm | 4 Spieler, 48 Ruhm | 2 Spieler, 24 Ruhm | Zeit |
| --- | --- | --- | --- | --- |
| 16, 48, 3 (voll) | 49 % | 92 % | 77 % | 1 |
| 8, 12, 3 (`--quick`) | 53 % | 83 % | 76 % | 0,36 |
| 8, 12, 2 | 40 % | | | 0,23 |
| 4, 8, 3 | 38 % | | | 0,21 |
| 16, 48, 1 | 34 % | | | 0,18 |
| 8, 12, 1 | 34 % | | | 0,08 |
| 4, 8, 1 | 33 % | | | 0,06 |

Je 100 Partien, bis 48 Ruhm 60. Die Werte schwanken um etwa ± 10 Prozentpunkte. Auch die Balance der Völker stimmt im Rahmen der Schwankung überein: Mit Version 1.46 lag bei 225 gleichen Karten keiner der 80 Werte weiter auseinander, als der Zufall erklärt (Werte in [BALANCE.md](BALANCE.md#messwerte)). Abweichungen unter etwa 0,3 im Gesamtwert kann dieser Vergleich nicht ausschließen. Weniger Runden sparen viel Zeit, kosten aber so viel Spielstärke, dass kaum mehr als „Sehr schwer“ übrig bleibt.

Aktuelle Messwerte, Vorgaben und bereits verworfene Ideen stehen im [Stand der Völkerbalance](BALANCE.md).

## Werte der Computer lernen

Die Prioritäten der Computer und die Stellungsbewertung von Extrem sind gelernt. Nach größeren Regeländerungen, etwa am Kampf oder an Kosten, lohnt sich ein neuer Durchlauf. [scripts/learn.js](../scripts/learn.js) spielt dafür auf allen acht Kartentypen mit 2 bis 6 Spielern und 24, 36 und 48 Ruhm.

```bash
node scripts/learn.js priorities --threads 14
```

```bash
node scripts/learn.js evaluation --threads 14
```

- **priorities** spielt fünf Runden mit je 4000 Partien. Jeder Platz spielt mit zufällig leicht verstellten Prioritäten. Was häufiger gewinnt, verschiebt den Wert für die nächste Runde. Am Ende stehen die bisherigen und die gelernten Zahlen nebeneinander. In der Cloud-Umgebung dauert das etwa 15 Minuten. Die Zahlen gerundet nach `priorities` und `margins` in [strategy.js](../src/ai/strategy.js) übernehmen. Schwankt ein Wert zwischen den Runden oder ändert er sich kaum, spielt er keine große Rolle.
- **evaluation** lernt aus Stellungen, woran man den späteren Sieger erkennt. Zuerst die Prioritäten übernehmen, dann lernen und die beiden Zeilen nach `weights` in [search.js](../src/ai/search.js) übertragen. Ein kleinerer Fehler auf den Kontrollpartien ist besser.
- Danach die Abstufung prüfen, etwa mit `node scripts/levels.js medium:easy:200 hard:medium:200 expert:hard:200 extreme:expert:50` auf mehreren Karten mit `--map`. Der Anteil muss überall über 1 liegen. Die Stufen stellt `blindness` in [evaluation.js](../src/ai/evaluation.js) ein.

## Ergebnisse lesen

- Halte für jeden Vergleich Spielversion, Ruhmziel, Modus und Anzahl der Ausgangssituationen fest. Das Skript gibt sie zu Beginn aus.
- `count` zählt die berücksichtigten Fälle, `first` nennt die früheste Runde und `median` den mittleren Rundenwert. Bei Kämpfen um Ruinen und den Drachen zählt der erste Sieg je Stufe und Partie.
- Die Auswertung bricht nach 45 Runden ab. Partien ohne Sieger zählen bei der Berechnung von Siegrunden nicht mit. In den Solo- und Biomentabellen umfasst `meanScore` auch ihren letzten Ruhmstand. Im Spiel selbst gibt es keine solche Rundengrenze.
- Vergleiche Sieghäufigkeit und Rundenzahl gemeinsam. Ein früher Einzelsieg sagt wenig darüber aus, wie zuverlässig eine Strategie funktioniert.
