import { feiertagName } from './feiertage';
import { GRENZEN, parameterAm, werteTagAus, REGEL_INFO } from './regeln';
import type { Antrag, Buchung, Daten, ISODate, ModellParameter, Person } from './types';
import { addTage, diffTage, monatsanfang, monatsende, tageZwischen, wochentag } from './zeit';

export type Ampel = 'gruen' | 'gelb' | 'rot';

export const AMPEL_TEXT: Record<Ampel, string> = { gruen: 'Im Rahmen', gelb: 'Beobachten', rot: 'Handeln' };

// ---------- Indizes (je Datenstand einmal berechnet) ----------

export type AbwesenheitsArt = 'urlaub' | 'gleittag' | 'sonderurlaub' | 'krank';

export const ABW_NAME: Record<AbwesenheitsArt, string> = { urlaub: 'Urlaub', gleittag: 'Gleittag', sonderurlaub: 'Sonderurlaub', krank: 'Krank' };

export interface Abwesenheit {
  art: AbwesenheitsArt;
  halbtag: boolean;
  genehmigt: boolean;
  quelleId: string;
}

interface Index {
  buchung: Map<string, Buchung>;
  abwesenheit: Map<string, Abwesenheit[]>;
}

const indexCache = new WeakMap<Daten, Index>();

export function index(d: Daten): Index {
  let ix = indexCache.get(d);
  if (ix) return ix;
  const buchung = new Map<string, Buchung>();
  for (const b of d.buchungen) buchung.set(`${b.personId}|${b.datum}`, b);
  const abwesenheit = new Map<string, Abwesenheit[]>();
  const add = (pid: string, datum: ISODate, a: Abwesenheit) => {
    const k = `${pid}|${datum}`;
    const l = abwesenheit.get(k);
    if (l) l.push(a);
    else abwesenheit.set(k, [a]);
  };
  for (const a of d.antraege) {
    if (a.art === 'korrektur') continue;
    if (a.status === 'abgelehnt' || a.status === 'zurueckgezogen') continue;
    const genehmigt = a.status === 'genehmigt';
    for (const t of tageZwischen(a.von, a.bis)) add(a.personId, t, { art: a.art, halbtag: !!a.halbtag, genehmigt, quelleId: a.id });
  }
  for (const k of d.krankmeldungen) {
    for (const t of tageZwischen(k.von, k.bis)) add(k.personId, t, { art: 'krank', halbtag: false, genehmigt: true, quelleId: k.id });
  }
  ix = { buchung, abwesenheit };
  indexCache.set(d, ix);
  return ix;
}

export function buchungAm(d: Daten, personId: string, datum: ISODate): Buchung | undefined {
  return index(d).buchung.get(`${personId}|${datum}`);
}

/** Wirksame Abwesenheit (genehmigt bzw. Krankheit). Krankheit hat Vorrang (§9 BUrlG). */
export function abwesenheitAm(d: Daten, personId: string, datum: ISODate, auchBeantragt = false): Abwesenheit | undefined {
  const l = index(d).abwesenheit.get(`${personId}|${datum}`);
  if (!l) return undefined;
  const krank = l.find((a) => a.art === 'krank');
  if (krank) return krank;
  return l.find((a) => a.genehmigt) ?? (auchBeantragt ? l[0] : undefined);
}

// ---------- Soll und Ist ----------

export function standortLand(d: Daten, p: Person) {
  return d.standorte.find((s) => s.id === p.standortId)?.bundesland ?? 'HE';
}

export function parameterFuer(d: Daten, p: Person, datum: ISODate): ModellParameter {
  const m = d.modelle.find((x) => x.id === p.modellId) ?? d.modelle[0];
  return parameterAm(m, datum);
}

export function istArbeitstag(d: Daten, p: Person, datum: ISODate): boolean {
  return p.arbeitstage.includes(wochentag(datum)) && !feiertagName(datum, standortLand(d, p)) && datum >= p.eintritt;
}

export function tagessoll(p: Person): number {
  return Math.round((p.wochenstunden * 60) / p.arbeitstage.length);
}

export interface Tag {
  datum: ISODate;
  soll: number;
  ist: number;
  netto: number;
  abwesenheit?: Abwesenheit;
  feiertag?: string;
  buchung?: Buchung;
}

export function tag(d: Daten, p: Person, datum: ISODate): Tag {
  const feiertag = feiertagName(datum, standortLand(d, p));
  const b = buchungAm(d, p.id, datum);
  const abw = abwesenheitAm(d, p.id, datum);
  let soll = istArbeitstag(d, p, datum) ? tagessoll(p) : 0;
  if (abw && abw.art !== 'gleittag') soll = abw.halbtag ? Math.round(soll / 2) : 0;
  let ist = 0;
  let netto = 0;
  if (b && b.ende !== null) {
    const a = werteTagAus(b, GRENZEN[p.profil], parameterFuer(d, p, datum));
    ist = a.gutgeschrieben;
    netto = a.netto;
  }
  return { datum, soll, ist, netto, abwesenheit: abw, feiertag, buchung: b };
}

// ---------- Zeitkonto ----------

export interface Monatssaldo {
  monat: ISODate; // erster Tag
  saldo: number; // am Monatsende nach Kappung
  gekappt: number;
  ueberGrenze: boolean;
  unterGrenze: boolean;
  soll: number;
  ist: number;
}

export interface Konto {
  saldo: number;
  monate: Monatssaldo[];
  sollMonat: number;
  istMonat: number;
}

const kontoCache = new WeakMap<Daten, Map<string, Konto>>();

/** Zeitkonto bis einschließlich `bis`. Der laufende Tag zählt erst, wenn „Gehen“ gebucht ist. */
export function konto(d: Daten, personId: string, bis: ISODate): Konto {
  let m = kontoCache.get(d);
  if (!m) {
    m = new Map();
    kontoCache.set(d, m);
  }
  const key = `${personId}|${bis}`;
  const c = m.get(key);
  if (c) return c;
  const p = d.personen.find((x) => x.id === personId)!;
  let saldo = p.startsaldo;
  const monate: Monatssaldo[] = [];
  let mSoll = 0;
  let mIst = 0;
  const start = p.eintritt > d.aufzeichnungAb ? p.eintritt : d.aufzeichnungAb;
  for (let t = start; t <= bis; t = addTage(t, 1)) {
    const x = tag(d, p, t);
    const offenHeute = t === bis && (!x.buchung || x.buchung.ende === null);
    if (!offenHeute) {
      saldo += x.ist - x.soll;
      mSoll += x.soll;
      mIst += x.ist;
    }
    if (t === monatsende(t) || t === bis) {
      const par = parameterFuer(d, p, t);
      let gekappt = 0;
      const ueber = saldo > par.kontoMax * 60;
      const unter = saldo < par.kontoMin * 60;
      if (t === monatsende(t) && par.kappung && ueber) {
        gekappt = saldo - par.kontoMax * 60;
        saldo = par.kontoMax * 60;
      }
      monate.push({ monat: monatsanfang(t), saldo, gekappt, ueberGrenze: ueber, unterGrenze: unter, soll: mSoll, ist: mIst });
      if (t !== bis) {
        mSoll = 0;
        mIst = 0;
      }
    }
  }
  const last = monate[monate.length - 1];
  const r = { saldo, monate, sollMonat: last?.soll ?? 0, istMonat: last?.ist ?? 0 };
  m.set(key, r);
  return r;
}

export function ampelKonto(saldoMin: number, p: ModellParameter): Ampel {
  const h = saldoMin / 60;
  if (h < p.ampelKontoRotUnten || h > p.ampelKontoRotOben) return 'rot';
  if (h < p.ampelKontoGelbUnten || h > p.ampelKontoGelbOben) return 'gelb';
  return 'gruen';
}

// ---------- Urlaub ----------

export interface Urlaubskonto {
  jahr: number;
  anspruch: number;
  uebertrag: number;
  genommen: number;
  geplant: number;
  beantragt: number;
  rest: number;
  verfallAm: ISODate | null;
}

function urlaubstageImAntrag(d: Daten, p: Person, a: Antrag, jahr: number): number {
  let n = 0;
  for (const t of tageZwischen(a.von, a.bis)) {
    if (Number(t.slice(0, 4)) !== jahr) continue;
    if (!istArbeitstag(d, p, t)) continue;
    // Krankheit während des Urlaubs wird nicht angerechnet (§9 BUrlG)
    if (d.krankmeldungen.some((k) => k.personId === p.id && k.von <= t && t <= k.bis)) continue;
    n += a.halbtag ? 0.5 : 1;
  }
  return n;
}

export function jahresanspruch(p: Person, jahr: number): number {
  const faktor = p.arbeitstage.length / 5;
  let tage = p.urlaubstage * faktor + (p.schwerbehindert ? 5 * faktor : 0);
  if (Number(p.eintritt.slice(0, 4)) === jahr) {
    const monate = 12 - Number(p.eintritt.slice(5, 7)) + 1;
    tage = (tage * monate) / 12;
  }
  return Math.ceil(tage * 2) / 2;
}

export function urlaubskonto(d: Daten, p: Person, jahr: number, stichtag: ISODate): Urlaubskonto {
  const anspruch = Number(p.eintritt.slice(0, 4)) > jahr ? 0 : jahresanspruch(p, jahr);
  const uebertrag = Number(d.aufzeichnungAb.slice(0, 4)) <= jahr && jahr === Number(stichtag.slice(0, 4)) ? p.urlaubsuebertrag : 0;
  let genommen = 0;
  let geplant = 0;
  let beantragt = 0;
  for (const a of d.antraege) {
    if (a.personId !== p.id || a.art !== 'urlaub') continue;
    const n = urlaubstageImAntrag(d, p, a, jahr);
    if (a.status === 'genehmigt') {
      if (a.bis <= stichtag) genommen += n;
      else if (a.von > stichtag) geplant += n;
      else {
        // Antrag über den Stichtag hinweg: aufteilen
        const vorher = urlaubstageImAntrag(d, p, { ...a, bis: stichtag }, jahr);
        genommen += vorher;
        geplant += n - vorher;
      }
    } else if (a.status === 'offen' || a.status === 'stufe2') beantragt += n;
  }
  const par = parameterFuer(d, p, stichtag);
  return {
    jahr,
    anspruch,
    uebertrag,
    genommen,
    geplant,
    beantragt,
    rest: anspruch + uebertrag - genommen - geplant,
    verfallAm: uebertrag > 0 ? `${jahr}-${par.uebertragBis}` : null,
  };
}

export function ampelUrlaub(u: Urlaubskonto, stichtag: ISODate, p: ModellParameter): Ampel {
  const gesamt = u.anspruch + u.uebertrag;
  if (gesamt <= 0) return 'gruen';
  // Geplanter Urlaub zählt als verplant – entscheidend ist, was noch gar nicht verplant ist.
  const offen = ((u.rest) / gesamt) * 100;
  const md = stichtag.slice(5);
  if (md >= p.ampelUrlaubRotStichtag && offen >= p.ampelUrlaubRotProzent) return 'rot';
  if (md >= p.ampelUrlaubGelbStichtag && offen >= p.ampelUrlaubGelbProzent) return 'gelb';
  return 'gruen';
}

// ---------- Arbeitszeitschutz ----------

export function ampelSchutz(d: Daten, personId: string, stichtag: ISODate, p: ModellParameter): { ampel: Ampel; anzahl: number } {
  const ab = addTage(stichtag, -29);
  const anzahl = d.verstoesse.filter(
    (v) => v.personId === personId && v.status !== 'entfallen' && REGEL_INFO[v.regel].schutz && v.datum >= ab && v.datum <= stichtag,
  ).length;
  const durchschnitt = d.verstoesse.some((v) => v.personId === personId && v.regel === 'durchschnitt' && v.status === 'offen');
  const ampel: Ampel = anzahl >= p.ampelSchutzRot || durchschnitt ? 'rot' : anzahl >= p.ampelSchutzGelb ? 'gelb' : 'gruen';
  return { ampel, anzahl };
}

/** Durchschnittliche Arbeitszeit je Werktag (Mo–Sa) der letzten 24 Wochen (ArbZG §3 Satz 2). */
export function durchschnitt24Wochen(d: Daten, p: Person, bis: ISODate): number {
  const von = addTage(bis, -167);
  let summe = 0;
  let werktage = 0;
  for (let t = von; t <= bis; t = addTage(t, 1)) {
    if (t < d.aufzeichnungAb || t < p.eintritt) continue;
    const wt = wochentag(t);
    const x = tag(d, p, t);
    summe += x.netto;
    if (wt <= 6 && !x.feiertag && !x.abwesenheit) werktage++;
  }
  return werktage ? summe / werktage : 0;
}

export function gleittageImMonat(d: Daten, personId: string, datum: ISODate, ohneAntragId?: string): number {
  const von = monatsanfang(datum);
  const bis = monatsende(datum);
  let n = 0;
  for (const a of d.antraege) {
    if (a.personId !== personId || a.art !== 'gleittag' || a.id === ohneAntragId) continue;
    if (a.status === 'abgelehnt' || a.status === 'zurueckgezogen') continue;
    for (const t of tageZwischen(a.von, a.bis)) if (t >= von && t <= bis) n++;
  }
  return n;
}

/** Arbeitstage (Mo–Fr) zwischen zwei Daten, exklusive Start. */
export function arbeitstageSeit(von: ISODate, bis: ISODate): number {
  let n = 0;
  const tage = diffTage(von, bis);
  for (let i = 1; i <= tage; i++) if (wochentag(addTage(von, i)) <= 5) n++;
  return n;
}
