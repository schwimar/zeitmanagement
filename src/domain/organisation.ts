import type { Daten, ISODate, OE, Person } from './types';

export type Rolle = 'mitarbeitende' | 'teamleitung' | 'bereichsleitung' | 'geschaeftsbereichsleitung' | 'geschaeftsfuehrung' | 'personal';

export const ROLLEN_NAME: Record<Rolle, string> = {
  mitarbeitende: 'Mitarbeitende',
  teamleitung: 'Teamleitung',
  bereichsleitung: 'Bereichsleitung',
  geschaeftsbereichsleitung: 'Geschäftsbereichsleitung',
  geschaeftsfuehrung: 'Geschäftsführung',
  personal: 'Personalabteilung',
};

export function name(p: Person | undefined): string {
  return p ? `${p.vorname} ${p.nachname}` : 'Unbekannt';
}

export function person(d: Daten, id: string): Person | undefined {
  return d.personen.find((p) => p.id === id);
}

export function oe(d: Daten, id: string): OE | undefined {
  return d.oes.find((o) => o.id === id);
}

/** OEs, die die Person leitet. */
export function geleiteteOEs(d: Daten, personId: string): OE[] {
  return d.oes.filter((o) => o.leiterId === personId);
}

/** Führungsrolle einer Person (höchste geleitete Ebene). */
export function fuehrungsrolle(d: Daten, personId: string): Rolle | null {
  const ebenen = geleiteteOEs(d, personId).map((o) => o.ebene);
  if (ebenen.includes('gf')) return 'geschaeftsfuehrung';
  if (ebenen.includes('geschaeftsbereich')) return 'geschaeftsbereichsleitung';
  if (ebenen.includes('bereich')) return 'bereichsleitung';
  if (ebenen.includes('team') || ebenen.includes('stab')) return 'teamleitung';
  return null;
}

export function rolle(d: Daten, personId: string): Rolle {
  const p = person(d, personId);
  return fuehrungsrolle(d, personId) ?? (p?.personal ? 'personal' : 'mitarbeitende');
}

export function istFuehrungskraft(d: Daten, personId: string): boolean {
  return geleiteteOEs(d, personId).length > 0;
}

export function istPersonal(d: Daten, personId: string): boolean {
  return !!person(d, personId)?.personal;
}

/** Alle OE-IDs unterhalb (inklusive) einer OE. */
export function unterOEs(d: Daten, oeId: string): string[] {
  const out = [oeId];
  for (let i = 0; i < out.length; i++) {
    for (const o of d.oes) if (o.parentId === out[i]) out.push(o.id);
  }
  return out;
}

/**
 * Direkte Führungskraft: Leitung der eigenen OE; ist man selbst die Leitung,
 * die Leitung der übergeordneten OE.
 */
export function fuehrungskraft(d: Daten, personId: string): Person | undefined {
  const p = person(d, personId);
  if (!p) return undefined;
  let o = oe(d, p.oeId);
  while (o) {
    if (o.leiterId !== personId) return person(d, o.leiterId);
    o = o.parentId ? oe(d, o.parentId) : undefined;
  }
  return undefined;
}

/** Kette der Vorgesetzten nach oben: [direkte FK, deren FK, …]. */
export function vorgesetztenkette(d: Daten, personId: string): Person[] {
  const out: Person[] = [];
  let cur = fuehrungskraft(d, personId);
  while (cur && !out.includes(cur)) {
    out.push(cur);
    cur = fuehrungskraft(d, cur.id);
  }
  return out;
}

/** Personen der Unterstruktur einer Führungskraft (ohne sie selbst). */
export function unterstellte(d: Daten, fkId: string): Person[] {
  const ids = new Set(geleiteteOEs(d, fkId).flatMap((o) => unterOEs(d, o.id)));
  return d.personen.filter((p) => p.id !== fkId && ids.has(p.oeId));
}

/** Direkt unterstellte Personen (für die Genehmigung zuständig). */
export function direktUnterstellte(d: Daten, fkId: string): Person[] {
  return d.personen.filter((p) => p.id !== fkId && fuehrungskraft(d, p.id)?.id === fkId);
}

/** Darf `betrachterId` die Details (Konto, Gründe) von `personId` sehen? */
export function darfDetailsSehen(d: Daten, betrachterId: string, personId: string): boolean {
  if (betrachterId === personId) return true;
  if (istPersonal(d, betrachterId)) return true;
  return unterstellte(d, betrachterId).some((p) => p.id === personId);
}

/** Aktive Vertretung, die für `fkId` am Datum genehmigen darf. */
export function vertretungen(d: Daten, vertretungId: string, datum: ISODate): string[] {
  return d.stellvertretungen.filter((s) => s.vertretungId === vertretungId && s.von <= datum && datum <= s.bis).map((s) => s.fuerId);
}

/** Pfad der OE von oben nach unten, z. B. „Banking-Lösungen › Digitale Kanäle › Online-Banking“. */
export function oePfad(d: Daten, oeId: string): string {
  const teile: string[] = [];
  let o = oe(d, oeId);
  while (o) {
    if (o.ebene !== 'gf') teile.unshift(o.name);
    o = o.parentId ? oe(d, o.parentId) : undefined;
  }
  return teile.join(' › ') || 'Geschäftsführung';
}

/** OEs, die eine Person in Kalender und Berichten auswählen darf. */
export function sichtbareOEs(d: Daten, personId: string): OE[] {
  if (istPersonal(d, personId)) return d.oes;
  const ids = new Set(geleiteteOEs(d, personId).flatMap((o) => unterOEs(d, o.id)));
  const eigene = person(d, personId)?.oeId;
  if (eigene) ids.add(eigene);
  return d.oes.filter((o) => ids.has(o.id));
}

export function personenInOE(d: Daten, oeId: string, mitUnterOEs = true): Person[] {
  const ids = new Set(mitUnterOEs ? unterOEs(d, oeId) : [oeId]);
  return d.personen.filter((p) => ids.has(p.oeId));
}
