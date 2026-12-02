# ADR 0005 – Verstöße werden erfasst, nicht verhindert

- Status: angenommen · Datum: 02.12.2026

## Kontext
Nach BAG 13.09.2022 (1 ABR 22/21) muss die tatsächliche Arbeitszeit erfasst werden. Eine Sperre bei Verstößen würde zu geschönten Daten führen.

## Entscheidung
- Buchungen sind immer möglich; das System warnt.
- Fehlende gesetzliche Pausen zieht es automatisch ab (im Admin-Panel abschaltbar), gekappt bis zur Schwelle, ab der die Pause nötig wird.
- Jeder Befund wird ein Fall (`Verstoss`) bei Person, Führungskraft und Personalabteilung. Die Führungskraft schließt ihn mit Stellungnahme; ohne Reaktion eskaliert er nach 5 Arbeitstagen je Ebene.
- Fälle werden bei jeder Änderung neu abgeglichen: behobene offene Fälle „entfallen“, abgeschlossene bleiben.

## Folgen
Die Ampel „Arbeitszeitschutz“ zählt Verstöße der letzten 30 Tage (rollierend statt Kalendermonat, damit sie am Monatsanfang aussagekräftig bleibt).
