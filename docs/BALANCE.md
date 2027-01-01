# Stand der Völkerbalance

[Zurück zur Balanceprüfung](AUSWERTUNG.md)

Diese Seite hält Vorgaben, Messwerte und offene Punkte fest, damit spätere Änderungen darauf aufbauen. Die geltenden Regeln stehen in [REGELN.md](REGELN.md). Nach einer neuen Messreihe die Tabellen ersetzen, nicht anhängen.

## Vorgaben

- Der Volksruhm soll unterschiedliche Spielweisen fördern. Ein Bonus, den alle ohnehin nebenbei erreichen, lenkt nicht.
- Bei normalem Spiel gibt es zum Start keinen Volksruhm. Wer seine Startdörfer gezielt danach setzt, darf ihn früh bekommen. Bei Elfen kommt das mit Computerspielern in höchstens 0,6 % der Starts vor.
- „Schwer“ bleibt als Zwischenstufe in seinen Entscheidungen unverändert. Verbesserungen kommen in „Sehr schwer“, und Extrem nutzt sie in seiner Vorausschau.
- Maßstab für die Stärke eines Volkes ist Extrem, weil es dessen Möglichkeiten am besten ausschöpft. „Sehr schwer“ eignet sich für schnelle Vorversuche, kann aber abweichen. Schattenelfen wirken dort zu viert schwach, mit Extrem nicht.

## Messwerte

Anteil an den Siegen, 1 ist ausgeglichen. Alle Plätze spielen dieselbe Stufe bis 24 Ruhm, gemessen mit `scripts/levels.js` ab Karte 0.

| Stufe, Version, Partien | Spieler | Menschen | Elfen | Zwerge | Orks | Schattenelfen |
| --- | --- | --- | --- | --- | --- | --- |
| Extrem, 1.40, 300 | 4 | 1,02 | 1,85 | 0,88 | 0,58 | 0,67 |
| Extrem, 1.46, 75 | 4 | 0,93 | 1,07 | 1,20 | 1,00 | 0,80 |
| Extrem, 1.40, 300 | 2 | 0,87 | 1,60 | 0,80 | 0,92 | 0,82 |
| Extrem, 1.42, 300 | 2 | 0,73 | 1,13 | 0,92 | 1,00 | 1,22 |
| Sehr schwer, 1.44, 1.000 | 4 | 1,10 | 1,17 | 1,56 | 0,74 | 0,42 |
| Sehr schwer, 1.44, 1.000 | 2 | 0,82 | 1,05 | 1,11 | 1,21 | 0,81 |

Mit Extrem schwanken die Werte bei 300 Partien um etwa ± 0,2, bei 75 Partien zu viert um ± 0,45. Nach 1.42 bekamen Menschen ihren Volksruhm schon ab der ersten Stadt und Schattenelfen erst ab Turm II. Seit 1.44 haben sich weder Völker noch Entscheidungen der Computer geändert, die Werte aus 1.46 gelten also auch für 1.44.

Gegen drei Gegner mit „Sehr schwer“ gewann Extrem in Version 1.40 etwa 63 % der Partien, fair wären 25 %. Mehr Vorausblicke (96 statt 48) oder 4 statt 3 Runden brachten nichts.

## Schon ausprobiert

Alle Versuche liefen mit „Sehr schwer“.

- **Elfen.** Der alte Ruhm für Feldarten machte fast ihren ganzen Vorsprung aus. Die zusätzliche Bewegung zählt etwas, das Naturmana kaum.
- **Orks.** +20 statt +10 Kampfkraft oder Bogenschützen statt Miliz bewirkten fast nichts. Beute aus Ruinen half deutlich, 3 statt 2 Waren nicht zusätzlich.
- **Schattenelfen.** Grabzehnt ohne Soldgrenze und mit Vorrang half nicht, auch nicht mit 3 oder 4 Gold Beute. Billigere Turmstufen, +10 Kampfkraft, Ruhm je Siedlung mit Turm und zusätzliches Schattenmana halfen kaum oder gar nicht.
- **Manaquellen.** Computer mit Schattenelfen bevorzugten sie beim Start zu stark. „Sehr schwer“ und Extrem tun das nicht mehr, „Schwer“ weiterhin.

## Offen

- Zu viert liegen mit Extrem seit 1.44 alle Völker innerhalb der Schwankung um 1. Ob Schattenelfen (0,80) wirklich zurückliegen, zeigen erst mehr Partien ab Karte 15: `node scripts/levels.js extreme:extreme:150 --from 15 --threads 14`. Fallen sie deutlich unter 1, anders ausgleichen als mit Ruhm zum Start.
- Zu zweit ist der Stand seit 1.44 mit Extrem noch nicht gemessen: `node scripts/levels.js extreme:extreme:300 --players 2 --threads 14`.
- Mit Extrem bis 48 Ruhm gibt es keine belastbare Messung. Mit „Sehr schwer“ waren Elfen dort stark, Orks und Schattenelfen schwach.
- Orks sind mit „Sehr schwer“ zu viert eher schwach und zu zweit eher stark. Mit Extrem liegen sie zu viert bei 1.
- Ab 4 Spielern lohnen sich große Heere für die Computer wenig, Militärsiege kommen kaum vor.
