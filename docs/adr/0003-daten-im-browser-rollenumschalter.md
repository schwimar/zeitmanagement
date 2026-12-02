# ADR 0003 – Daten im Browser, Rollenumschalter

- Status: angenommen · Datum: 02.12.2026

## Entscheidung
Der Prototyp speichert seinen Zustand im `localStorage` des Browsers. Jede Person, die den Link öffnet, hat ihre eigene Demo. Ein Umschalter im Kopf wechselt zwischen sechs Personas (Mitarbeitende, Teamleitung, Bereichsleitung, Geschäftsbereichsleitung, Geschäftsführung, Personalabteilung). „Zurücksetzen“ erzeugt die Beispieldaten neu. Unveränderte Daten eines Vortags werden automatisch neu erzeugt, damit sie bis heute reichen.

## Folgen
- Workflows lassen sich von beiden Seiten durchspielen (Antrag stellen, Rolle wechseln, genehmigen).
- Testeingaben stören niemanden. Daten sind nicht geteilt und können verloren gehen (privates Fenster).
