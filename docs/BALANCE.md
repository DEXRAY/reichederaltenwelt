# Stand der Völkerbalance

[Zurück zur Balanceprüfung](AUSWERTUNG.md)

Diese Seite hält Vorgaben, Messwerte und offene Punkte fest, damit spätere Änderungen darauf aufbauen. Die geltenden Regeln stehen in [REGELN.md](REGELN.md). Nach einer neuen Messreihe die Tabellen ersetzen, nicht anhängen.

## Vorgaben

- Der Volksruhm soll unterschiedliche Spielweisen fördern. Ein Bonus, den alle ohnehin nebenbei erreichen, lenkt nicht.
- Bei normalem Spiel gibt es zum Start keinen Volksruhm. Wer seine Startdörfer gezielt danach setzt, darf ihn früh bekommen. Bei Elfen kommt das mit Computerspielern in höchstens 0,6 % der Starts vor.
- Die Balance gilt über alle Modi, also 2 bis 6 Spieler und 24, 36 und 48 Ruhm. Ein Volk darf in kurzen Partien stärker und in langen schwächer sein oder umgekehrt, wenn es sich insgesamt ausgleicht. Als Rahmen gilt ein Anteil von 0,85 bis 1,15 im Mittel aller Modi und 0,70 bis 1,30 im Mittel je Ruhmziel und je Spielerzahl. Einzelne Modi dürfen weiter abweichen.
- „Schwer“ bleibt als Zwischenstufe in seinen Entscheidungen unverändert. Verbesserungen kommen in „Sehr schwer“, und Extrem nutzt sie in seiner Vorausschau.
- Maßstab für die Stärke eines Volkes ist Extrem, weil es dessen Möglichkeiten am besten ausschöpft. „Sehr schwer“ eignet sich für schnelle Vorversuche, kann aber abweichen. Schattenelfen wirken dort zu viert schwach, mit Extrem nicht.

## Messwerte

Alle Werte mit Extrem stammen aus Versionen bis 1.47. Dort streute Extrem seine Startplätze versehentlich so stark wie „Mittel“. Seit 1.48 wählt es sie so gezielt wie „Sehr schwer“. In einem Vergleich mit je 1398 Partien zu viert bis 24 Ruhm, in denen nur die Gründung eines Platzes anders war, stieg dessen Anteil an den Siegen von 21,8 % auf 24,4 %. Die Werte daher mit 1.48 neu messen.

Anteil an den Siegen, 1 ist ausgeglichen. Alle Plätze spielen dieselbe Stufe bis 24 Ruhm, gemessen mit `scripts/levels.js` ab Karte 0.

| Stufe, Version, Partien | Spieler | Menschen | Elfen | Zwerge | Orks | Schattenelfen |
| --- | --- | --- | --- | --- | --- | --- |
| Extrem, 1.40, 300 | 4 | 1,02 | 1,85 | 0,88 | 0,58 | 0,67 |
| Extrem, 1.46, 75 | 4 | 0,93 | 1,07 | 1,20 | 1,00 | 0,80 |
| Extrem, 1.40, 300 | 2 | 0,87 | 1,60 | 0,80 | 0,92 | 0,82 |
| Extrem, 1.42, 300 | 2 | 0,73 | 1,13 | 0,92 | 1,00 | 1,22 |
| Sehr schwer, 1.44, 1.000 | 4 | 1,10 | 1,17 | 1,56 | 0,74 | 0,42 |
| Sehr schwer, 1.44, 1.000 | 2 | 0,82 | 1,05 | 1,11 | 1,21 | 0,81 |

Über alle 15 Modi mit „Sehr schwer“, Version 1.46, je 200 Partien (`node scripts/levels.js expert:expert:200 --all`):

| Spieler | Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle | 24 | 0,99 | 1,09 | 1,53 | 0,85 | 0,55 | 0,12 |
| alle | 36 | 0,99 | 1,34 | 1,33 | 0,74 | 0,59 | 0,12 |
| alle | 48 | 1,15 | 1,42 | 1,16 | 0,74 | 0,53 | 0,12 |
| 2 | alle | 0,79 | 1,05 | 1,22 | 1,14 | 0,79 | 0,13 |
| 3 | alle | 0,82 | 1,20 | 1,29 | 1,05 | 0,64 | 0,15 |
| 4 | alle | 1,12 | 1,27 | 1,44 | 0,64 | 0,53 | 0,15 |
| 5 | alle | 1,18 | 1,35 | 1,35 | 0,64 | 0,48 | 0,16 |
| 6 | alle | 1,30 | 1,53 | 1,41 | 0,41 | 0,35 | 0,16 |
| alle | alle | 1,04 | 1,28 | 1,34 | 0,78 | 0,56 | 0,07 |

Maßgeblich ist Extrem. Version 1.47 über 9 Modi mit je 75 Partien (`node scripts/levels.js extreme:extreme:75 --players 2,4,6 --target 24,36,48 --quick --threads 14`, 17 Minuten):

| Spieler | Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle | 24 | 1,09 | 1,00 | 1,04 | 0,98 | 0,89 | 0,24 |
| alle | 36 | 1,18 | 1,42 | 0,87 | 0,80 | 0,73 | 0,24 |
| alle | 48 | 1,22 | 1,33 | 1,16 | 0,69 | 0,60 | 0,24 |
| 2 | alle | 0,98 | 1,13 | 1,11 | 1,00 | 0,78 | 0,21 |
| 4 | alle | 1,20 | 1,40 | 0,91 | 0,80 | 0,69 | 0,25 |
| 6 | alle | 1,31 | 1,22 | 1,04 | 0,67 | 0,76 | 0,27 |
| alle | alle | 1,16 | 1,25 | 1,02 | 0,82 | 0,74 | 0,14 |

Diese Werte sind vorläufig: Danach wurde ein Fehler bei Extrem gefunden. Nach der Korrektur dieselbe Messung wiederholen und die Tabelle ersetzen.

Version 1.46 auf denselben 225 Karten (je 25 Partien), einmal mit voller Vorausschau und einmal mit `--quick`. Keiner der 80 Werte beider Tabellen lag weiter auseinander, als der Zufall erklärt:

| Spieler, Ruhm | Vorausschau | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle, alle | voll | 1,44 | 0,91 | 1,13 | 0,69 | 0,82 | 0,24 |
| alle, alle | `--quick` | 1,33 | 1,02 | 0,96 | 0,93 | 0,76 | 0,24 |

Mit Extrem schwanken die Werte bei 300 Partien um etwa ± 0,2, bei 75 Partien zu viert um ± 0,45. Nach 1.42 bekamen Menschen ihren Volksruhm schon ab der ersten Stadt und Schattenelfen erst ab Turm II. Seit 1.44 haben sich weder Völker noch Entscheidungen der Computer geändert, die Werte aus 1.46 gelten also auch für 1.44.

Gegen drei Gegner mit „Sehr schwer“ gewann Extrem in Version 1.40 etwa 63 % der Partien, fair wären 25 %. Mehr Vorausblicke (96 statt 48) oder 4 statt 3 Runden brachten nichts.

## Schon ausprobiert

Alle Versuche liefen mit „Sehr schwer“.

- **Elfen.** Der alte Ruhm für Feldarten machte fast ihren ganzen Vorsprung aus. Die zusätzliche Bewegung zählt etwas, das Naturmana kaum.
- **Orks.** +20 statt +10 Kampfkraft oder Bogenschützen statt Miliz bewirkten fast nichts. Beute aus Ruinen half deutlich, 3 statt 2 Waren nicht zusätzlich.
- **Schattenelfen.** Grabzehnt ohne Soldgrenze und mit Vorrang half nicht, auch nicht mit 3 oder 4 Gold Beute. Billigere Turmstufen, +10 Kampfkraft, Ruhm je Siedlung mit Turm und zusätzliches Schattenmana halfen kaum oder gar nicht.
- **Manaquellen.** Computer mit Schattenelfen bevorzugten sie beim Start zu stark. „Sehr schwer“ und Extrem tun das nicht mehr, „Schwer“ weiterhin.

## Offen

- **Menschen und Königsfrieden.** Bis 1.46 brachte der Zauber beliebig oft 2 Ruhm. Mit Extrem gewannen Menschen dadurch zu sechst bis 48 Ruhm das 3,4-Fache ihres Anteils. Seit 1.47 bringt er beim ersten Mal 2 Ruhm, beim zweiten Mal 1 und ist danach gesperrt. Auf 15 gleichen Karten zu sechst bis 48 Ruhm (`--quick`) sank der Ruhm daraus von 6,0 auf 2,5. Menschen kamen im Schnitt auf 41,8 statt 43,6 Ruhm, die anderen Völker auf 39,4 bis 42,0 statt 36,5 bis 38,9. Ihr Anteil an den Siegen fiel von 3,67 auf 2,00, bei so wenigen Partien ist das nur ein Hinweis. Die Messung über alle Modi steht noch aus.
- **Orks** sind mit Extrem zu sechst sehr schwach (0,20), zu zweit und zu viert nicht. Mit 1.48 erneut beurteilen, denn die zu starken Menschen drückten alle anderen.
- Schattenelfen liegen mit Extrem bei 0,82 und mit `--quick` bei 0,76, einzeln jeweils knapp innerhalb der Schwankung. Mit „Schwer“ und „Sehr schwer“ sind sie klar zu schwach, das liegt zum Teil am Spiel dieser Stufen. Fallen sie mit Extrem deutlich unter 1, anders ausgleichen als mit Ruhm zum Start.
- Nächste Messung mit 1.48: `node scripts/levels.js extreme:extreme:75 --players 2,4,6 --target 24,36,48 --quick --threads 14`, geschätzt 17 Minuten.
- Mit „Sehr schwer“ enden zu dritt bis 48 Ruhm etwa 80 % der Partien mit einem Militärsieg, zu zweit etwa 70 %.
- Ab 4 Spielern lohnen sich große Heere für die Computer wenig, Militärsiege kommen kaum vor.
