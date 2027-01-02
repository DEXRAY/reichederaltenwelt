# Stand der Völkerbalance

[Zurück zur Balanceprüfung](AUSWERTUNG.md)

Diese Seite hält Vorgaben, Messwerte und offene Punkte fest, damit spätere Änderungen darauf aufbauen. Die geltenden Regeln stehen in [REGELN.md](REGELN.md). Nach einer neuen Messreihe die Tabellen ersetzen, nicht anhängen.

## Vorgaben

- Jedes Volk kann höchstens 6 Ruhm durch Volksbonus und eigene Zauber verdienen, davon früh, in der Mitte und spät je 1 bis 3. Die Verteilung gleicht aus, in welcher Phase ein Volk sonst schwach ist.
- Der Volksruhm soll unterschiedliche Spielweisen fördern. Ein Bonus, den alle ohnehin nebenbei erreichen, lenkt nicht.
- Bei normalem Spiel gibt es zum Start keinen Volksruhm. Wer seine Startdörfer gezielt danach setzt, darf ihn früh bekommen. Bei Elfen kommt das mit Computerspielern in etwa 0,5 % der Starts vor.
- Die Balance gilt über alle Modi, also 2 bis 6 Spieler und 24, 36 und 48 Ruhm. Ein Volk darf in kurzen Partien stärker und in langen schwächer sein oder umgekehrt, wenn es sich insgesamt ausgleicht. Als Rahmen gilt ein Anteil von 0,85 bis 1,15 im Mittel aller Modi und 0,70 bis 1,30 im Mittel je Ruhmziel und je Spielerzahl. Einzelne Modi dürfen weiter abweichen.
- Alle Stufen teilen sich eine Logik. Niedrigere Stufen übersehen nur mehr, siehe [Spielstärken](COMPUTER.md#spielstärken). Verbesserungen gelten deshalb für alle, und Extrem nutzt sie in seiner Vorausschau.
- Maßstab für die Stärke eines Volkes ist Extrem, weil es dessen Möglichkeiten am besten ausschöpft. „Sehr schwer“ eignet sich für schnelle Vorversuche, kann aber abweichen.

## Messwerte

Anteil an den Siegen, 1 ist ausgeglichen. Alle Plätze spielen dieselbe Stufe auf Varianten der Standardkarte, gemessen mit `scripts/levels.js` oder mit denselben Partien. Karten aus der Kartenwerkstatt sind nicht gemessen.

Maßgeblich ist Extrem. Regeln von Version 1.63 über 9 Modi, 900 Partien mit der Vorausschau von `--quick`:

| Spieler | Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen | ± |
| --- | --- | --- | --- | --- | --- | --- | --- |
| alle | 24 | 0,83 | 0,92 | 1,02 | 1,28 | 0,95 | 0,21 |
| alle | 36 | 1,00 | 0,92 | 1,17 | 1,07 | 0,85 | 0,21 |
| alle | 48 | 1,10 | 0,85 | 1,12 | 1,02 | 0,92 | 0,21 |
| 2 | alle | 0,80 | 1,02 | 0,88 | 1,33 | 0,97 | 0,18 |
| 4 | alle | 1,25 | 0,90 | 1,03 | 0,97 | 0,85 | 0,22 |
| 6 | alle | 0,88 | 0,77 | 1,38 | 1,07 | 0,90 | 0,23 |
| alle | alle | 0,98 | 0,89 | 1,10 | 1,12 | 0,91 | 0,12 |

Orks zu zweit und Zwerge zu sechst liegen knapp über dem Rahmen, aber innerhalb der Schwankung. Sie sind die ersten Kandidaten, falls eine weitere Messreihe das bestätigt.

So viel der 6 Punkte holen die Völker mit Extrem im Schnitt bis zum Partieende:

| Ruhm | Menschen | Elfen | Zwerge | Orks | Schattenelfen |
| --- | --- | --- | --- | --- | --- |
| 24 | 1,9 | 1,6 | 3,6 | 3,8 | 3,4 |
| 36 | 3,1 | 3,2 | 4,4 | 4,3 | 4,4 |
| 48 | 4,9 | 5,1 | 5,3 | 5,1 | 5,2 |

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
  - Orks mit 1 Ruhm je Sieg (höchstens 3) hatten alle Punkte früh und lagen bei 0,53. Siege bei 1, 2 und 4 und die drei Kriegszauber verteilen sie besser. 1 Nahrung in geraden Runden hob sie damals in den Rahmen und entfiel mit 1.63 wieder.
  - Elfen mit 4, 6 und 8 Feldern, erstem Ruf der Waldläufer und Naturmana in geraden Runden lagen bei 1,3. Das Naturmana zählt mehr, seit Zauber Ruhm bringen.
  - Schattenelfen mit Ruhm für alle fünf Sprüche hatten früh 2,7 Punkte und lagen bei 1,2.
- **Lohnende Heere (1.63).** Vorher rekrutierten Computer im Schnitt nur 0,1-mal je Partie, weil ein Heer mehr kostete, als es brachte. Seitdem kostet Rekrutieren keinen Aktionspunkt und die ersten 3 Bedarf sind frei von Unterhalt. Mit Extrem, 450 Partien über 9 Modi, ± 0,17:
  - Ohne Ausgleich lagen Orks bei 1,49, Elfen bei 0,72 und Schattenelfen bei 0,79. Die Gratis-Miliz der Orks zählt jetzt viel mehr.
  - Orks verloren deshalb ihre Nahrung in geraden Runden. Elfen erhalten ihren Ruhm bei 3, 5 und 7 statt 5, 7 und 9 Feldern, denn 5 Felder hatten sie bis 24 Ruhm nur in 13 % der Partien. Das brachte alle Völker in den Rahmen.
  - „Sehr schwer“ zeigte mit denselben Regeln Menschen bei 1,32 und Elfen bei 0,81, taugt also nicht als Maßstab.
- **Front und Reserve (1.57).** Eine Front mit 10 Plätzen, Konter als Abzug beim Ziel und Zermürben nach Heldenstufe. 480 Partien mit „Sehr schwer“ über 2 bis 4 Spieler und alle Ruhmziele, gerechnet in einem Prototyp auf Basis von 1.52:
  - Dauer 36,1 statt 35,6 Runden, Militärsiege 22 statt 23 %, Ruine IV 0,73 statt 0,62 Mal je Partie besiegt. Die Anteile der Völker lagen alle innerhalb der Schwankung.
  - Halbe Heldenstärke verlängerte die Partien auf 39 Runden. Mit 8 statt 10 Plätzen braucht ein Held der Stufe 1 für den Drachen 15 statt 9 Ritter, mit 15 Plätzen genügen auf Stufe 13 wieder 15 Bogenschützen.
  - „Sehr schwer“ gewann nicht öfter, wenn es Ruinen gezielt zermürbte oder häufiger rekrutierte, je 1.200 Partien mit ± 0,08. Die Prioritäten blieben deshalb gleich.
- **Manaquellen.** Computer mit Schattenelfen bevorzugten sie beim Start zu stark. Mana spielt beim Start jetzt für alle Computer keine Rolle mehr.

## Offen

- **Orks** sind bis 24 Ruhm (1,28) und zu zweit (1,33) eher stark, **Zwerge** zu sechst (1,38), **Menschen** in kurzen Partien eher schwach (0,83). Mehr Partien auf neuen Karten: `node scripts/levels.js extreme:extreme:50 --players 2,4,6 --target 24,36,48 --quick --from 20 --threads 14`, geschätzt 15 bis 20 Minuten.
- Nach der nächsten Änderung am Kampf zuerst die [Werte der Computer lernen](AUSWERTUNG.md#werte-der-computer-lernen), dann die Völker neu messen.
- Ab 4 Spielern lohnen sich große Heere für die Computer wenig, Militärsiege kommen kaum vor.
