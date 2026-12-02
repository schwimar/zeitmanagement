import type { Arbeitszeitmodell, Buchung, ISODate, Minute, ModellParameter, Pause, Regel, Regelprofil } from './types';

/** Gesetzliche Grenzen je Regelprofil. Die BV kann sie nur verschärfen, nie lockern. */
export interface GesetzlicheGrenzen {
  name: string;
  quelle: string;
  maxTagMin: number;
  /** [Arbeitszeit über X Minuten, Pause mindestens Y Minuten] aufsteigend */
  pausenstufen: [number, number][];
  minPausenblock: number;
  ruhezeitMin: number;
  nachtVerbot: { von: Minute; bis: Minute } | null;
  sonntagVerbot: boolean;
}

export const GRENZEN: Record<Regelprofil, GesetzlicheGrenzen> = {
  standard: {
    name: 'Standard',
    quelle: 'ArbZG §§3–5, 9',
    maxTagMin: 600,
    pausenstufen: [
      [360, 30],
      [540, 45],
    ],
    minPausenblock: 15,
    ruhezeitMin: 660,
    nachtVerbot: null,
    sonntagVerbot: true,
  },
  jugend: {
    name: 'Jugendliche (unter 18)',
    quelle: 'JArbSchG §§8, 11, 13, 14, 17',
    maxTagMin: 480,
    pausenstufen: [
      [270, 30],
      [360, 60],
    ],
    minPausenblock: 15,
    ruhezeitMin: 720,
    nachtVerbot: { von: 20 * 60, bis: 6 * 60 },
    sonntagVerbot: true,
  },
  mutterschutz: {
    name: 'Mutterschutz',
    quelle: 'MuSchG §§4–6',
    maxTagMin: 510,
    pausenstufen: [
      [360, 30],
      [540, 45],
    ],
    minPausenblock: 15,
    ruhezeitMin: 660,
    nachtVerbot: { von: 20 * 60, bis: 6 * 60 },
    sonntagVerbot: true,
  },
};

export const REGEL_INFO: Record<Regel, { titel: string; schutz: boolean; quelle: string }> = {
  hoechstarbeitszeit: { titel: 'Höchstarbeitszeit überschritten', schutz: true, quelle: 'ArbZG §3 / JArbSchG §8 / MuSchG §4' },
  pause: { titel: 'Pause fehlt oder zu kurz', schutz: true, quelle: 'ArbZG §4 / JArbSchG §11' },
  ruhezeit: { titel: 'Ruhezeit unterschritten', schutz: true, quelle: 'ArbZG §5 / JArbSchG §13' },
  sonntag: { titel: 'Arbeit am Sonntag', schutz: true, quelle: 'ArbZG §9' },
  feiertag: { titel: 'Arbeit am Feiertag', schutz: true, quelle: 'ArbZG §9' },
  nachtarbeit: { titel: 'Arbeit in der Nachtruhe', schutz: true, quelle: 'JArbSchG §14 / MuSchG §5' },
  durchschnitt: { titel: '6-Monats-Durchschnitt über 8 h', schutz: true, quelle: 'ArbZG §3 Satz 2' },
  rahmenzeit: { titel: 'Arbeit außerhalb der Rahmenzeit', schutz: false, quelle: 'Betriebsvereinbarung' },
  kontogrenze: { titel: 'Zeitkonto außerhalb der Grenzen', schutz: false, quelle: 'Betriebsvereinbarung' },
  unvollstaendig: { titel: 'Arbeitstag unvollständig', schutz: false, quelle: 'Betriebsvereinbarung' },
};

export const STANDARD_PARAMETER: ModellParameter = {
  rahmenBeginn: 6 * 60,
  rahmenEnde: 20 * 60,
  kernzeit: null,
  kontoMin: -20,
  kontoMax: 40,
  kappung: true,
  kappungVorwarnung: 35,
  gleittageProMonat: 2,
  ampelKontoGelbUnten: -10,
  ampelKontoGelbOben: 20,
  ampelKontoRotUnten: -20,
  ampelKontoRotOben: 30,
  ampelSchutzGelb: 1,
  ampelSchutzRot: 3,
  ampelUrlaubGelbProzent: 50,
  ampelUrlaubGelbStichtag: '09-30',
  ampelUrlaubRotProzent: 30,
  ampelUrlaubRotStichtag: '11-30',
  halbeUrlaubstage: true,
  uebertragBis: '03-31',
  korrekturfristTage: 7,
  abschlussTag: 10,
  erinnerungTag: 5,
  eskalationNachArbeitstagen: 5,
  automatischerPausenabzug: true,
  zweiteStufe: { urlaub: false, gleittag: false, sonderurlaub: false, korrektur: false },
};

/** Parameter eines Modells, die an einem Datum gelten (Version mit spätestem Gültig-ab ≤ Datum). */
export function parameterAm(modell: Arbeitszeitmodell, datum: ISODate): ModellParameter {
  const sortiert = [...modell.versionen].sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb));
  let p = sortiert[0].parameter;
  for (const v of sortiert) if (v.gueltigAb <= datum) p = v.parameter;
  return p;
}

export function pflichtpause(arbeitMin: number, g: GesetzlicheGrenzen): number {
  let p = 0;
  for (const [ab, min] of g.pausenstufen) if (arbeitMin > ab) p = min;
  return p;
}

export interface Tagesauswertung {
  brutto: number;
  /** Pausen, die als gesetzliche Pause zählen (Blöcke ≥ 15 min) */
  pauseAnrechenbar: number;
  pauseGesamt: number;
  pflichtpause: number;
  /** automatisch abgezogene Minuten */
  abzug: number;
  netto: number;
  /** davon außerhalb der Rahmenzeit (nicht gutgeschrieben) */
  ausserhalbRahmen: number;
  gutgeschrieben: number;
  vollstaendig: boolean;
}

function summe(p: Pause[]): number {
  return p.reduce((s, x) => s + Math.max(0, x.bis - x.von), 0);
}

export function werteTagAus(b: Buchung, g: GesetzlicheGrenzen, p: ModellParameter): Tagesauswertung {
  if (b.beginn === null || b.ende === null) {
    return { brutto: 0, pauseAnrechenbar: 0, pauseGesamt: 0, pflichtpause: 0, abzug: 0, netto: 0, ausserhalbRahmen: 0, gutgeschrieben: 0, vollstaendig: false };
  }
  const brutto = Math.max(0, b.ende - b.beginn);
  const pauseGesamt = summe(b.pausen);
  const pauseAnrechenbar = summe(b.pausen.filter((x) => x.bis - x.von >= g.minPausenblock));
  const ohnePause = brutto - pauseGesamt;
  // Pflicht richtet sich nach der Arbeitszeit ohne Pausen
  const pflicht = pflichtpause(ohnePause, g);
  let abzug = 0;
  if (p.automatischerPausenabzug && pauseAnrechenbar < pflicht) {
    // Gekappter Abzug: nicht unter die Schwelle drücken, ab der die Pause erst nötig wird
    const fehlend = pflicht - pauseAnrechenbar;
    const schwelle = g.pausenstufen.filter(([, m]) => m <= pflicht).map(([ab]) => ab);
    const untergrenze = Math.max(...schwelle, 0);
    abzug = Math.max(0, Math.min(fehlend, ohnePause - untergrenze));
  }
  const netto = Math.max(0, ohnePause - abzug);
  const ausserhalbRahmen = Math.max(0, p.rahmenBeginn - b.beginn) + Math.max(0, b.ende - p.rahmenEnde);
  const gutgeschrieben = Math.max(0, netto - Math.min(netto, ausserhalbRahmen));
  return { brutto, pauseAnrechenbar, pauseGesamt, pflichtpause: pflicht, abzug, netto, ausserhalbRahmen, gutgeschrieben, vollstaendig: true };
}

export interface Befund {
  regel: Regel;
  detail: string;
}

export interface TagKontext {
  buchung: Buchung;
  vortag: Buchung | undefined;
  grenzen: GesetzlicheGrenzen;
  parameter: ModellParameter;
  wochentag: number;
  feiertag: string | undefined;
  istVergangen: boolean;
}

/** Prüft einen Arbeitstag gegen Gesetz und Betriebsvereinbarung. */
export function pruefeTag(k: TagKontext): Befund[] {
  const { buchung: b, grenzen: g, parameter: p } = k;
  const out: Befund[] = [];
  if (b.beginn !== null && b.ende === null && k.istVergangen) {
    out.push({ regel: 'unvollstaendig', detail: 'Kommen ohne Gehen gebucht.' });
  }
  if (b.beginn === null || b.ende === null) return out;
  const a = werteTagAus(b, g, p);
  const arbeit = a.brutto - a.pauseGesamt;
  if (arbeit > g.maxTagMin) {
    out.push({ regel: 'hoechstarbeitszeit', detail: `${fmt(arbeit)} gearbeitet, erlaubt sind ${fmt(g.maxTagMin)}.` });
  }
  if (a.pauseAnrechenbar < a.pflichtpause) {
    const zusatz = a.abzug > 0 ? ` ${a.abzug} min automatisch abgezogen.` : '';
    out.push({ regel: 'pause', detail: `${a.pauseAnrechenbar} min Pause (Blöcke ab ${g.minPausenblock} min), nötig sind ${a.pflichtpause} min.${zusatz}` });
  }
  if (k.vortag && k.vortag.ende !== null) {
    const ruhe = 24 * 60 - k.vortag.ende + b.beginn;
    if (ruhe < g.ruhezeitMin) {
      out.push({ regel: 'ruhezeit', detail: `${fmt(ruhe)} Ruhezeit seit dem Vortag, nötig sind ${fmt(g.ruhezeitMin)}.` });
    }
  }
  if (k.wochentag === 7 && g.sonntagVerbot) out.push({ regel: 'sonntag', detail: 'Arbeit am Sonntag ohne Ausnahmegenehmigung.' });
  if (k.feiertag) out.push({ regel: 'feiertag', detail: `Arbeit am Feiertag (${k.feiertag}).` });
  if (g.nachtVerbot && (b.beginn < g.nachtVerbot.bis || b.ende > g.nachtVerbot.von)) {
    out.push({ regel: 'nachtarbeit', detail: `Arbeit zwischen ${fmtUhr(g.nachtVerbot.von)} und ${fmtUhr(g.nachtVerbot.bis)} Uhr ist für dieses Regelprofil nicht erlaubt.` });
  }
  if (a.ausserhalbRahmen > 0) {
    out.push({ regel: 'rahmenzeit', detail: `${a.ausserhalbRahmen} min außerhalb der Rahmenzeit ${fmtUhr(p.rahmenBeginn)}–${fmtUhr(p.rahmenEnde)} Uhr, nicht gutgeschrieben.` });
  }
  return out;
}

function fmt(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;
}
function fmtUhr(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}
