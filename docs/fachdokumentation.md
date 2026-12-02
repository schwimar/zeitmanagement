# Zeitmanagement – Fachdokumentation

Stand 02.12.2026 · Kommentierbare Fassung für Personalabteilung und Betriebsrat: [Claude Doc „Zeitmanagement – Fachdokumentation“](https://claude.ai/artifact/KGf75RRzvx88wdVUNbm33V). Begriffe: [CONTEXT.md](../CONTEXT.md).

## Zweck und Status

Das System erfasst die gesamte Arbeitszeit aller Mitarbeitenden rechtssicher, führt Zeitkonten, Urlaub und Abwesenheiten und gibt Führungskräften Planung, Berichte und Regelverletzungen an die Hand. Der aktuelle Stand ist ein **klickbarer Prototyp** mit Beispieldaten zur Abstimmung mit Personalabteilung und Betriebsrat.

- **Nutzende:** Mitarbeitende, Teamleitung, Bereichsleitung, Geschäftsbereichsleitung, Geschäftsführung, Personalabteilung
- **Mengengerüst:** rund 1.000 Personen an den Standorten Frankfurt am Main (HE), Fellbach (BW), München (BY) und Berlin (BE)
- **Sprache:** Deutsch, Texte übersetzbar angelegt
- **Design:** FI-SP-Designsystem, responsiv, barrierefrei nach WCAG 2.2 AA

## Rechtsgrundlagen

Das System prüft die gesetzlichen Grenzen automatisch, verhindert aber keine Buchung. Die Betriebsvereinbarung kann die Grenzen nur verschärfen.

| Vorschrift | Inhalt | Umsetzung |
| --- | --- | --- |
| ArbSchG §3 i. V. m. BAG 13.09.2022 (1 ABR 22/21), EuGH C-55/18 | Erfassung der gesamten Arbeitszeit | Beginn, Ende und Pausen jedes Arbeitstags |
| ArbZG §3 | max. 8 h/Werktag, bis 10 h bei 8 h im Schnitt von 6 Monaten | Warnung über 10 h, Durchschnitt über 24 Wochen |
| ArbZG §4 | Pause 30 min ab > 6 h, 45 min ab > 9 h, Blöcke ≥ 15 min | Prüfung je Tag, automatischer Abzug (abschaltbar) |
| ArbZG §5 | 11 h Ruhezeit | Prüfung zwischen zwei Arbeitstagen |
| ArbZG §§9–11 | Sonn- und Feiertagsruhe | Warnung, Feiertage je Bundesland |
| ArbZG §16 Abs. 2 | Aufzeichnung, 2 Jahre aufbewahren | Audit-Log, Löschung nach Frist |
| JArbSchG §§8, 11, 13, 14 | unter 18: max. 8 h, Pausen 30/60 min, 12 h Ruhe, Nachtruhe 20–6 Uhr | Regelprofil „Jugendliche“ |
| MuSchG §§4, 5 | max. 8,5 h/Tag, keine Arbeit 20–6 Uhr | Regelprofil „Mutterschutz“ |
| BUrlG §§3, 7, 9 | Mindesturlaub, Übertrag bis 31.03., Krankheit im Urlaub | Anspruch, Verfallhinweis, Gutschrift |
| SGB IX §208 / §167 Abs. 2 | 5 Tage Zusatzurlaub / BEM ab 6 Wochen AU | Merkmal am Vertrag / Hinweis nur für die Personalabteilung |
| EFZG §5 | AU-Nachweis ab dem 4. Kalendertag (eAU) | Krankmeldung ohne Diagnose |
| BetrVG §87 Abs. 1 Nr. 2, 3, 6 | Mitbestimmung | Regeln aus der BV im Admin-Panel |
| DSGVO, §26 BDSG | Zweckbindung, Datenminimierung | Rollenbasierte Sichten |

Vor dem Produktivbetrieb prüft die Rechtsabteilung Fristen und Grenzen erneut.

## Rollen, Hierarchie und Sichtbarkeit

Disziplinarischer Baum aus Organisationseinheiten: Geschäftsführung › Geschäftsbereich › Bereich › Team; die Personalabteilung ist eine Stabsstelle unter der Geschäftsführung. Projektzuordnungen geben keine Genehmigungsrechte.

| Rolle | Sieht | Darf |
| --- | --- | --- |
| Mitarbeitende | eigenes Konto; im Teamkalender nur „abwesend“ | buchen, korrigieren (7 Tage), Anträge stellen, Projektzeiten buchen |
| Teamleitung | Konten, Gründe und Verstöße des Teams | genehmigen, Projekte anlegen, Ressourcen planen, Berichte |
| Bereichs-, Geschäftsbereichsleitung | wie Teamleitung für die Unterstruktur | dto., Eskalationen |
| Geschäftsführung | alle OEs, Krankheit nur als Quote | dto.; eigene Anträge entscheidet die Personalabteilung |
| Personalabteilung | alle Konten, BEM-Hinweise, Audit-Log | Regeln und Stammdaten pflegen, nach Monatsabschluss korrigieren |

**Stellvertretung:** befristet; jede Entscheidung vermerkt „in Vertretung für“.

## Zeiterfassung, Projektzeiten und Korrekturen

- Stempeln (Kommen, Pause, Gehen) oder Nachtragen; jede Buchung hat Beginn und Ende.
- **Projektzeiten** sind freiwillig und nur bei Projektzuordnung möglich; Summe ≤ Arbeitszeit des Tages.
- **Korrekturen:** bis 7 Tage selbst → danach Korrekturantrag an die Führungskraft → nach Monatsabschluss nur die Personalabteilung (Audit-Log). Jede Änderung bleibt als Version mit Begründung erhalten.
- **Monatsabschluss** am 10. des Folgemonats, Erinnerung ab dem 5.

## Gleitzeit, Zeitkonto und Ampeln

| Ampel | Grün | Gelb | Rot |
| --- | --- | --- | --- |
| Zeitkonto | −10 bis +20 h | −20 bis −10 h oder +20 bis +30 h | unter −20 h oder über +30 h |
| Arbeitszeitschutz (letzte 30 Tage) | keine Auffälligkeit | 1–2 Verstöße | ab 3 Verstößen oder 6-Monats-Schnitt über 8 h |
| Urlaub | im Plan | ≥ 50 % offen am 30.09. | ≥ 30 % offen am 30.11. |

Standard: Rahmenzeit 6–20 Uhr ohne Kernzeit, Konto −20 bis +40 h, Kappung über +40 h zum Monatsende (Vorwarnung ab +35 h), höchstens 2 Gleittage pro Monat. Zeiten außerhalb der Rahmenzeit werden gebucht, aber nicht gutgeschrieben.

## Abwesenheiten

| Art | Einheit | Wirkung | Genehmigung |
| --- | --- | --- | --- |
| Urlaub | ganzer oder halber Tag | Soll entfällt | ja |
| Gleittag | ganzer Tag | Zeitkonto sinkt | ja |
| Sonderurlaub | Arten im Admin-Panel | Soll entfällt | ja |
| Krankheit | Tage | Soll entfällt | nur Kenntnisnahme |

Urlaubsanspruch Standard 30 Tage (5-Tage-Woche), anteilig bei Teilzeit und Eintritt im Jahr, +5 Tage bei Schwerbehinderung. Krankheit im genehmigten Urlaub wird gutgeschrieben.

## Genehmigungsworkflows

Antrag → direkte Führungskraft oder Vertretung → optional zweite Stufe (nächsthöhere Ebene, je Antragsart) → genehmigt oder abgelehnt (mit Begründung). Die Genehmigungsansicht zeigt zu jedem Antrag, wie viele Personen im Team im Zeitraum bereits abwesend sind, und den Resturlaub danach.

## Regelverletzungen und Eskalation

Geprüft werden Höchstarbeitszeit, Pausen, Ruhezeit, Sonn- und Feiertagsarbeit, Nachtruhe (Profile), 6-Monats-Durchschnitt, Rahmenzeit, Kontogrenzen und unvollständige Tage. Ein Fall bleibt offen, bis die Führungskraft Stellung nimmt; nach 5 Arbeitstagen ohne Reaktion geht er eine Ebene höher. Wird die Buchung korrigiert, entfällt der offene Fall.

## Kalender und Urlaubs-Heatmap

Persönlicher Kalender (Monatsansicht, freie Tage anklicken → Antrag), Teamkalender (Person × Tag), Heatmap je OE über 26 Wochen mit Abwesenheitsquote in Prozent, Schulferien je Bundesland und Markierung „günstig“ unter 10 %. Feiertage aller vier Bundesländer werden berechnet; Schulferien sind im Prototyp Beispieldaten.

## Ressourcenplanung

Führungskräfte verplanen Personen in Stunden pro Woche. Kapazität = Soll nach Abzug von Urlaub, Krankheit und Feiertagen. Überbuchung wird mit Symbol und Text markiert. Plan gegen Ist aus freiwilligen Projektzeiten. Personen außerhalb der eigenen Unterstruktur werden angefragt und von deren Führungskraft bestätigt.

## Berichte

Zeitkonten und Ampeln · Überstunden-Entwicklung (12 Monate) · Urlaub · Abwesenheitsquote je OE · Regelverletzungen · Projektauslastung. Nur Unterstruktur, Export als CSV und PDF (Drucken). BEM-Hinweise nur für die Personalabteilung.

## Admin-Panel

Arbeitszeitmodelle (Vollzeit, Teilzeit, Ausbildung) mit Versionen ab Stichtag, alle Parameter aus „Gleitzeit“, Ampeln, Korrekturfrist, Abschluss, Eskalation, Pausenabzug und zweite Stufe; Personen-Stammdaten mit Regelprofil; Sonderurlaubsarten; Stellvertretungen; Audit-Log.

## Offene Punkte

- echte Werte aus der Betriebsvereinbarung
- führendes HR-System für die Schnittstelle
- Zustimmung des Betriebsrats nach §87 Abs. 1 Nr. 6 BetrVG
- Löschfrist über 2 Jahre hinaus
- Verbleib von Stunden über der Kappungsgrenze (Verfall oder Langzeitkonto)
- amtliche Schulferien-Daten
