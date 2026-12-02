import { abwesenheitAm, gleittageImMonat, istArbeitstag, parameterFuer, urlaubskonto } from './konto';
import { fuehrungskraft, istPersonal, person, vertretungen } from './organisation';
import type { Antrag, Antragsart, Daten, ISODate, Person } from './types';
import { addMonate, diffTage, tageZwischen } from './zeit';

export const ART_NAME: Record<Antragsart, string> = {
  urlaub: 'Urlaub',
  gleittag: 'Gleittag',
  sonderurlaub: 'Sonderurlaub',
  korrektur: 'Korrektur',
};

export const STATUS_NAME: Record<Antrag['status'], string> = {
  offen: 'Offen',
  stufe2: 'Offen, 2. Stufe',
  genehmigt: 'Genehmigt',
  abgelehnt: 'Abgelehnt',
  zurueckgezogen: 'Zurückgezogen',
};

// ---------- Monatsabschluss und Korrekturrechte ----------

/** Ein Monat ist gesperrt ab dem Abschlusstag des Folgemonats. */
export function monatGesperrt(d: Daten, p: Person, datum: ISODate, heute: ISODate): boolean {
  const par = parameterFuer(d, p, heute);
  const abschluss = addMonate(datum, 1).slice(0, 8) + String(par.abschlussTag).padStart(2, '0');
  return heute >= abschluss;
}

export type Korrekturrecht = 'selbst' | 'antrag' | 'personal';

export function korrekturrecht(d: Daten, p: Person, datum: ISODate, heute: ISODate): Korrekturrecht {
  if (monatGesperrt(d, p, datum, heute)) return 'personal';
  const frist = parameterFuer(d, p, heute).korrekturfristTage;
  return diffTage(datum, heute) <= frist ? 'selbst' : 'antrag';
}

// ---------- Zuständigkeiten ----------

/** Wer entscheidet die aktuelle Stufe? Ohne Führungskraft (Geschäftsführung) entscheidet die Personalabteilung. */
export function genehmigerId(d: Daten, a: Antrag): string | 'personal' {
  const fk = fuehrungskraft(d, a.personId);
  if (a.status === 'stufe2' && fk) {
    const fk2 = fuehrungskraft(d, fk.id);
    return fk2?.id ?? 'personal';
  }
  return fk?.id ?? 'personal';
}

export interface Entscheidungsrecht {
  darf: boolean;
  inVertretungFuer?: string;
}

export function entscheidungsrecht(d: Daten, nutzerId: string, a: Antrag, heute: ISODate): Entscheidungsrecht {
  if (a.personId === nutzerId) return { darf: false };
  if (a.status !== 'offen' && a.status !== 'stufe2') return { darf: false };
  const g = genehmigerId(d, a);
  if (g === 'personal') return { darf: istPersonal(d, nutzerId) };
  if (g === nutzerId) return { darf: true };
  if (vertretungen(d, nutzerId, heute).includes(g)) return { darf: true, inVertretungFuer: g };
  return { darf: false };
}

export function offeneAntraegeFuer(d: Daten, nutzerId: string, heute: ISODate): Antrag[] {
  return d.antraege.filter((a) => entscheidungsrecht(d, nutzerId, a, heute).darf);
}

/** Neuer Status nach einer Entscheidung. */
export function naechsterStatus(d: Daten, a: Antrag, ergebnis: 'genehmigt' | 'abgelehnt', heute: ISODate): Antrag['status'] {
  if (ergebnis === 'abgelehnt') return 'abgelehnt';
  if (a.status === 'offen') {
    const p = person(d, a.personId)!;
    const zweite = parameterFuer(d, p, heute).zweiteStufe[a.art];
    const fk = fuehrungskraft(d, a.personId);
    if (zweite && fk && fuehrungskraft(d, fk.id)) return 'stufe2';
  }
  return 'genehmigt';
}

// ---------- Prüfung neuer Anträge ----------

export interface Pruefung {
  fehler: string[];
  hinweise: string[];
}

export function pruefeAntrag(d: Daten, a: Omit<Antrag, 'id' | 'status' | 'gestelltAm' | 'entscheidungen'>, heute: ISODate): Pruefung {
  const fehler: string[] = [];
  const hinweise: string[] = [];
  const p = person(d, a.personId)!;
  const par = parameterFuer(d, p, a.von);
  if (a.bis < a.von) fehler.push('Das Ende liegt vor dem Beginn.');
  if (a.art !== 'korrektur') {
    const tage = tageZwischen(a.von, a.bis).filter((t) => istArbeitstag(d, p, t));
    if (tage.length === 0) fehler.push('Im Zeitraum liegt kein Arbeitstag.');
    const ueberschneidung = tageZwischen(a.von, a.bis).some((t) => abwesenheitAm(d, p.id, t, true));
    if (ueberschneidung) fehler.push('Für diesen Zeitraum gibt es bereits eine Abwesenheit oder einen Antrag.');
    if (a.halbtag && (!par.halbeUrlaubstage || a.von !== a.bis)) fehler.push('Halbe Tage sind nur für einen einzelnen Tag möglich.');
    if (a.von < heute) hinweise.push('Der Zeitraum liegt in der Vergangenheit.');
    if (a.art === 'urlaub') {
      const u = urlaubskonto(d, p, Number(a.von.slice(0, 4)), heute);
      const bedarf = a.halbtag ? 0.5 : tage.length;
      if (bedarf > u.rest - u.beantragt) fehler.push(`Nicht genug Resturlaub: ${u.rest - u.beantragt} Tage verfügbar, ${bedarf} beantragt.`);
    }
    if (a.art === 'gleittag') {
      const bisher = gleittageImMonat(d, p.id, a.von);
      if (bisher + tage.length > par.gleittageProMonat) fehler.push(`Höchstens ${par.gleittageProMonat} Gleittage pro Monat.`);
    }
    if (a.art === 'sonderurlaub') {
      const art = d.sonderurlaubsarten.find((s) => s.id === a.sonderartId);
      if (!art) fehler.push('Bitte die Art des Sonderurlaubs wählen.');
      else if (tage.length > art.tage) fehler.push(`${art.name}: höchstens ${art.tage} Tag(e).`);
    }
  } else {
    if (!a.begruendung.trim()) fehler.push('Eine Korrektur braucht eine Begründung.');
    if (monatGesperrt(d, p, a.von, heute)) fehler.push('Der Monat ist abgeschlossen. Bitte an die Personalabteilung wenden.');
  }
  return { fehler, hinweise };
}
