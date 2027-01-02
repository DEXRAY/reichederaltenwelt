// In-game reference and victory conditions.
'use strict';

function createHelp(view, ui) {
  const { bonusInfo, W, modal, item, row, raceInfo, resourceName, btn } = ui;

  function victoryRule() {
    const goal = view.game?.target ?? Number(view.targetInput);
    if (!Number.isSafeInteger(goal) || goal < 1)
      return 'Wähle vor dem Start ein positives, ganzzahliges Ruhmziel.';
    const seats = view.game?.players.length ?? (view.onlineMenu ? 2 : view.count);
    if (seats === 1) {
      const bonuses =
        (view.game?.soloBonuses ?? view.soloBonuses)
          ? 'Rangboni aktiv. ' + bonusInfo
          : 'Rangboni sind ausgeschaltet.';
      return `Du gewinnst, wenn du am Rundenende mindestens ${goal} Ruhm hast. Solo gibt es keinen Militärsieg. ${bonuses}`;
    }
    const gain = W.dominionGain(seats);
    const dominion = gain + (gain === 1 ? ' Herrschaftspunkt' : ' Herrschaftspunkte');
    return `Wer am Rundenende mit mindestens ${goal} Ruhm allein führt, gewinnt. Wer am Rundenende mehr als die Hälfte aller Hauptstädte kontrolliert, erhält ${dominion}. Erreichen Ruhm und Herrschaftspunkte zusammen ${goal}, hat dieser Militärsieg Vorrang. Bei Verlust der Mehrheit verfallen alle Herrschaftspunkte sofort.`;
  }
  function rules() {
    const chapter = (title, body) => `<details><summary>${title}</summary>${body}</details>`;
    modal(
      'Spielregeln',
      `
      <p>${victoryRule()}</p>
      <h3>Die Gründung</h3>
      <p>Das Los bestimmt, wer beginnt. Setzt reihum ein Dorf mit einer angrenzenden Straße. Der letzte Spieler setzt sofort noch einmal, danach geht es rückwärts. Dein erstes Dorf ist deine Hauptstadt. Nur Hauptstädte tragen ein Fähnchen. Haus und Zahl 1 stehen für ein Dorf, das Stadttor mit 2 für eine Stadt und die Burg mit 3 für eine Metropole. Das zweite braucht keinen Anschluss. Beide Gründungen sind kostenlos und bringen keinen Pionierbonus. Erst danach beginnt Runde 1, online mit gleichzeitigen Zügen.</p>
      <p>Vor dem Start könnt ihr die Karte mischen oder mit „Karte ändern“ Größe, Form, Durchgänge, bewachte Minen und Landschaften einstellen. Jede Karte hat einen Code, mit dem ihr sie erneut spielen könnt. Die Standardkarte hat immer gleich viele Felder jeder Art. 2 und 12 kommen selten vor. 6 und 8 werden besonders häufig gewürfelt.</p>
      ${chapter(
        'Runden und Hotseat',
        `
        <p>Normalerweise hast du 2 Aktionspunkte (AP) für zwei verschiedene Aktionen. Zeitfalte gibt dir zeitweise 3 AP. Doppelrune erlaubt eine Wiederholung. Im Hotseat wechselt der Zug dann zum nächsten Spieler. Pro Runde hast du eine Heldenaktion und eine Bauaktion. Du kannst entweder ziehen oder angreifen, auch bei einer Belagerung. Für die Bauaktion wählst du zwischen Dorfgründung, Siedlungsausbau, Gebäudebau und Magierturmausbau. Straßenbau ist eine eigene Aktion. Im Solomodus beginnst du nach der Rundenübersicht direkt deinen nächsten Zug. Passen beendet alle eigenen Aktionen dieser Runde.</p>
        <p>Haben alle gepasst oder keine AP mehr, folgen Unterhalt und Siegprüfung. Die Reihenfolge bleibt gleich. Die neue Runde beginnt mit der Produktion. Der Spielstand wird nach jeder Aktion lokal gespeichert, sofern der Browser es erlaubt.</p>`,
      )}
      ${chapter(
        'Karte und Gegner lesen',
        `<p>Mausrad oder zwei Finger vergrößern die Karte, Ziehen verschiebt sie. Tasten · + und − für die Größe, 0 für die ganze Karte, Pfeile zum Verschieben.</p>
         <p>Das Zeichen an einem gegnerischen Helden vergleicht ihn mit deinem. Grüner Kreis · du bist überlegen. Gelbes Quadrat · ausgeglichen. Rote Raute · gefährlich. Unter „Duell“ steht zuerst deine Siegchance als Angreifer, dann die des Gegners. Ein Klick auf den Helden zeigt auf Wunsch seine Reichweite.</p>
         <p>Ein gestrichelter Aktionsknopf nennt, was für die günstigste Möglichkeit noch fehlt.</p>`,
      )}
      ${chapter(
        'Computerspieler',
        `<p>Im Hotseat wählst du ab dem zweiten Platz unter dem Namen zwischen Mensch und Computer. Online fügt der Host Computer im Raum hinzu. Volk und Spielstärke können vor dem Start für jeden Computer einzeln festgelegt werden.</p>
         <p>Alle Spielstärken können mehrere Truppen unterschiedlicher Art auf einmal anwerben. Für sie gelten dieselben Kosten, Aktionspunkte und Würfelchancen wie für dich.</p>
         <p>Alle Stufen spielen nach denselben Überlegungen, auf jeder Karte. Leicht übersieht dabei die meisten Möglichkeiten, Mittel und Schwer immer weniger, Sehr schwer keine. Extrem spielt seine Züge vorher in Gedanken durch.</p>
         <p>Computer bauen zuerst Dörfer, Forschung, Taverne und Städte aus, erobern Ruinen und rüsten erst später auf. Extrem spielt jede wichtige Aktion mehrfach voraus. Es würfelt dabei selbst und kennt deine künftigen Würfe nicht. Je nach Gerät überlegt es einige Sekunden pro Runde.</p>
         <p>Computer eröffnen keine Handelsgespräche. Sie tauschen nur Überschüsse gegen knappe Waren, verlangen einen Mengenvorteil und schützen die Versorgung ihrer Armee. Bedrohst du sie unmittelbar, verweigern sie den Handel.</p>
         <p>Im Hotseat ziehen Computer automatisch vor der nächsten Übergabe. Online führt der Host die Computerzüge aus. Ihre Aktionen stehen in der Chronik.</p>`,
      )}
      ${chapter(
        'Online spielen',
        `<p>Der Host eröffnet einen Raum und teilt den vierstelligen Code. Jeder wählt sein Volk und klickt auf „Bereit“. Der Host startet, sobald alle bereit und verbunden sind. Es spielen 2 bis 6 Personen.</p>
         <p>Alle ziehen gleichzeitig. Der Host würfelt und prüft Aktionen in der Reihenfolge ihres Eintreffens. Ist beispielsweise eine Straße schon belegt, behältst du Holz, Stein und Aktionspunkt. Handelsangebote kannst du in der Leiste oben annehmen oder ablehnen.</p>
         <p>Mit dem letzten AP oder beim Passen endet dein Zug sofort. Sobald alle fertig sind, beginnt die nächste Runde. Über den Raumcode siehst du, wer noch zieht. Auch während du wartest, bleiben Karte und Chronik zugänglich.</p>
         <p>Der Host speichert den Stand und muss zum Spielen verbunden bleiben. Bei Verbindungsverlust versucht das Spiel, euch wieder zu verbinden. Nach dem Schließen nutzt jeder im selben Browser „Wieder einsteigen“. Alle müssen dieselbe Spielversion verwenden. Ältere Spielstände lassen sich auch lokal nicht fortsetzen.</p>`,
      )}
      ${chapter(
        'Rohstoffe und Handel',
        `
        <p>Dein Held startet mit zwei Milizen. Du erhältst je 1 Holz, Stein, Nahrung, Erz und Gold sowie 2 Volksmana und je 1 Mana der beiden Nachbarfarben. Das zweite Dorf liefert einmalig je 1 Einheit pro angrenzendem Produktionsfeld. Zwei Wälder liefern dabei zusammen 2 Holz. Manaquellen liefern 1 zufälliges Mana. Mindestens eines deiner beiden Dörfer muss an ein Produktionsfeld grenzen. Ab Runde 2 fallen zu Rundenbeginn dreimal zwei Würfel. Bei jedem Treffer erhält jedes angrenzende Dorf 1 Einheit, jede Stadt und jede Metropole 2 Einheiten. Ein Dorf und eine Stadt am selben Wald bringen also zusammen 3 Holz pro Treffer. Das gilt auch bei wiederholten Würfen und für Manaquellen. Eine 7 löst ein Ereignis aus. Würfe und Ereignisse stehen in der Chronik.</p>
        <p>Steht beim Würfeln ein fremder Held auf einem Feld, erhältst du dort keine Erträge aus Treffern. Das gilt auch für Manaquellen. Ein roter Ring mit Sperrzeichen an der Zahl markiert blockierte Felder deiner Siedlungen. Gebäude wie der Bauernhof produzieren weiter. Dein Held blockiert nur andere Reiche.</p>
        <p>Du kannst einmal je Zug kostenlos handeln. Ohne Marktplatz gibst du 4 gleiche Waren für 1 andere. Mit einem Marktplatz tauschst du bis zu zweimal je 3 gegen 1. Mit zwei Marktplätzen sind drei Tauschpaare möglich. Mit drei Marktplätzen gibst du pro Paar zwei frei kombinierbare Waren für eine andere ab, insgesamt bis zu sechs gegen drei. Wähle den Umfang und bestätige den gesamten Tausch.</p>
        <p>Mit Mitspielern vereinbart ihr eigene Mengen. Der Handelspartner muss zustimmen.</p>
        <p>Nach der Versorgung verfällt alles über dem Lagerlimit. Je Rohstoff passen 7 plus die Anzahl deiner Siedlungen ins Lager (maximal 16), je Manafarbe 5 plus 2 pro Stufe deines höchsten Magierturms. Bis zum Rundenende kannst du Überschüsse noch nutzen.</p>
        <div class="legend">${Object.entries({ ...W.goods, mana: 'Mana' })
          .map(([k, n]) => `<span>${item(k)} ${W.terrain[k]} · ${n}</span>`)
          .join('')}</div>`,
      )}
      ${chapter(
        'Bauen und Forschen',
        `
        <p>Eine Straße kostet 1 Holz, 1 Stein und eine Aktion. Ohne Doppelrune kannst du eine Straße pro Zug bauen. An keinem der beiden Eckpunkte darf eine fremde Straße oder Siedlung liegen. Das gilt auch bei der Gründung. Ein neues Dorf muss an dein Straßennetz angeschlossen sein. Ab der vierten Siedlung kostet die Gründung 1 Gold extra, ab der siebten kommt 1 Erz hinzu.</p>
        <p>Zwischen zwei Siedlungen muss mindestens ein Eckpunkt frei bleiben. Das sind zwei Straßenlängen, auch wenn dort noch keine Straße gebaut wurde. Das gilt für Dörfer, Städte, Metropolen und Hauptstädte aller Reiche. An einer Y-Kreuzung dürfen nur zwei der drei benachbarten Eckpunkte besiedelt sein.</p>
        <p>Der Ausbau richtet sich nach der Zahl deiner eigenen Siedlungen. Von jeder kleineren Stufe brauchst du danach noch mindestens genauso viele. Für die erste Stadt brauchst du also ein weiteres Dorf, für die zweite Stadt zwei weitere. Für die erste Metropole müssen eine weitere Stadt und ein Dorf vorhanden sein, für die zweite zwei weitere Städte und zwei Dörfer. Der Abstand zu anderen Städten spielt dabei keine Rolle.</p>
        <p>Ein neues Dorf an zwei bisher unerschlossenen Produktionsfeldern erhält nach der Bezahlung 1 Holz. Bei drei neuen Feldern kommt 1 Ertrag eines zufällig gewählten neuen Feldes hinzu.</p>
        <p>Ein Dorf hat 1 Bauplatz, eine Stadt 2 und eine Metropole 4. Jede Siedlung kann je ein Produktionsgebäude pro Rohstoff bauen. Rohstoffgebäude brauchen ein passendes Nachbarfeld und liefern in geraden Runden je 1 Einheit. Sägewerk, Steinbruch und Münzprägerei arbeiten in Städten und Metropolen jede Runde. Die Schmiede braucht ein Gebirge. Für den Schießplatz brauchst du eine Kaserne im Reich, für den Stall zusätzlich eine Schmiede. Tippe auf die Siedlung, um sie auszubauen. Erforsche drei Stufen je Zweig für dauerhafte Vorteile.</p>
        <p>Rote Zahlen bei Kosten zeigen fehlende Vorräte. Bei Engpässen kannst du einmal pro Zug kostenlos handeln. Klicke oben auf die Vorräte, um deine Erträge zu sehen.</p>`,
      )}
      ${chapter(
        'Völker, Helden und Magie',
        `
        ${W.races.map((r) => row(r.name + ' · ' + r.hero + ' (' + r.role + ')', raceInfo(r) + '<br>Kampfmagier · ' + r.mage + ' · 2 Gold und 1 ' + resourceName(r.mana))).join('')}
        <p>Dein Held erhält nur das Startmana. Ein Magierturm liefert 1 Volksmana beim Bau und danach in geraden Runden, ab Stufe II in jeder Runde. Jede Schule hat einen Grundzauber. Für alle weiteren Zauber brauchst du die angegebene Turmstufe. Baue einen Turm pro Siedlung und verbessere ihn ohne weiteren Bauplatz. Stufe II braucht eine Stadt und insgesamt 2 eigene Siedlungen, III eine Metropole und 3 Siedlungen. Schattenelfen brauchen nur ein Dorf für II und eine Stadt für III. Der Turm schaltet neue Sprüche frei. Die Stärke gelernter Sprüche bleibt gleich.</p>
        <p>Der Manakreis verbindet Licht, Arkan, Schatten, Feuer und Natur wieder mit Licht. Deine Schule erlaubt alle Stufen. Die beiden Nachbarschulen brauchen für den Grundzauber Turm I, für Stufe I Turm II und für Stufe II Turm III. Ihre Meisterzauber bleiben gesperrt. Manaquellen liefern pro Einheit zufällig zu 50 % Volksmana und zu je 25 % eine der Nachbarfarben. Das gilt auch bei Bewegung.</p>
        <p>Ein Zauber pro Zug kostet 1 AP und Mana seiner Farbe. Magieforschung III spart 1 Mana, Schattenelfen sparen bei Schattenzaubern zusätzlich 1. Der Mindestpreis ist 1. Ein Klick wirkt die gewählte Variante. Nur Gestrüpp und Goldraub können eine Zielwahl erfordern.</p>
        <p>Doppelrune kostet 0 AP und erlaubt einmal eine schon genutzte Aktion aus Bauen, Straßenbau, Forschung oder Rekrutierung. Die Wiederholung kostet immer 1 AP und die Rohstoffe. Zeitfalte gibt dir in deinen nächsten drei Zügen je 1 AP mehr.</p>
        <p>Eine Kampfvorbereitung wartet bis zum passenden Einsatz. Du kannst sie im Heldenprofil kostenlos ablegen. Ein Marschbonus gilt für die nächste Bewegung, auch bei einer Niederlage. Eine Belagerung verbraucht ihn nicht. Gestrüpp begrenzt die Bewegung auf 1, online ab der nächsten Runde. Danach bist du einen Zug immun.</p>
        <p>Gnadenlicht schützt unabhängig von der Vorbereitung. Schutz greift bei den schwächsten Verlusten zuerst, Heilung bei den stärksten. Heilung, Knochenruf und Grabzehnt teilen sich die Verluste des letzten Kampfes bis zum Ende deines nächsten Zugs. Jede gefallene Einheit zählt pro Reich nur einmal.</p>
        <p>Beschworene Truppen bleiben und brauchen Unterhalt. Nachschub folgt nach der regulären Produktion. Der Botenbericht zeigt Lieferungen, Fristen und verbleibende Schutzpunkte.</p>
        <details><summary>Alle 25 Zauber und ihre Grundpreise</summary>
          ${W.manaCircle.map((key) => '<h3>' + W.schools[key] + '</h3>' +
            W.spells[key].map(([title, mana, effect]) => row(title + ' · ' + mana + ' Mana', effect)).join('')).join('')}
        </details>
        <p>Der Wappenschild vor gekreuzten Schwertern markiert den Helden samt Armee, ein leuchtend gelber Rand den Helden am Zug. „Held ziehen“ zeigt die Reichweite und listet die Angriffsziele nach absteigender Siegchance auf. Fahre mit der Maus über ein Ziel, um es auf der Karte zu finden. Ziehe bis zu 2 Felder pro Aktion, Gebirge kosten 2 Schritte. Auf einem freien Ressourcenfeld erhältst du ${W.moveYield} Einheiten des dortigen Rohstoffs oder Manas. Jede Ruine und der Drache können nur einmal besiegt werden. Mit Erfahrungspunkten (EP) steigt der Held bis Stufe ${W.levelXp.length} auf. Stufe 2 braucht ${W.levelXp[1]} EP, Stufe 10 insgesamt ${W.levelXp[9]} und Stufe 20 insgesamt ${W.levelXp[19]}. Jede Stufe gibt +10 Stärke. Ein Sieg über ein Reich bringt ${W.battleXp.attack} EP, eine erfolgreiche Verteidigung ${W.battleXp.defense}. Nach einer Niederlage erhält der Held ${W.battleXp.defeat} EP, wenn er dabei Truppen verloren oder um die eigene Hauptstadt gekämpft hat. Jede Taverne gibt +1 EP je Runde und je gewonnenem Kampf, höchstens ${W.tavernLimit} zählen. Auch ein erfolgloser Angriff verbraucht die Heldenaktion. Nach einer Niederlage bleiben die überlebenden Wächter zurück, dein Held bleibt am Ausgangsort. Nach jeder Runde ohne Angriff kehrt 1 gefallener Wächter zurück. Bei einem Sieg betritt er das Feld. Erst nächste Runde kannst du wieder ziehen oder angreifen.</p>
        <p>Jede Ruine trägt das Zeichen ihrer Bewohner. Benachbarte Ruinen gehören häufig derselben Fraktion an. Untote, Goblins und Räuber bewachen jeweils etwa ein Drittel der Ruinen. Sie zählen als Monster und kämpfen wie die Truppentypen in Klammern. Gegen Monster erhält dein Held +${W.monsterBonus.hero} Stärke und jeder Kampfmagier zusätzlich +${W.monsterBonus.mage}. Diese Boni gelten in allen Ruinen. Nach einem Sieg entsteht dort ein zufälliges Rohstofffeld. Solange dein Held dort steht, profitieren nur deine angrenzenden Siedlungen von Treffern. Der Drachenhort bleibt nach dem Sieg leer.</p>
        ${Object.entries(W.monsterThemes)
          .map(([id, t]) =>
            row(
              Art.monster(id) + t.name,
              t.units.map((name, i) => name + ' (' + W.units[i].name + ')').join(' · '),
            ),
          )
          .join('')}
        <p>Dein Held kann jedes erreichbare Ziel auch allein angreifen. Die Besatzungen nutzen dieselben Boni wie deine Truppen.</p>
        ${Object.values(W.expeditions)
          .map((site) =>
            row(
              site.count + ' × ' + site.name,
              W.armyText(site.army) +
                ' · ' +
                site.fame +
                ' Ruhm' +
                (site.rolls ? ' · Trefferzahl ' + site.rolls.join(' oder ') : ''),
            ),
          )
          .join('')}`,
      )}
      ${chapter(
        'Kämpfe und Versorgung',
        `
        <p>Einmal pro Zug kannst du mehrere Truppenarten gleichzeitig anwerben, ohne einen AP auszugeben. Tu das vor deiner letzten Aktion, denn mit ihr endet dein Zug. Die Höchstmengen gelten je Truppenart. Alle eigenen Siedlungen zählen zusammen. Du kannst immer 1 Miliz anwerben. Jede Kaserne erhöht das Limit für Milizen um 1. In geraden Runden stellt sie 1 Miliz, solange dein Heer weniger als 5 Einheiten hat.</p>
        <p>Mit einer Kaserne kannst du pro Schießplatz 1 Bogenschützen anwerben. Ab zwei Siedlungen, darunter eine Stadt oder Metropole, kommen mit Kaserne pro Magierturm ab Stufe II ${W.units[3].batch} Kampfmagier und mit zusätzlicher Schmiede pro Stall ${W.units[2].batch} Ritter hinzu. Die Kosten fallen pro Einheit an.</p>
        <p>Einheiten erhalten Stärke nach den eingesetzten Rohstoffen. Holz zählt 10, Erz 16, Gold und Mana 14 je Stück. Ein Bogenschütze erhält bei jeder Verteidigung zusätzlich +${W.archerDefense}.</p>
        <p>An der Front eines Heeres ist Platz für ${W.frontSize} Einheiten. Die stärksten stehen automatisch dort und zählen voll. Jede weitere Einheit in der Reserve bringt +${W.reservePower}. Wächter in Ruinen kämpfen immer alle mit voller Kraft.</p>
        <p>Ein Konter schwächt das Ziel. Jeder Ritter an der Front nimmt einem gegnerischen Bogenschützen ${W.units[1].weakness} Kampfkraft oder einer Miliz ${W.units[0].weakness}, jeder Bogenschütze einer Miliz ${W.units[0].weakness}. Jede Einheit kontert höchstens einmal und wird höchstens einmal gekontert. Eine Einheit mehr macht dein Heer deshalb immer stärker.</p>
        <p>Der Held erhält +10 je Stufe und seinen Volksbonus. Seelenraub verstärkt ihn beim nächsten Angriff. Berufssoldaten bringen +${W.trainingBonus} Kampfkraft je Einheit an der Front. Die Kampfansicht zeigt sie golden hervorgehoben und getrennt von den Truppen.</p>
        <p>Kampfmagier erhalten je +${W.monsterBonus.mage} Stärke gegen Monster und +${W.mageSiege} bei Belagerungen, im Angriff wie in der Verteidigung. Die Vorschau enthält alle Boni, auch +20 für die Verteidigung im Gebirge. Beide Seiten addieren je einen W6 × 10. In großen Schlachten zählt jedes Auge 6 % der mittleren Kampfkraft. Die Verteidigung gewinnt Gleichstände. Bei extremem Kräfteverhältnis kann eine Schicksalswende das Ergebnis drehen. Für beide Seiten liegt die Siegchance immer zwischen 5 und 95 %.</p>
        <p>Die Vorschau wertet alle 36 Würfelpaare samt möglicher Schicksalswende aus. Die Ø-Verluste zeigen, wie viele Einheiten im Schnitt bei einem Sieg oder einer Niederlage fallen. Vorschau und Ergebnis runden Verluste kaufmännisch auf ganze Einheiten.</p>
        <p>Bei gleicher Kampfkraft verlieren beide Seiten etwa 40 % ihrer Truppen. Die Verteidigung verliert bei jedem Angriff mindestens eine Einheit, mehrere Angriffe zermürben also auch ein stärkeres Heer. Überlegenheit reduziert den Anteil. In Ruinen zermürbt dein Held Wächter für mindestens 1 Punkt je Angriff und 1 weiteren je 4 Stufen. Ritter und Kampfmagier zählen dabei 2 Punkte, andere 1. Auf beiden Seiten fallen zuerst Milizen, dann Bogenschützen, Kampfmagier und zuletzt Ritter. Nach einem gescheiterten Angriff auf eine Ruine bleibt mindestens ein Verteidiger zurück. Bei einem Sieg fällt die gesamte Besatzung. Der Drache kämpft allein und fällt nur bei einem Sieg des Angreifers. Der Verlierer eines Feldkampfs zieht sich zur eigenen Hauptstadt zurück.</p>
        <p>Für eine Belagerung stehe auf einem der drei Felder einer fremd kontrollierten Hauptstadt. Die verteidigende Armee hilft von überall, mit +40 je Siedlungsstufe und +40 je eigener Stadtmauer. Diese Boni gelten nur für die Verteidigung der eigenen Hauptstadt. Bei ihrer Rückeroberung bekommst du +20 Angriff. Bei Sieg wechselt die Kontrolle. Besitzer behalten Produktion und Bauplätze und können die Hauptstadt zurückerobern.</p>
        <p>${W.freeSupply} Einheiten versorgt dein Reich umsonst. Jede weitere angefangene Dreiergruppe kostet am Rundenende einen Rohstoff. Ritter und Kampfmagier zählen doppelt. Logistik senkt den verbleibenden Gesamtbedarf auf zwei Drittel, aufgerundet. Du zahlst je zur Hälfte Gold und Nahrung, bei ungeradem Bedarf ein Gold mehr.</p>
        <p>Pro fehlender Nahrung verlierst du eine Einheit, die schwächsten zuerst. Fehlender Sold senkt in der nächsten Runde die Kampfkraft aller Truppen um bis zu 50 %. Fehlt die Hälfte des Goldes, verlieren sie 25 %. Held und Befestigungen bleiben unverändert.</p>`,
      )}
      ${chapter(
        'Ruhmespunkte',
        `
        <p>${W.tier.slice(1).map((name) => name + ' ' + W.worth(name)).join(', ')} (Werte ersetzen sich). ${Object.values(W.expeditions).map((site) => site.name + ' ' + site.fame).join(', ')}, abgeschlossener Forschungszweig ${W.worth('Forschung')}. Der erste Magierturm der Stufe III bringt ${W.worth('Magierturm III')} Ruhm. Jedes Volk verdient bis zu 6 weitere Punkte durch seine Spielweise und Zauber seiner Schule. Die Ziele stehen bei den Völkern.</p>
        <p>Im Mehrspielermodus gibt es je 2 zusätzliche Punkte für die alleinige Führung in jeder Kategorie. Die Schwellen liegen bei ${W.rankMinimum.roads} zusammenhängenden Straßen, ${W.rankMinimum.power} Truppenstärke ohne Boni und ${W.rankMinimum.xp} Helden-EP. Für die längste Straße zählt ein durchgehender Weg. Jede Kante zählt nur einmal, an Abzweigungen wählst du den längsten Weg. Fremde Straßen dürfen keine gemeinsamen Eckpunkte haben. Bei Gleichstand entfällt der jeweilige Bonus. Die Krone zeigt die Wertung. Unten kannst du die Spielerübersicht einklappen. Deine Spaltenauswahl gilt für deinen Platz. Der Botenbericht zeigt alle Zugänge der Runde vor Ausgaben, die aktuelle Lage deines Reichs sowie Kämpfe, Zauber und eroberte Hauptstädte dieser und der letzten Runde. „Neu“ markiert, was seit dem Ende deines letzten Zuges geschah. Das Dringendste steht schon neben der Karte unter deinem Helden. Über das Gruppensymbol öffnest du die Spielerübersicht mit den Vorräten, der Armeestärke und den aktiven Effekten aller Reiche.</p>`,
      )}
      ${btn('close', 'Verstanden', '', 'primary')}`,
      true,
    );
  }

  return { rules, victoryRule };
}
