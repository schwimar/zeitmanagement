# ADR 0004 – Gesetz fest im Code, Betriebsvereinbarung als versionierte Parameter

- Status: angenommen · Datum: 02.12.2026

## Kontext
Die Personalabteilung soll Regeln der BV selbst pflegen. Ein freier Regel-Editor wäre schwer prüfbar und für den Betriebsrat kaum nachvollziehbar.

## Entscheidung
- Gesetzliche Grenzen (ArbZG, JArbSchG, MuSchG) stehen als `GRENZEN` je Regelprofil fest im Code und sind im Admin-Panel nur lesbar.
- Die BV wird über einen festen, erweiterbaren Parameterkatalog (`ModellParameter`) abgebildet, gebündelt in Arbeitszeitmodellen mit Versionen und Gültig-ab-Datum.
- Neue Regeln kommen als neues Feld mit Standardwert in den Katalog; bestehende Versionen bleiben gültig.

## Folgen
Ein neuer BV-Stand wird zum Stichtag eingeführt; vergangene Zeiträume rechnen weiter mit der alten Fassung.
