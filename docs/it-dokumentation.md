# Zeitmanagement – IT-Dokumentation

Stand 02.12.2026. Teil A beschreibt den Prototyp, wie er gebaut ist. Teil B ist ein **Vorschlag** für das Produktivsystem. Entscheidungen: [docs/adr](adr/). Begriffe: [CONTEXT.md](../CONTEXT.md).

---

## Teil A – Prototyp

### Überblick

| Thema | Umsetzung |
|---|---|
| Laufzeit | Nur Browser, keine Server-Komponente |
| Sprache | TypeScript 5.6 (strict) |
| UI | React 18.3, eigene Komponenten auf Basis des FI-SP-Bundles |
| Build | Vite 5.4 + `vite-plugin-singlefile` → `dist/index.html` (≈ 370 kB, 110 kB gzip) |
| Tests | Vitest 2.1 (Domänenlogik) |
| Barrierefreiheit | axe-core 4.10 (WCAG 2.0/2.1/2.2 A + AA), Playwright |
| Persistenz | `localStorage`, Schlüssel `zeitmanagement-prototyp-v1` |
| Routing | Hash (`#/zeiterfassung`) |

### Befehle

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

`npm run build` prüft die Typen und erzeugt `dist/index.html`, die ohne Server im Browser läuft.

### Struktur

```
src/
  domain/            reine Fachlogik, ohne React – Kandidat für das Backend
    types.ts         Datenmodell
    zeit.ts          Datumsrechnung (UTC, ISO-Strings)
    feiertage.ts     Feiertage je Bundesland (Osterformel), Schulferien (Beispieldaten)
    regeln.ts        gesetzliche Grenzen je Regelprofil, BV-Standardparameter, Tagesprüfung
    konto.ts         Soll/Ist, Zeitkonto mit Kappung, Urlaubskonto, Ampeln
    verstoesse.ts    Abgleich der Verstöße, Eskalation
    workflow.ts      Antragsprüfung, Zuständigkeit, Vertretung, Korrekturrechte, Monatsabschluss
    organisation.ts  Hierarchie, Unterstruktur, Sichtbarkeit
    beispieldaten.ts deterministische Beispielorganisation (36 Personen, 12 Monate)
    domain.test.ts   Tests
  state/store.tsx    Zustand, Aktionen, Audit-Log, abgeleitete Benachrichtigungen
  ui/                Bausteine (Ampel, Dialog, Feld, Tabelle, Icons), Dialoge
  pages/             9 Seiten
  styles/            tokens.css (aus FI-SP tokens.json), fisp-bundle.css (unverändert), app.css
```

### Datenfluss

1. `StoreProvider` lädt den Zustand aus `localStorage` oder erzeugt Beispieldaten für das heutige Datum.
2. Jede Aktion läuft über `aendere()`: Kopie des Zustands (`structuredClone`) → Änderung → optional Audit-Eintrag → optional Neuabgleich der Verstöße (nur betroffene Person; bei Regeländerung alle) → Speichern nach 300 ms.
3. Abgeleitete Werte (Konto, Ampeln, Urlaub) werden nicht gespeichert, sondern berechnet und je Datenstand über `WeakMap` zwischengespeichert.

### Rechenregeln

- **Tagesauswertung** (`werteTagAus`): Brutto = Gehen − Kommen; anrechenbare Pausen nur Blöcke ≥ 15 min; Pflichtpause aus der Arbeitszeit ohne Pausen; automatischer Abzug gekappt auf die Schwelle (z. B. 6:30 h ohne Pause → 6:00 h); Zeiten außerhalb der Rahmenzeit werden nicht gutgeschrieben.
- **Soll**: Wochenstunden ÷ Anzahl Arbeitstage; 0 an Feiertagen des Standort-Bundeslands und bei Urlaub, Sonderurlaub oder Krankheit; halbiert bei halbem Urlaubstag; unverändert beim Gleittag.
- **Zeitkonto**: Startsaldo + Σ (Ist − Soll) ab Beginn der Aufzeichnung; Kappung am Monatsende; der laufende Tag zählt erst nach „Gehen“.
- **6-Monats-Durchschnitt**: Nettozeit der letzten 168 Tage ÷ Werktage (Mo–Sa) ohne Feiertage und Abwesenheiten.
- **Eskalation**: Stufe = ⌊Arbeitstage seit Erkennung ÷ N⌋, begrenzt auf die Länge der Vorgesetztenkette.
- **Urlaubsanspruch**: Tage × (Arbeitstage ÷ 5), +5 × (Arbeitstage ÷ 5) bei Schwerbehinderung, im Eintrittsjahr zeitanteilig, auf halbe Tage aufgerundet.

### Qualitätssicherung

- `npm test`: 17 Tests zu Feiertagen, Pausen, Höchstarbeitszeit, Ruhezeit, Jugendarbeitsschutz, Ampeln, Urlaubsanspruch, Hierarchie, Eskalation, Vertretung, zweiter Stufe, Korrekturrechten, Gleittagen.
- axe-core auf allen Seiten in drei Rollen: keine Befunde. Kein horizontales Scrollen bei 390 px Breite.

### Grenzen des Prototyps

- Keine Anmeldung; der Rollenumschalter ersetzt sie.
- Arbeit über Mitternacht muss auf zwei Tage aufgeteilt werden.
- Regelprofile gelten ohne Gültig-ab-Datum.
- E-Mail-Benachrichtigungen sind nur angedeutet.
- Schulferien sind gerundete Beispieldaten.
- `localStorage` ist auf etwa 5 MB begrenzt; die Beispieldaten belegen rund 1,3 MB.

---

## Teil B – Zielarchitektur (Vorschlag)

### Komponenten

| Komponente | Vorschlag | Begründung |
|---|---|---|
| Frontend | dieselbe React-App, Datenzugriff über eine API-Schicht statt `localStorage` | Seiten und Bausteine bleiben |
| Backend | TypeScript (Node.js) mit `src/domain` als Bibliothek | dieselbe Rechenlogik auf Client und Server, Tests bleiben gültig |
| Datenbank | PostgreSQL | Transaktionen, Zeitreihen, Row-Level-Security für Sichtbarkeiten |
| Anmeldung | SSO über Microsoft Entra ID (OIDC) | vorhandene Konten, MFA |
| Stammdaten | Import aus dem führenden HR-System (z. B. SAP HCM/SuccessFactors) per nächtlichem Abgleich, bis dahin Pflege im Admin-Panel | Organisation und Verträge nur an einer Stelle pflegen |
| Krankmeldungen | eAU-Abruf über das Entgeltabrechnungssystem | EFZG §5 |
| Benachrichtigungen | E-Mail und Teams über einen Nachrichtendienst | in der App bereits als Ereignisse vorhanden |
| Hosting | Rechenzentrum der Finanz Informatik oder freigegebene Cloud-Umgebung | Vorgaben der Sparkassen-Finanzgruppe (BAIT/DORA) |

### Datenmodell (Kern)

`person`, `oe`, `standort`, `vertrag` (Wochenstunden, Arbeitstage, Urlaub, gültig ab), `regelprofil_zuordnung` (gültig ab), `arbeitszeitmodell`, `modell_version` (Parameter als JSONB, gültig ab), `buchung`, `buchung_version`, `antrag`, `entscheidung`, `krankmeldung`, `verstoss`, `stellungnahme`, `projekt`, `planung`, `projektzeit`, `stellvertretung`, `audit`. Abgeleitete Werte (Salden je Monat) werden beim Monatsabschluss festgeschrieben.

### Sicherheit und Datenschutz

- Berechtigung serverseitig nach Unterstruktur (wie `darfDetailsSehen`), nie nur im Frontend.
- Keine Gesundheitsdaten außer Zeitraum der AU; keine Diagnose.
- Audit-Log unveränderbar (append-only).
- Löschkonzept: Zeitdaten 2 Jahre nach Ablauf des Kalenderjahres (§16 ArbZG), länger nur mit Grundlage in der BV; Personendaten nach Austritt gemäß Aufbewahrungsfristen.
- Verzeichnis der Verarbeitungstätigkeiten, Datenschutz-Folgenabschätzung, Zustimmung des Betriebsrats vor Produktivstart.

### Betrieb

- Monatsabschluss und Eskalationen als zeitgesteuerte Jobs.
- Backups täglich, Wiederherstellungstest vierteljährlich.
- Barrierefreiheit: automatisierte Prüfung (axe) in der CI, manuelle Prüfung mit Screenreader (NVDA, VoiceOver) vor jedem Release.

### Offene Entscheidungen

- führendes HR-System und Schnittstellenformat
- Hosting-Umgebung
- Umgang mit Stunden über der Kappungsgrenze (Verfall oder Langzeitkonto)
- Terminals bzw. Zutrittssystem als zusätzliche Erfassungsquelle
