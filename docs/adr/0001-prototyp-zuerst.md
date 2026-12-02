# ADR 0001 – Zuerst ein klickbarer Prototyp

- Status: angenommen · Datum: 02.12.2026

## Kontext
Die Regeln der Betriebsvereinbarung sind noch nicht final, und der Betriebsrat muss der technischen Einrichtung nach §87 Abs. 1 Nr. 6 BetrVG zustimmen. Abläufe und Sichtbarkeiten lassen sich an etwas Sichtbarem besser verhandeln als an Text.

## Entscheidung
Wir bauen zuerst einen klickbaren Prototyp mit Beispieldaten, ohne Server, Datenbank und Anmeldung. Der Code ist so geschnitten, dass die Domänenlogik (`src/domain`) später unverändert in ein Produktivsystem übernommen werden kann.

## Folgen
- Abstimmung mit Personalabteilung und Betriebsrat ohne Installation (Link auf ein Artifact).
- Keine echten Personendaten im Prototyp; alle Namen sind erfunden.
- Für den Produktivbetrieb folgen Persistenz, SSO, Schnittstellen und Betrieb (siehe IT-Dokumentation, Zielarchitektur).
