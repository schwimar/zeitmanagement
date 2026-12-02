# ADR 0007 – FI-SP-Design, WCAG 2.2 AA

- Status: angenommen · Datum: 02.12.2026

## Entscheidung
- Grundlage ist das Designsystem FI-SP. Tokens (`src/styles/tokens.css`) sind aus dessen `tokens.json` erzeugt, die Komponenten-Styles (`fisp-bundle.css`) unverändert übernommen, das Logo als Originaldatei.
- „Abgerundet und modern“: Blattform (oben links und unten rechts rund) für Karten, Buttons und Dialoge; Pillenform für Badges, Ampeln, Segmente; weiche Feldradien.
- Barrierefreiheit nach WCAG 2.2 AA (Maßstab der EN 301 549, auf die das BFSG verweist). Das BFSG gilt für interne Werkzeuge in der Regel nicht; wir orientieren uns freiwillig daran.
- Konkret: 44-px-Ziele, 3-px-Fokusring, Status nie nur über Farbe (Ampel mit Form und Text), echte Tabellen mit Überschriften, native `<dialog>`, Skip-Link, Fokus auf die Überschrift beim Seitenwechsel, `prefers-reduced-motion`, helles und dunkles Theme.
- Ansprache in der App: „du“, wie in der Mitarbeitendenkommunikation der FI-SP.

## Prüfung
Automatisiert mit axe-core (WCAG 2.0/2.1/2.2 A und AA) auf allen Seiten ohne Befund; manuelle Prüfung mit Screenreader steht aus.
