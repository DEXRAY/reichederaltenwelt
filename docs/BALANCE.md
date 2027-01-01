# Stand der Völkerbalance

[Zurück zur Balanceprüfung](AUSWERTUNG.md)

Diese Seite hält Vorgaben, Messwerte und offene Punkte fest, damit spätere Änderungen darauf aufbauen. Die geltenden Regeln stehen in [REGELN.md](REGELN.md). Nach einer neuen Messreihe die Tabellen ersetzen, nicht anhängen.

## Vorgaben

- Jedes Volk kann höchstens 6 Ruhm durch Volksbonus und eigene Zauber verdienen, davon früh, in der Mitte und spät je 1 bis 3. Die Verteilung gleicht aus, in welcher Phase ein Volk sonst schwach ist.
- Der Volksruhm soll unterschiedliche Spielweisen fördern. Ein Bonus, den alle ohnehin nebenbei erreichen, lenkt nicht.
- Bei normalem Spiel gibt es zum Start keinen Volksruhm. Wer seine Startdörfer gezielt danach setzt, darf ihn früh bekommen. Bei Elfen kommt das mit Computerspielern in höchstens 0,6 % der Starts vor.
- Die Balance gilt über alle Modi, also 2 bis 6 Spieler und 24, 36 und 48 Ruhm. Ein Volk darf in kurzen Partien stärker und in langen schwächer sein oder umgekehrt, wenn es sich insgesamt ausgleicht. Als Rahmen gilt ein Anteil von 0,85 bis 1,15 im Mittel aller Modi und 0,70 bis 1,30 im Mittel je Ruhmziel und je Spielerzahl. Einzelne Modi dürfen weiter abweichen.
- „Schwer“ bleibt als Zwischenstufe in seinen Entscheidungen unverändert. Verbesserungen kommen in „Sehr schwer“, und Extrem nutzt sie in seiner Vorausschau.
- Maßstab für die Stärke eines Volkes ist Extrem, weil es dessen Möglichkeiten am besten ausschöpft. „Sehr schwer“ eignet sich für schnelle Vorversuche, kann aber abweichen.

## Messwerte

Anteil an den Siegen, 1 ist ausgeglichen. Alle Plätze spielen dieselbe Stufe auf Varianten der Standardkarte, gemessen mit `scripts/levels.js` oder mit denselben Partien. Karten aus der Kartenwerkstatt sind nicht gemessen.

Maßgeblich ist Extrem. Regeln von Version 1.51 über 9 Modi, 450 Partien mit `--quick` ab Karte 0:

| Spieler | Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle | 24 | 0,75 | 0,83 | 1,07 | 1,12 | 1,23 | 0,30 |
| alle | 36 | 0,89 | 0,97 | 1,21 | 0,85 | 1,08 | 0,30 |
| alle | 48 | 1,07 | 1,38 | 0,94 | 0,89 | 0,71 | 0,30 |
| 2 | alle | 0,92 | 1,03 | 0,90 | 1,05 | 1,10 | 0,25 |
| 4 | alle | 0,63 | 1,27 | 1,17 | 0,93 | 1,00 | 0,31 |
| 6 | alle | 1,16 | 0,89 | 1,15 | 0,88 | 0,92 | 0,33 |
| alle | alle | 0,90 | 1,06 | 1,07 | 0,95 | 1,01 | 0,17 |

Zum Vergleich dieselben Modi vor dem neuen Ruhm der Völker, Version 1.48 mit 597 Partien:

| Spieler | Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle | 24 | 1,07 | 1,20 | 1,00 | 0,90 | 0,84 | 0,26 |
| alle | 36 | 1,12 | 1,36 | 0,98 | 0,67 | 0,86 | 0,26 |
| alle | 48 | 1,23 | 1,16 | 1,24 | 0,81 | 0,56 | 0,26 |
| alle | alle | 1,14 | 1,24 | 1,07 | 0,79 | 0,75 | 0,15 |

So viel der 6 Punkte holen die Völker mit Extrem im Schnitt bis zum Partieende:

| Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen |
| --- | --- | --- | --- | --- | --- |
| 24 | 2,8 | 1,4 | 3,1 | 3,3 | 3,6 |
| 36 | 3,8 | 3,1 | 4,5 | 4,3 | 5,0 |
| 48 | 5,2 | 4,5 | 5,5 | 4,9 | 5,7 |

Ohne diesen Ruhm liegen Elfen ab der Mitte vorn, weil sie mit ihrer Bewegung mehr Ruinen II und III besiegen, und Schattenelfen spät zurück.

„Sehr schwer“ weicht stark ab, 600 Partien: Menschen 0,77, Elfen 1,18, Zwerge 1,47, Orks 0,87, Schattenelfen 0,72 (± 0,15).

Ob `--quick` dieselbe Balance zeigt wie die volle Vorausschau, wurde mit Version 1.46 auf 225 gleichen Karten verglichen. Keiner der 80 Werte lag weiter auseinander, als der Zufall erklärt:

| Vorausschau | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- |
| voll | 1,44 | 0,91 | 1,13 | 0,69 | 0,82 | 0,24 |
| `--quick` | 1,33 | 1,02 | 0,96 | 0,93 | 0,76 | 0,24 |

Gegen drei Gegner mit „Sehr schwer“ gewann Extrem in Version 1.40 etwa 63 % der Partien, fair wären 25 %. Mehr Vorausblicke (96 statt 48) oder 4 statt 3 Runden brachten nichts. Seitdem sind beide Stufen stärker geworden.

## Schon ausprobiert

Wenn nicht anders angegeben, liefen die Versuche mit „Sehr schwer“.

- **Elfen.** Der alte Ruhm für Feldarten machte fast ihren ganzen Vorsprung aus. Die zusätzliche Bewegung zählt etwas, das Naturmana kaum.
- **Orks.** +20 statt +10 Kampfkraft oder Bogenschützen statt Miliz bewirkten fast nichts. Beute aus Ruinen half deutlich, 3 statt 2 Waren nicht zusätzlich.
- **Schattenelfen.** Grabzehnt ohne Soldgrenze und mit Vorrang half nicht, auch nicht mit 3 oder 4 Gold Beute. Billigere Turmstufen, +10 Kampfkraft, Ruhm je Siedlung mit Turm und zusätzliches Schattenmana halfen kaum oder gar nicht.
- **Ruhm der Völker, mit Extrem.** Vorstufen von 1.51 mit 92 bis 229 Partien:
  - Königsfrieden ohne Obergrenze (bis 1.46) brachte Menschen zu sechst bis 48 Ruhm das 3,4-Fache ihres Anteils.
  - Orks mit 1 Ruhm je Sieg (höchstens 3) hatten alle Punkte früh und lagen bei 0,53. Siege bei 1, 2 und 4 und die drei Kriegszauber verteilen sie besser. Erst 1 Nahrung in geraden Runden hob sie in den Rahmen, 1 Feuermana half in Vorversuchen weniger.
  - Elfen mit 4, 6 und 8 Feldern, erstem Ruf der Waldläufer und Naturmana in geraden Runden lagen bei 1,3. Das Naturmana zählt mehr, seit Zauber Ruhm bringen.
  - Schattenelfen mit Ruhm für alle fünf Sprüche hatten früh 2,7 Punkte und lagen bei 1,2.
- **Front und Reserve (1.57).** Eine Front mit 10 Plätzen, Konter als Abzug beim Ziel und Zermürben nach Heldenstufe. 480 Partien mit „Sehr schwer“ über 2 bis 4 Spieler und alle Ruhmziele, gerechnet in einem Prototyp auf Basis von 1.52:
  - Dauer 36,1 statt 35,6 Runden, Militärsiege 22 statt 23 %, Ruine IV 0,73 statt 0,62 Mal je Partie besiegt. Die Anteile der Völker lagen alle innerhalb der Schwankung.
  - Halbe Heldenstärke verlängerte die Partien auf 39 Runden. Mit 8 statt 10 Plätzen braucht ein Held der Stufe 1 für den Drachen 15 statt 9 Ritter, mit 15 Plätzen genügen auf Stufe 13 wieder 15 Bogenschützen.
  - „Sehr schwer“ gewann nicht öfter, wenn es Ruinen gezielt zermürbte oder häufiger rekrutierte, je 1.200 Partien mit ± 0,08. Die Prioritäten blieben deshalb gleich.
- **Manaquellen.** Computer mit Schattenelfen bevorzugten sie beim Start zu stark. „Sehr schwer“ und Extrem tun das nicht mehr, „Schwer“ weiterhin.

## Offen

- **Front und Reserve** sind mit Extrem noch nicht gemessen. Die Tabellen oben stammen aus Version 1.51. Nach der Messung unten ersetzen.
- **Menschen** liegen zu viert mit 0,63 knapp unter dem Rahmen und sind bis 24 Ruhm eher schwach, **Elfen** sind bis 48 Ruhm mit 1,38 eher stark. Beides liegt noch nahe an der Schwankung. Mehr Partien auf neuen Karten: `node scripts/levels.js extreme:extreme:75 --players 2,4,6 --target 24,36,48 --quick --from 10 --threads 14`, 17 Minuten.
- Mit „Sehr schwer“ sind Zwerge zu stark, Menschen und Schattenelfen zu schwach.
- Extrem bewertet beim Gründen Wälder und Manaquellen für Elfen noch nicht höher, „Sehr schwer“ schon.
- Mit „Sehr schwer“ enden zu dritt bis 48 Ruhm etwa 80 % der Partien mit einem Militärsieg, zu zweit etwa 70 %.
- Ab 4 Spielern lohnen sich große Heere für die Computer wenig, Militärsiege kommen kaum vor.
