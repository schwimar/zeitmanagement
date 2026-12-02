import type { Bundesland, ISODate } from './types';
import { addTage, iso } from './zeit';

export interface Feiertag {
  datum: ISODate;
  name: string;
}

/** Ostersonntag nach dem Gaußschen Algorithmus (anonyme gregorianische Form). */
export function ostersonntag(jahr: number): ISODate {
  const a = jahr % 19;
  const b = Math.floor(jahr / 100);
  const c = jahr % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31);
  const tag = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(new Date(Date.UTC(jahr, monat - 1, tag)));
}

/** Gesetzliche Feiertage je Bundesland (Stand der Landesfeiertagsgesetze). */
export function feiertage(jahr: number, land: Bundesland): Feiertag[] {
  const o = ostersonntag(jahr);
  const f = (md: string, name: string): Feiertag => ({ datum: `${jahr}-${md}`, name });
  const liste: Feiertag[] = [
    f('01-01', 'Neujahr'),
    { datum: addTage(o, -2), name: 'Karfreitag' },
    { datum: addTage(o, 1), name: 'Ostermontag' },
    f('05-01', 'Tag der Arbeit'),
    { datum: addTage(o, 39), name: 'Christi Himmelfahrt' },
    { datum: addTage(o, 50), name: 'Pfingstmontag' },
    f('10-03', 'Tag der Deutschen Einheit'),
    f('12-25', '1. Weihnachtsfeiertag'),
    f('12-26', '2. Weihnachtsfeiertag'),
  ];
  if (land === 'BW' || land === 'BY') liste.push(f('01-06', 'Heilige Drei Könige'));
  if (land === 'BW' || land === 'BY' || land === 'HE') liste.push({ datum: addTage(o, 60), name: 'Fronleichnam' });
  if (land === 'BY') liste.push(f('08-15', 'Mariä Himmelfahrt'));
  if (land === 'BW' || land === 'BY') liste.push(f('11-01', 'Allerheiligen'));
  if (land === 'BE') liste.push(f('03-08', 'Internationaler Frauentag'));
  return liste.sort((a, b) => a.datum.localeCompare(b.datum));
}

const cache = new Map<string, Map<ISODate, string>>();

export function feiertagName(d: ISODate, land: Bundesland): string | undefined {
  const key = `${d.slice(0, 4)}-${land}`;
  let m = cache.get(key);
  if (!m) {
    m = new Map(feiertage(Number(d.slice(0, 4)), land).map((x) => [x.datum, x.name]));
    cache.set(key, m);
  }
  return m.get(d);
}

export interface Ferien {
  land: Bundesland;
  name: string;
  von: ISODate;
  bis: ISODate;
}

/**
 * Schulferien – BEISPIELDATEN für den Prototyp, gerundet nach den Beschlüssen
 * der Kultusministerkonferenz. Vor dem Produktivbetrieb aus amtlicher Quelle
 * (KMK bzw. Kultusministerien der Länder) übernehmen.
 */
export const SCHULFERIEN: Ferien[] = [
  // Hessen
  { land: 'HE', name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-10' },
  { land: 'HE', name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { land: 'HE', name: 'Sommerferien', von: '2026-06-29', bis: '2026-08-07' },
  { land: 'HE', name: 'Herbstferien', von: '2026-10-05', bis: '2026-10-17' },
  { land: 'HE', name: 'Weihnachtsferien', von: '2026-12-23', bis: '2027-01-12' },
  { land: 'HE', name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' },
  { land: 'HE', name: 'Sommerferien', von: '2027-06-28', bis: '2027-08-06' },
  { land: 'HE', name: 'Herbstferien', von: '2027-10-04', bis: '2027-10-16' },
  { land: 'HE', name: 'Weihnachtsferien', von: '2027-12-23', bis: '2028-01-11' },
  // Baden-Württemberg
  { land: 'BW', name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-05' },
  { land: 'BW', name: 'Osterferien', von: '2026-03-30', bis: '2026-04-11' },
  { land: 'BW', name: 'Pfingstferien', von: '2026-05-26', bis: '2026-06-05' },
  { land: 'BW', name: 'Sommerferien', von: '2026-07-30', bis: '2026-09-12' },
  { land: 'BW', name: 'Herbstferien', von: '2026-10-26', bis: '2026-10-30' },
  { land: 'BW', name: 'Weihnachtsferien', von: '2026-12-23', bis: '2027-01-09' },
  { land: 'BW', name: 'Osterferien', von: '2027-03-29', bis: '2027-04-03' },
  { land: 'BW', name: 'Pfingstferien', von: '2027-05-18', bis: '2027-05-29' },
  { land: 'BW', name: 'Sommerferien', von: '2027-07-29', bis: '2027-09-11' },
  { land: 'BW', name: 'Herbstferien', von: '2027-11-02', bis: '2027-11-06' },
  { land: 'BW', name: 'Weihnachtsferien', von: '2027-12-23', bis: '2028-01-08' },
  // Bayern
  { land: 'BY', name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-05' },
  { land: 'BY', name: 'Frühjahrsferien', von: '2026-02-16', bis: '2026-02-20' },
  { land: 'BY', name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { land: 'BY', name: 'Pfingstferien', von: '2026-05-26', bis: '2026-06-05' },
  { land: 'BY', name: 'Sommerferien', von: '2026-08-03', bis: '2026-09-14' },
  { land: 'BY', name: 'Herbstferien', von: '2026-11-02', bis: '2026-11-06' },
  { land: 'BY', name: 'Weihnachtsferien', von: '2026-12-24', bis: '2027-01-08' },
  { land: 'BY', name: 'Frühjahrsferien', von: '2027-02-08', bis: '2027-02-12' },
  { land: 'BY', name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' },
  { land: 'BY', name: 'Pfingstferien', von: '2027-05-18', bis: '2027-05-28' },
  { land: 'BY', name: 'Sommerferien', von: '2027-08-02', bis: '2027-09-13' },
  { land: 'BY', name: 'Herbstferien', von: '2027-11-02', bis: '2027-11-05' },
  { land: 'BY', name: 'Weihnachtsferien', von: '2027-12-24', bis: '2028-01-07' },
  // Berlin
  { land: 'BE', name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-02' },
  { land: 'BE', name: 'Winterferien', von: '2026-02-02', bis: '2026-02-07' },
  { land: 'BE', name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { land: 'BE', name: 'Sommerferien', von: '2026-07-09', bis: '2026-08-21' },
  { land: 'BE', name: 'Herbstferien', von: '2026-10-19', bis: '2026-10-31' },
  { land: 'BE', name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-02' },
  { land: 'BE', name: 'Winterferien', von: '2027-02-01', bis: '2027-02-06' },
  { land: 'BE', name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' },
  { land: 'BE', name: 'Sommerferien', von: '2027-07-01', bis: '2027-08-13' },
  { land: 'BE', name: 'Herbstferien', von: '2027-10-11', bis: '2027-10-23' },
  { land: 'BE', name: 'Weihnachtsferien', von: '2027-12-23', bis: '2028-01-01' },
];

export function schulferien(d: ISODate, land: Bundesland): Ferien | undefined {
  return SCHULFERIEN.find((f) => f.land === land && f.von <= d && d <= f.bis);
}

export const LAENDER: Record<Bundesland, string> = {
  HE: 'Hessen',
  BW: 'Baden-Württemberg',
  BY: 'Bayern',
  BE: 'Berlin',
};
