# CONTEXT – Fachbegriffe Zeitmanagement

Gemeinsame Sprache für Fachbereich, Personalabteilung und Entwicklung. Code-Bezeichner sind deutsch und folgen diesen Begriffen.

| Begriff | Bedeutung | Im Code |
|---|---|---|
| **Buchung** | Ein Arbeitstag einer Person mit Kommen, Gehen und Pausen (Uhrzeiten, keine reine Dauer). | `Buchung` |
| **Stempeln** | Live-Erfassung per Knopf: Kommen, Pause beginnen/beenden, Gehen. | `stempeln()` |
| **Nachtrag** | Nachträglich eingetragener Arbeitstag. | `art: 'nachtrag'` |
| **Korrektur** | Änderung einer bestehenden Buchung; jede Fassung bleibt als Version erhalten. | `BuchungsVersion` |
| **Korrekturfrist** | Zeitraum (Standard 7 Tage), in dem Mitarbeitende selbst korrigieren. Danach nur per Korrekturantrag. | `korrekturfristTage` |
| **Monatsabschluss** | Sperre des Vormonats am Abschlusstag (Standard 10.). Danach korrigiert nur die Personalabteilung. | `monatGesperrt()` |
| **Soll** | Vertragliche Arbeitszeit eines Tages: Wochenstunden ÷ Arbeitstage, 0 an Feiertagen und bei Abwesenheit (außer Gleittag). | `tag().soll` |
| **Ist / gutgeschrieben** | Nettoarbeitszeit nach Pausen und automatischem Pausenabzug, ohne Zeiten außerhalb der Rahmenzeit. | `gutgeschrieben` |
| **Zeitkonto / Saldo** | Startsaldo + Σ (Ist − Soll). Monatsweise gekappt. | `konto()` |
| **Kappung** | Stunden über der Obergrenze verfallen zum Monatsende (mit Vorwarnung). | `kappung` |
| **Rahmenzeit** | Zeitfenster, in dem Arbeit gutgeschrieben wird (Standard 6–20 Uhr). | `rahmenBeginn/-Ende` |
| **Kernzeit** | Optionale Pflichtanwesenheit innerhalb der Rahmenzeit (Standard: keine). | `kernzeit` |
| **Gleittag** | Ganzer freier Tag zulasten des Zeitkontos; Soll bleibt bestehen. | `art: 'gleittag'` |
| **Sonderurlaub** | Bezahlte Freistellung aus Anlass (Hochzeit, Umzug …); Arten pflegt die Personalabteilung. | `Sonderurlaubsart` |
| **Krankmeldung** | Zeitraum der Arbeitsunfähigkeit, ohne Diagnose. Wird nicht genehmigt, nur zur Kenntnis genommen. | `Krankmeldung` |
| **Antrag** | Urlaub, Gleittag, Sonderurlaub oder Korrektur mit Genehmigungsworkflow. | `Antrag` |
| **Stufe 2** | Optionale zweite Genehmigung durch die nächsthöhere Ebene, je Antragsart einschaltbar. | `status: 'stufe2'` |
| **Stellvertretung** | Befristete Übertragung des Genehmigungsrechts einer Führungskraft. | `Stellvertretung` |
| **OE** | Organisationseinheit im disziplinarischen Baum: Geschäftsführung › Geschäftsbereich › Bereich › Team; Stabsstellen (Personal) direkt unter der GF. | `OE`, `Ebene` |
| **Führungskraft** | Leitung der eigenen OE; für die Leitung selbst die Leitung der übergeordneten OE. | `fuehrungskraft()` |
| **Unterstruktur** | Alle Personen in den von einer Führungskraft geleiteten OEs und deren Unter-OEs. Grenze der Sichtbarkeit. | `unterstellte()` |
| **Arbeitszeitmodell** | Bündel der BV-Parameter (Rahmenzeit, Grenzen, Ampeln …) mit Versionen und Gültig-ab-Datum. | `Arbeitszeitmodell` |
| **Regelprofil** | Gesetzliche Sonderregeln je Person: Standard (ArbZG), Jugendliche (JArbSchG), Mutterschutz (MuSchG). | `Regelprofil`, `GRENZEN` |
| **Regelverletzung / Verstoß** | Befund der Prüfung gegen Gesetz oder BV; bleibt offen bis zur Stellungnahme. | `Verstoss` |
| **Entfallen** | Ein offener Verstoß, der nach einer Korrektur nicht mehr besteht. | `status: 'entfallen'` |
| **Eskalation** | Ohne Stellungnahme wandert ein Verstoß nach N Arbeitstagen (Standard 5) eine Ebene höher. | `zustaendigkeit()` |
| **Ampel** | Grün „Im Rahmen“, Gelb „Beobachten“, Rot „Handeln“. Drei getrennte Ampeln: Zeitkonto, Arbeitszeitschutz, Urlaub. | `Ampel` |
| **Abwesenheitsquote** | Anteil abwesender Arbeitstage einer OE in einem Zeitraum; nur als Zahl, nie namentlich. | Heatmap, Bericht |
| **Kapazität** | Soll-Stunden einer Person in einer Woche nach Abzug von Abwesenheiten und Feiertagen. | `kapazitaet()` |
| **Planung** | Geplante Stunden einer Person auf einem Projekt je Kalenderwoche; außerhalb der eigenen Unterstruktur zunächst „angefragt“. | `Planung` |
| **Projektzeit** | Freiwillig gebuchte Ist-Stunden auf einem Projekt; Summe ≤ Arbeitszeit des Tages. | `Projektzeit` |
| **BEM-Hinweis** | Hinweis an die Personalabteilung bei mehr als 6 Wochen AU in 12 Monaten (SGB IX §167). | `BemBericht` |
| **Persona** | Beispielperson im Prototyp, über die man eine Rolle einnimmt. | `PERSONAS` |
