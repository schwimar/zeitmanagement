import { feiertagName } from './feiertage';
import { arbeitstageSeit, buchungAm, durchschnitt24Wochen, konto, parameterFuer, standortLand } from './konto';
import { vorgesetztenkette } from './organisation';
import { GRENZEN, pruefeTag } from './regeln';
import type { Daten, ISODate, Person, Verstoss } from './types';
import { addTage, monatsende, wochentag } from './zeit';

function befundeFuerPerson(d: Daten, p: Person, heute: ISODate): Omit<Verstoss, 'status' | 'erkanntAm'>[] {
  const out: Omit<Verstoss, 'status' | 'erkanntAm'>[] = [];
  const land = standortLand(d, p);
  const g = GRENZEN[p.profil];
  for (const b of d.buchungen) {
    if (b.personId !== p.id || b.datum > heute) continue;
    const befunde = pruefeTag({
      buchung: b,
      vortag: buchungAm(d, p.id, addTage(b.datum, -1)),
      grenzen: g,
      parameter: parameterFuer(d, p, b.datum),
      wochentag: wochentag(b.datum),
      feiertag: feiertagName(b.datum, land),
      istVergangen: b.datum < heute,
    });
    for (const f of befunde) out.push({ id: `${p.id}:${b.datum}:${f.regel}`, personId: p.id, datum: b.datum, regel: f.regel, detail: f.detail });
  }
  // Monatsbezogene Prüfungen: Kontogrenzen und 6-Monats-Durchschnitt
  const k = konto(d, p.id, heute);
  for (const m of k.monate) {
    const ende = monatsende(m.monat);
    if (ende > heute) continue;
    if (m.ueberGrenze || m.unterGrenze) {
      const par = parameterFuer(d, p, ende);
      out.push({
        id: `${p.id}:${ende}:kontogrenze`,
        personId: p.id,
        datum: ende,
        regel: 'kontogrenze',
        detail: m.ueberGrenze
          ? `Saldo über +${par.kontoMax} h${m.gekappt ? `, ${Math.round(m.gekappt / 6) / 10} h gekappt` : ''}.`
          : `Saldo unter ${par.kontoMin} h.`,
      });
    }
    const schnitt = durchschnitt24Wochen(d, p, ende);
    if (schnitt > 480) {
      out.push({
        id: `${p.id}:${ende}:durchschnitt`,
        personId: p.id,
        datum: ende,
        regel: 'durchschnitt',
        detail: `Durchschnitt ${(schnitt / 60).toFixed(2).replace('.', ',')} h je Werktag in den letzten 24 Wochen.`,
      });
    }
  }
  return out;
}

/**
 * Gleicht die gespeicherten Verstöße mit dem aktuellen Buchungsstand ab:
 * neue Befunde werden angelegt, behobene offene Fälle entfallen, abgeschlossene bleiben unverändert.
 */
export function synchronisiereVerstoesse(d: Daten, heute: ISODate, nurPersonId?: string): Verstoss[] {
  const personen = nurPersonId ? d.personen.filter((p) => p.id === nurPersonId) : d.personen;
  const ids = new Set(personen.map((p) => p.id));
  const bestehend = new Map(d.verstoesse.map((v) => [v.id, v]));
  const gefunden = new Map<string, Omit<Verstoss, 'status' | 'erkanntAm'>>();
  for (const p of personen) for (const b of befundeFuerPerson(d, p, heute)) gefunden.set(b.id, b);
  const out: Verstoss[] = [];
  for (const v of d.verstoesse) {
    if (!ids.has(v.personId)) {
      out.push(v);
      continue;
    }
    const f = gefunden.get(v.id);
    if (f) out.push(v.status === 'entfallen' ? { ...v, status: 'offen', detail: f.detail } : { ...v, detail: f.detail });
    else out.push(v.status === 'offen' ? { ...v, status: 'entfallen' } : v);
  }
  for (const [id, f] of gefunden) {
    if (!bestehend.has(id)) out.push({ ...f, status: 'offen', erkanntAm: f.datum < heute ? f.datum : heute });
  }
  return out;
}

export interface Zustaendigkeit {
  stufe: number; // 0 = direkte FK
  zustaendig: Person | undefined;
  faelligAm: number; // Arbeitstage bis zur nächsten Eskalation
}

/** Wer muss den Fall gerade bearbeiten? Nach je N Arbeitstagen ohne Stellungnahme eine Ebene höher. */
export function zustaendigkeit(d: Daten, v: Verstoss, heute: ISODate): Zustaendigkeit {
  const p = d.personen.find((x) => x.id === v.personId)!;
  const n = parameterFuer(d, p, heute).eskalationNachArbeitstagen;
  const kette = vorgesetztenkette(d, v.personId);
  const tage = arbeitstageSeit(v.erkanntAm, heute);
  const stufe = Math.min(Math.floor(tage / n), Math.max(0, kette.length - 1));
  return { stufe, zustaendig: kette[stufe], faelligAm: n - (tage % n) };
}
