# ADR 0002 – React, TypeScript, Vite, Auslieferung als eine HTML-Datei

- Status: angenommen · Datum: 02.12.2026

## Kontext
Der Prototyp soll ohne Server laufen und als Link geteilt werden. Später soll er die Grundlage des Produktivsystems bilden.

## Entscheidung
React 18 mit TypeScript (strict), gebaut mit Vite. `vite-plugin-singlefile` bündelt alles in `dist/index.html`. Kein Router, kein State-Framework: Hash-Routing und ein React-Context reichen.

## Folgen
- Eine Datei, die als claude.ai-Artifact oder von jedem Webserver ausgeliefert werden kann.
- Domänenlogik ist reines TypeScript ohne React-Abhängigkeit und mit Vitest getestet.
