// Fachliche Typen. Begriffe siehe CONTEXT.md.

/** Kalenderdatum im Format YYYY-MM-DD (ohne Zeitzone). */
export type ISODate = string;
/** Minuten seit Mitternacht (0–1439). */
export type Minute = number;

export type Bundesland = 'HE' | 'BW' | 'BY' | 'BE';

export interface Standort {
  id: string;
  name: string;
  bundesland: Bundesland;
}

/** Ebenen des disziplinarischen Baums. */
export type Ebene = 'gf' | 'geschaeftsbereich' | 'bereich' | 'team' | 'stab';

export interface OE {
  id: string;
  name: string;
  ebene: Ebene;
  parentId: string | null;
  leiterId: string;
}

/** Regelprofil: gesetzliche Sonderregeln für eine Person. */
export type Regelprofil = 'standard' | 'jugend' | 'mutterschutz';

export interface Person {
  id: string;
  vorname: string;
  nachname: string;
  oeId: string;
  standortId: string;
  modellId: string;
  profil: Regelprofil;
  wochenstunden: number;
  /** Arbeitstage als Wochentage, 1 = Montag … 5 = Freitag. */
  arbeitstage: number[];
  urlaubstage: number;
  schwerbehindert: boolean;
  eintritt: ISODate;
  /** Fachliche Rolle Personalabteilung. */
  personal: boolean;
  /** Saldo des Zeitkontos zu Beginn der Aufzeichnung, in Minuten. */
  startsaldo: number;
  /** Resturlaub aus dem Vorjahr (Tage). */
  urlaubsuebertrag: number;
}

export interface Pause {
  von: Minute;
  bis: Minute;
}

export type Erfassungsart = 'stempel' | 'nachtrag' | 'korrektur';

export interface BuchungsVersion {
  am: string; // ISO-Zeitstempel
  von: string; // Person-ID
  grund: string;
  vorher: { beginn: Minute | null; ende: Minute | null; pausen: Pause[] } | null;
}

/** Ein Arbeitstag einer Person. */
export interface Buchung {
  id: string;
  personId: string;
  datum: ISODate;
  beginn: Minute | null;
  ende: Minute | null;
  pausen: Pause[];
  /** laufende Pause beim Stempeln */
  pauseSeit?: Minute | null;
  art: Erfassungsart;
  versionen: BuchungsVersion[];
}

export interface Projektzeit {
  id: string;
  personId: string;
  projektId: string;
  datum: ISODate;
  minuten: number;
}

export type Antragsart = 'urlaub' | 'gleittag' | 'sonderurlaub' | 'korrektur';
export type Antragsstatus = 'offen' | 'stufe2' | 'genehmigt' | 'abgelehnt' | 'zurueckgezogen';

export interface Entscheidung {
  stufe: 1 | 2;
  vonId: string;
  inVertretungFuer?: string;
  am: string;
  ergebnis: 'genehmigt' | 'abgelehnt';
  begruendung: string;
}

export interface KorrekturDaten {
  datum: ISODate;
  beginn: Minute | null;
  ende: Minute | null;
  pausen: Pause[];
}

export interface Antrag {
  id: string;
  personId: string;
  art: Antragsart;
  von: ISODate;
  bis: ISODate;
  halbtag?: boolean;
  sonderartId?: string;
  korrektur?: KorrekturDaten;
  begruendung: string;
  status: Antragsstatus;
  gestelltAm: string;
  entscheidungen: Entscheidung[];
}

export interface Krankmeldung {
  id: string;
  personId: string;
  von: ISODate;
  bis: ISODate;
  auVorhanden: boolean;
  gemeldetVon: string;
  kenntnisGenommen: boolean;
}

export type Regel =
  | 'hoechstarbeitszeit'
  | 'pause'
  | 'ruhezeit'
  | 'sonntag'
  | 'feiertag'
  | 'rahmenzeit'
  | 'nachtarbeit'
  | 'durchschnitt'
  | 'kontogrenze'
  | 'unvollstaendig';

export type VerstossStatus = 'offen' | 'abgeschlossen' | 'entfallen';

export interface Verstoss {
  id: string; // personId:datum:regel
  personId: string;
  datum: ISODate;
  regel: Regel;
  detail: string;
  erkanntAm: ISODate;
  status: VerstossStatus;
  stellungnahme?: { vonId: string; am: string; text: string };
}

export interface Projekt {
  id: string;
  name: string;
  kuerzel: string;
  von: ISODate;
  bis: ISODate;
  verantwortlichId: string;
}

export type ZuordnungsStatus = 'aktiv' | 'angefragt' | 'abgelehnt';

/** Geplante Stunden einer Person auf einem Projekt in einer Kalenderwoche. */
export interface Planung {
  id: string;
  projektId: string;
  personId: string;
  /** Montag der Woche */
  woche: ISODate;
  stunden: number;
  status: ZuordnungsStatus;
  angefragtVon?: string;
}

export interface Stellvertretung {
  id: string;
  fuerId: string;
  vertretungId: string;
  von: ISODate;
  bis: ISODate;
}

export interface Sonderurlaubsart {
  id: string;
  name: string;
  tage: number;
}

/** Parameterkatalog der Betriebsvereinbarung. Neue Regeln = neue Felder. */
export interface ModellParameter {
  rahmenBeginn: Minute;
  rahmenEnde: Minute;
  kernzeit: { von: Minute; bis: Minute } | null;
  kontoMin: number; // Stunden
  kontoMax: number; // Stunden
  kappung: boolean;
  kappungVorwarnung: number; // Stunden
  gleittageProMonat: number;
  ampelKontoGelbUnten: number; // Stunden (negativ)
  ampelKontoGelbOben: number;
  ampelKontoRotUnten: number;
  ampelKontoRotOben: number;
  ampelSchutzGelb: number; // Anzahl Verstöße im Monat
  ampelSchutzRot: number;
  ampelUrlaubGelbProzent: number;
  ampelUrlaubGelbStichtag: string; // MM-DD
  ampelUrlaubRotProzent: number;
  ampelUrlaubRotStichtag: string;
  halbeUrlaubstage: boolean;
  uebertragBis: string; // MM-DD
  korrekturfristTage: number;
  abschlussTag: number;
  erinnerungTag: number;
  eskalationNachArbeitstagen: number;
  automatischerPausenabzug: boolean;
  zweiteStufe: Record<Antragsart, boolean>;
}

export interface ModellVersion {
  gueltigAb: ISODate;
  parameter: ModellParameter;
}

export interface Arbeitszeitmodell {
  id: string;
  name: string;
  beschreibung: string;
  versionen: ModellVersion[];
}

export interface AuditEintrag {
  id: string;
  am: string;
  vonId: string;
  aktion: string;
  objekt: string;
}


export interface Daten {
  version: number;
  erzeugtAm: ISODate;
  /** Beginn der Aufzeichnung; ab hier läuft das Zeitkonto. */
  aufzeichnungAb: ISODate;
  standorte: Standort[];
  oes: OE[];
  personen: Person[];
  modelle: Arbeitszeitmodell[];
  sonderurlaubsarten: Sonderurlaubsart[];
  buchungen: Buchung[];
  projektzeiten: Projektzeit[];
  antraege: Antrag[];
  krankmeldungen: Krankmeldung[];
  verstoesse: Verstoss[];
  projekte: Projekt[];
  planungen: Planung[];
  stellvertretungen: Stellvertretung[];
  audit: AuditEintrag[];
  /** gelesene Benachrichtigungen je Person */
  gelesen: Record<string, string[]>;
}
