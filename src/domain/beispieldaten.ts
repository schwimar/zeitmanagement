// Erfundene Beispielorganisation für den Prototyp. Alle Namen sind fiktiv.
import { feiertagName } from './feiertage';
import { STANDARD_PARAMETER } from './regeln';
import type { Antrag, Arbeitszeitmodell, Buchung, Daten, ISODate, Krankmeldung, OE, Person, Planung, Projekt, Projektzeit, Standort } from './types';
import { addMonate, addTage, montag, monatsanfang, tageZwischen, wochentag } from './zeit';

function zufall(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PERSONAS = [
  { id: 'p-vogt', rolle: 'Mitarbeitende' },
  { id: 'p-berger', rolle: 'Teamleitung' },
  { id: 'p-klein', rolle: 'Bereichsleitung' },
  { id: 'p-reuter', rolle: 'Geschäftsbereichsleitung' },
  { id: 'p-albers', rolle: 'Geschäftsführung' },
  { id: 'p-hahn', rolle: 'Personalabteilung' },
] as const;

const STANDORTE: Standort[] = [
  { id: 's-ffm', name: 'Frankfurt am Main', bundesland: 'HE' },
  { id: 's-fel', name: 'Fellbach', bundesland: 'BW' },
  { id: 's-muc', name: 'München', bundesland: 'BY' },
  { id: 's-ber', name: 'Berlin', bundesland: 'BE' },
];

const OES: OE[] = [
  { id: 'gf', name: 'Geschäftsführung', ebene: 'gf', parentId: null, leiterId: 'p-albers' },
  { id: 'gb1', name: 'Banking-Lösungen', ebene: 'geschaeftsbereich', parentId: 'gf', leiterId: 'p-reuter' },
  { id: 'b1', name: 'Digitale Kanäle', ebene: 'bereich', parentId: 'gb1', leiterId: 'p-klein' },
  { id: 't1', name: 'Online-Banking', ebene: 'team', parentId: 'b1', leiterId: 'p-berger' },
  { id: 't2', name: 'Mobile Apps', ebene: 'team', parentId: 'b1', leiterId: 'p-yilmaz' },
  { id: 'b2', name: 'Zahlungsverkehr', ebene: 'bereich', parentId: 'gb1', leiterId: 'p-hoffmann' },
  { id: 't3', name: 'SEPA & Instant Payments', ebene: 'team', parentId: 'b2', leiterId: 'p-schulz' },
  { id: 't4', name: 'Kartenzahlung', ebene: 'team', parentId: 'b2', leiterId: 'p-wagner' },
  { id: 'gb2', name: 'IT-Services', ebene: 'geschaeftsbereich', parentId: 'gf', leiterId: 'p-neumann' },
  { id: 'b3', name: 'Betrieb & Plattform', ebene: 'bereich', parentId: 'gb2', leiterId: 'p-krueger' },
  { id: 't5', name: 'Cloud-Plattform', ebene: 'team', parentId: 'b3', leiterId: 'p-lange' },
  { id: 't6', name: 'Service Desk', ebene: 'team', parentId: 'b3', leiterId: 'p-weber' },
  { id: 'hr', name: 'Personal', ebene: 'stab', parentId: 'gf', leiterId: 'p-fischer' },
];

type P = [id: string, vorname: string, nachname: string, oe: string, standort: string, extra?: Partial<Person>];

const VZ = { wochenstunden: 39, arbeitstage: [1, 2, 3, 4, 5] };

const PERSONEN: P[] = [
  ['p-albers', 'Katrin', 'Albers', 'gf', 's-ffm'],
  ['p-reuter', 'Thomas', 'Reuter', 'gb1', 's-ffm'],
  ['p-klein', 'Sandra', 'Klein', 'b1', 's-ffm'],
  ['p-berger', 'Jonas', 'Berger', 't1', 's-ffm'],
  ['p-vogt', 'Lena', 'Vogt', 't1', 's-ffm'],
  ['p-schmidt', 'Max', 'Schmidt', 't1', 's-ffm'],
  ['p-demir', 'Aylin', 'Demir', 't1', 's-ffm', { wochenstunden: 30, arbeitstage: [1, 2, 3, 4], modellId: 'm-tz' }],
  ['p-becker', 'Tim', 'Becker', 't1', 's-ffm', { profil: 'jugend', modellId: 'm-azubi', urlaubstage: 30 }],
  ['p-richter', 'Sophie', 'Richter', 't1', 's-ffm'],
  ['p-yilmaz', 'Murat', 'Yilmaz', 't2', 's-ber'],
  ['p-hartmann', 'Clara', 'Hartmann', 't2', 's-ber'],
  ['p-braun', 'Felix', 'Braun', 't2', 's-ber'],
  ['p-zimmermann', 'Nina', 'Zimmermann', 't2', 's-ber'],
  ['p-hoffmann', 'Markus', 'Hoffmann', 'b2', 's-fel'],
  ['p-schulz', 'Julia', 'Schulz', 't3', 's-fel'],
  ['p-koch', 'David', 'Koch', 't3', 's-fel'],
  ['p-schaefer', 'Laura', 'Schäfer', 't3', 's-fel', { schwerbehindert: true }],
  ['p-bauer', 'Paul', 'Bauer', 't3', 's-fel'],
  ['p-wagner', 'Stefan', 'Wagner', 't4', 's-fel'],
  ['p-wolf', 'Hannah', 'Wolf', 't4', 's-fel'],
  ['p-schroeder', 'Lukas', 'Schröder', 't4', 's-fel'],
  ['p-krause', 'Miriam', 'Krause', 't4', 's-fel'],
  ['p-neumann', 'Andreas', 'Neumann', 'gb2', 's-muc'],
  ['p-krueger', 'Eva', 'Krüger', 'b3', 's-muc'],
  ['p-lange', 'Daniel', 'Lange', 't5', 's-muc'],
  ['p-peters', 'Jan', 'Peters', 't5', 's-muc'],
  ['p-graf', 'Marie', 'Graf', 't5', 's-muc', { profil: 'mutterschutz' }],
  ['p-frank', 'Simon', 'Frank', 't5', 's-muc'],
  ['p-busch', 'Leonie', 'Busch', 't5', 's-muc'],
  ['p-weber', 'Kerstin', 'Weber', 't6', 's-muc'],
  ['p-roth', 'Tobias', 'Roth', 't6', 's-muc'],
  ['p-lorenz', 'Anna', 'Lorenz', 't6', 's-muc', { wochenstunden: 20, modellId: 'm-tz' }],
  ['p-haas', 'Erik', 'Haas', 't6', 's-muc'],
  ['p-fischer', 'Michael', 'Fischer', 'hr', 's-ffm', { personal: true }],
  ['p-hahn', 'Petra', 'Hahn', 'hr', 's-ffm', { personal: true }],
  ['p-kuhn', 'Sabine', 'Kuhn', 'hr', 's-ffm', { personal: true }],
];

/** Tendenz der täglichen Mehr-/Minderarbeit in Minuten, um unterschiedliche Kontostände zu erzeugen. */
const TENDENZ: Record<string, number> = { 'p-schmidt': 9, 'p-braun': -6, 'p-vogt': 3, 'p-koch': 7, 'p-peters': -4, 'p-berger': 5 };

function modelle(ab: ISODate): Arbeitszeitmodell[] {
  return [
    { id: 'm-vz', name: 'Gleitzeit Vollzeit', beschreibung: 'Standardmodell der Betriebsvereinbarung', versionen: [{ gueltigAb: ab, parameter: { ...STANDARD_PARAMETER } }] },
    {
      id: 'm-tz',
      name: 'Gleitzeit Teilzeit',
      beschreibung: 'Kontogrenzen anteilig verringert',
      versionen: [{ gueltigAb: ab, parameter: { ...STANDARD_PARAMETER, kontoMin: -15, kontoMax: 30, kappungVorwarnung: 26, ampelKontoGelbOben: 15, ampelKontoRotOben: 22 } }],
    },
    {
      id: 'm-azubi',
      name: 'Ausbildung',
      beschreibung: 'Feste Lernzeiten, enge Kontogrenzen',
      versionen: [
        {
          gueltigAb: ab,
          parameter: {
            ...STANDARD_PARAMETER,
            rahmenBeginn: 7 * 60,
            rahmenEnde: 18 * 60,
            kontoMin: -5,
            kontoMax: 10,
            kappungVorwarnung: 8,
            gleittageProMonat: 1,
            ampelKontoGelbUnten: -3,
            ampelKontoGelbOben: 5,
            ampelKontoRotUnten: -5,
            ampelKontoRotOben: 8,
          },
        },
      ],
    },
  ];
}

export function erzeugeBeispieldaten(heute: ISODate): Daten {
  const r = zufall(20261202);
  const aufzeichnungAb = addMonate(monatsanfang(heute), -12);
  const personen: Person[] = PERSONEN.map(([id, vorname, nachname, oeId, standortId, extra], i) => ({
    id,
    vorname,
    nachname,
    oeId,
    standortId,
    modellId: 'm-vz',
    profil: 'standard',
    ...VZ,
    urlaubstage: 30,
    schwerbehindert: false,
    eintritt: id === 'p-becker' ? addMonate(aufzeichnungAb, 9) : '2019-01-01',
    personal: false,
    startsaldo: Math.round((r() * 14 - 3) * 60) + (i % 3) * 30,
    urlaubsuebertrag: 0,
    ...extra,
  }));
  const land = (p: Person) => STANDORTE.find((s) => s.id === p.standortId)!.bundesland;
  const arbeitstag = (p: Person, t: ISODate) => p.arbeitstage.includes(wochentag(t)) && !feiertagName(t, land(p)) && t >= p.eintritt;

  let nr = 0;
  const id = (pre: string) => `${pre}-${++nr}`;
  const zeitstempel = (t: ISODate, h = 9) => `${t}T${String(h).padStart(2, '0')}:00:00.000Z`;

  // ---------- Abwesenheiten ----------
  const antraege: Antrag[] = [];
  const krank: Krankmeldung[] = [];
  const genehmigt = (p: Person, art: Antrag['art'], von: ISODate, bis: ISODate, extra: Partial<Antrag> = {}) => {
    antraege.push({
      id: id('a'),
      personId: p.id,
      art,
      von,
      bis,
      begruendung: '',
      status: 'genehmigt',
      gestelltAm: zeitstempel(addTage(von, -30)),
      entscheidungen: [{ stufe: 1, vonId: 'system', am: zeitstempel(addTage(von, -28)), ergebnis: 'genehmigt', begruendung: '' }],
      ...extra,
    });
  };
  const offen = (pid: string, art: Antrag['art'], von: ISODate, bis: ISODate, extra: Partial<Antrag> = {}) => {
    antraege.push({ id: id('a'), personId: pid, art, von, bis, begruendung: '', status: 'offen', gestelltAm: zeitstempel(addTage(heute, -2), 10), entscheidungen: [], ...extra });
  };
  const mo = montag(heute);
  personen.forEach((p, i) => {
    const woche = (start: ISODate, tage = 5) => [start, addTage(start, tage - 1)] as const;
    const urlaub = (start: ISODate, tage: number) => {
      const [a, b] = woche(start, tage);
      if (b < heute && a >= p.eintritt && a >= aufzeichnungAb) genehmigt(p, 'urlaub', a, b);
    };
    urlaub(addTage(mo, -147 - 7 * (i % 8)), 12); // Sommer, zwei Wochen
    urlaub(addTage(mo, -238 - 7 * (i % 5)), 5);
    urlaub(addTage(mo, -63 - 7 * (i % 4)), 3);
    if (i % 4 !== 0) urlaub(addTage(mo, -98 - 7 * (i % 3)), 5);
    if (i % 3 === 0 && p.id !== 'p-vogt') {
      const s = addTage(mo, 14 + 7 * (i % 6));
      genehmigt(p, 'urlaub', s, addTage(s, 4));
    }
    if (i % 5 === 1) {
      const s = addTage(mo, -21 - (i % 3));
      if (wochentag(s) <= 5) genehmigt(p, 'gleittag', s, s);
    }
    // kurze Krankheiten
    if (i % 4 === 2) {
      const s = addTage(mo, -50 - 7 * (i % 6));
      krank.push({ id: id('k'), personId: p.id, von: s, bis: addTage(s, 2), auVorhanden: false, gemeldetVon: p.id, kenntnisGenommen: true });
    }
    if (i % 7 === 3) {
      const s = addTage(mo, -180 - 7 * (i % 4));
      krank.push({ id: id('k'), personId: p.id, von: s, bis: addTage(s, 4), auVorhanden: true, gemeldetVon: p.id, kenntnisGenommen: true });
    }
  });
  const P = (pid: string) => personen.find((p) => p.id === pid)!;
  // lange Erkrankung → BEM-Hinweis für die Personalabteilung
  krank.push({ id: id('k'), personId: 'p-haas', von: addTage(mo, -84), bis: addTage(mo, -33), auVorhanden: true, gemeldetVon: 'p-weber', kenntnisGenommen: true });
  // aktuelle Krankmeldung, noch nicht zur Kenntnis genommen
  krank.push({ id: id('k'), personId: 'p-zimmermann', von: addTage(heute, -1), bis: addTage(heute, 2), auVorhanden: false, gemeldetVon: 'p-zimmermann', kenntnisGenommen: false });

  // Stellvertretung: Jonas Berger vertritt Murat Yilmaz, der gerade Urlaub hat
  genehmigt(P('p-yilmaz'), 'urlaub', addTage(mo, -3 + 0), addTage(mo, 4));
  // Weihnachtsurlaube
  const jahr = heute.slice(0, 4);
  personen.forEach((p, i) => {
    if (i % 2 === 0 && i % 3 !== 0 && heute < `${jahr}-12-20` && heute >= `${jahr}-10-01` && p.id !== 'p-richter') genehmigt(p, 'urlaub', `${jahr}-12-28`, `${jahr}-12-30`);
  });

  // Offene Anträge für die Demo
  const nm = addMonate(heute, 1);
  const mN = montag(addTage(nm, 7));
  offen('p-vogt', 'urlaub', addTage(mo, 14), addTage(mo, 18), { begruendung: 'Familienbesuch' });
  offen('p-schmidt', 'gleittag', addTage(mo, 16), addTage(mo, 16));
  offen('p-richter', 'urlaub', `${jahr}-12-21`, `${jahr}-12-23`);
  offen('p-hartmann', 'urlaub', addTage(mo, 21), addTage(mo, 25));
  offen('p-berger', 'urlaub', addTage(mN, 14), addTage(mN, 18));
  offen('p-klein', 'sonderurlaub', addTage(mo, 10), addTage(mo, 10), { sonderartId: 'su-umzug', begruendung: 'Umzug innerhalb Frankfurts' });
  offen('p-reuter', 'urlaub', addTage(mN, 7), addTage(mN, 11));
  offen('p-albers', 'urlaub', addTage(mN, 21), addTage(mN, 25));
  offen('p-koch', 'urlaub', addTage(mo, 28), addTage(mo, 32));
  // Ein Korrekturantrag (Frist abgelaufen) von Aylin Demir
  const korrTag = (() => {
    let t = addTage(heute, -10);
    while (!arbeitstag(P('p-demir'), t)) t = addTage(t, -1);
    return t;
  })();

  // ---------- Buchungen ----------
  const buchungen: Buchung[] = [];
  const projektzeiten: Projektzeit[] = [];
  const abwesend = (pid: string, t: ISODate) =>
    antraege.some((a) => a.personId === pid && a.art !== 'korrektur' && a.status === 'genehmigt' && a.von <= t && t <= a.bis) ||
    krank.some((k) => k.personId === pid && k.von <= t && t <= k.bis);
  const sonder = new Map<string, Partial<Buchung>>();
  // Verstöße im laufenden Monat und davor
  const m = (h: number, mi = 0) => h * 60 + mi;
  const aktuellerMonatTag = (n: number) => {
    // n-ter vergangener Arbeitstag (Mo–Fr) vor heute
    let t = heute;
    let k = 0;
    while (k < n) {
      t = addTage(t, -1);
      if (wochentag(t) <= 5) k++;
    }
    return t;
  };
  const setzeAm = (pid: string, t: ISODate, beginn: number, ende: number, pausen: [number, number][] = [[720, 750]]) =>
    sonder.set(`${pid}|${t}`, { beginn, ende, pausen: pausen.map(([von, bis]) => ({ von, bis })) });
  setzeAm('p-schmidt', aktuellerMonatTag(2), m(7, 15), m(18, 45), [[720, 750]]); // > 10 h
  setzeAm('p-schmidt', aktuellerMonatTag(4), m(8), m(21, 50), [[720, 760]]); // > 10 h + Rahmenzeit
  setzeAm('p-schmidt', aktuellerMonatTag(3), m(7, 30), m(16, 30)); // Ruhezeit nach 21:50 → 9:40 h
  setzeAm('p-vogt', aktuellerMonatTag(1), m(7, 50), m(14, 30), []); // Pause fehlt
  setzeAm('p-koch', aktuellerMonatTag(6), m(7), m(17, 40), [[720, 735]]); // > 10 h, Pause zu kurz
  setzeAm('p-becker', aktuellerMonatTag(5), m(7, 30), m(16, 30), [[720, 750]]); // Jugendlicher: > 8 h, Pause < 60
  setzeAm('p-graf', aktuellerMonatTag(3), m(9), m(20, 30), [[720, 765]]); // Mutterschutz: Nachtruhe, > 8,5 h
  setzeAm('p-peters', aktuellerMonatTag(12), m(8), m(19, 15), [[720, 750]]);
  setzeAm('p-roth', aktuellerMonatTag(18), m(6, 30), m(17, 30), [[720, 750]]);
  setzeAm('p-wolf', aktuellerMonatTag(25), m(8), m(15, 10), []);
  setzeAm('p-lange', aktuellerMonatTag(30), m(8), m(19), [[720, 750]]);
  setzeAm('p-hartmann', aktuellerMonatTag(40), m(9), m(23, 15), [[720, 750], [1080, 1110]]);
  setzeAm('p-hartmann', aktuellerMonatTag(39), m(7, 30), m(16)); // Ruhezeit
  // Sonntagsarbeit (Release-Wochenende)
  const sonntag = addTage(montag(heute), -22);
  const sonntagsarbeit = ['p-frank', 'p-peters'];

  personen.forEach((p) => {
    const tend = TENDENZ[p.id] ?? Math.round(r() * 8 - 3);
    for (let t = aufzeichnungAb; t < heute; t = addTage(t, 1)) {
      const s = sonder.get(`${p.id}|${t}`);
      const istSonntagseinsatz = t === sonntag && sonntagsarbeit.includes(p.id);
      if (!s && !istSonntagseinsatz && (!arbeitstag(p, t) || abwesend(p.id, t))) continue;
      if (t < p.eintritt) continue;
      if (istSonntagseinsatz) {
        buchungen.push({ id: id('b'), personId: p.id, datum: t, beginn: m(10), ende: m(14), pausen: [], art: 'nachtrag', versionen: [] });
        continue;
      }
      if (s) {
        buchungen.push({ id: id('b'), personId: p.id, datum: t, beginn: s.beginn!, ende: s.ende!, pausen: s.pausen!, art: 'stempel', versionen: [] });
        continue;
      }
      const soll = Math.round((p.wochenstunden * 60) / p.arbeitstage.length);
      const start = m(7, 15) + Math.round(r() * 90);
      const pause = p.profil === 'jugend' ? 60 : soll > 360 ? 30 + Math.round(r() * 3) * 10 : 0;
      const netto = Math.min(soll + tend + Math.round(r() * 40 - 20), p.profil === 'standard' ? 600 : 470);
      const pStart = m(11, 45) + Math.round(r() * 45);
      buchungen.push({
        id: id('b'),
        personId: p.id,
        datum: t,
        beginn: start,
        ende: start + netto + pause,
        pausen: pause ? [{ von: pStart, bis: pStart + pause }] : [],
        art: r() < 0.9 ? 'stempel' : 'nachtrag',
        versionen: [],
      });
    }
    // laufender Tag: einige haben schon gestempelt
    if (arbeitstag(p, heute) && !abwesend(p.id, heute) && !['p-vogt', 'p-berger', 'p-klein', 'p-reuter', 'p-albers', 'p-hahn'].includes(p.id) && r() < 0.7) {
      buchungen.push({ id: id('b'), personId: p.id, datum: heute, beginn: m(7, 30) + Math.round(r() * 60), ende: null, pausen: [], art: 'stempel', versionen: [] });
    }
  });
  // unvollständiger Tag
  const roth3 = aktuellerMonatTag(3);
  const rb = buchungen.find((b) => b.personId === 'p-roth' && b.datum === roth3);
  if (rb) rb.ende = null;

  offen('p-demir', 'korrektur', korrTag, korrTag, {
    begruendung: 'Mittagspause vergessen auszustempeln, war 12:00–12:45.',
    korrektur: (() => {
      const b = buchungen.find((x) => x.personId === 'p-demir' && x.datum === korrTag)!;
      return { datum: korrTag, beginn: b.beginn, ende: b.ende, pausen: [{ von: m(12), bis: m(12, 45) }] };
    })(),
  });

  // ---------- Projekte und Planung ----------
  const projekte: Projekt[] = [
    { id: 'prj-app', name: 'Banking-App 5.0', kuerzel: 'APP5', von: addTage(mo, -120), bis: addTage(mo, 180), verantwortlichId: 'p-klein' },
    { id: 'prj-ip', name: 'Instant Payments 2027', kuerzel: 'IP27', von: addTage(mo, -90), bis: addTage(mo, 240), verantwortlichId: 'p-hoffmann' },
    { id: 'prj-cloud', name: 'Cloud-Migration Kernbanksysteme', kuerzel: 'CLM', von: addTage(mo, -200), bis: addTage(mo, 120), verantwortlichId: 'p-krueger' },
    { id: 'prj-portal', name: 'Mitarbeiterportal', kuerzel: 'MAP', von: addTage(mo, -60), bis: addTage(mo, 90), verantwortlichId: 'p-lange' },
  ];
  const zuordnung: [string, string, number][] = [
    ['prj-app', 'p-vogt', 24],
    ['prj-app', 'p-schmidt', 24],
    ['prj-app', 'p-hartmann', 30],
    ['prj-app', 'p-braun', 20],
    ['prj-app', 'p-berger', 8],
    ['prj-ip', 'p-koch', 30],
    ['prj-ip', 'p-schaefer', 24],
    ['prj-ip', 'p-bauer', 16],
    ['prj-ip', 'p-wolf', 12],
    ['prj-ip', 'p-schmidt', 16],
    ['prj-cloud', 'p-peters', 32],
    ['prj-cloud', 'p-frank', 24],
    ['prj-cloud', 'p-busch', 20],
    ['prj-cloud', 'p-roth', 10],
    ['prj-portal', 'p-graf', 20],
    ['prj-portal', 'p-demir', 16],
    ['prj-portal', 'p-becker', 8],
  ];
  const planungen: Planung[] = [];
  for (let w = -8; w <= 12; w++) {
    const woche = addTage(mo, 7 * w);
    for (const [prj, pid, h] of zuordnung) {
      const schwank = w > 4 ? Math.round(r() * 2) * 4 - 4 : 0;
      planungen.push({ id: id('pl'), projektId: prj, personId: pid, woche, stunden: Math.max(0, h + schwank), status: 'aktiv' });
    }
  }
  // Anfrage über Bereichsgrenzen: Markus Hoffmann fragt Sophie Richter an
  for (let w = 2; w <= 10; w++) planungen.push({ id: id('pl'), projektId: 'prj-ip', personId: 'p-richter', woche: addTage(mo, 7 * w), stunden: 12, status: 'angefragt', angefragtVon: 'p-hoffmann' });

  // Projektzeiten der letzten 8 Wochen
  const bmap = new Map(buchungen.map((b) => [`${b.personId}|${b.datum}`, b]));
  for (const t of tageZwischen(addTage(mo, -56), addTage(heute, -1))) {
    for (const [prj, pid, h] of zuordnung) {
      const b = bmap.get(`${pid}|${t}`);
      if (!b || b.ende === null || b.beginn === null) continue;
      if (r() < 0.25) continue;
      const netto = b.ende - b.beginn - b.pausen.reduce((s, x) => s + x.bis - x.von, 0);
      const anteil = h / 39;
      const min = Math.round((netto * anteil * (0.8 + r() * 0.3)) / 15) * 15;
      if (min > 0) projektzeiten.push({ id: id('pz'), personId: pid, projektId: prj, datum: t, minuten: Math.min(min, netto) });
    }
  }
  // Summe je Tag darf die Arbeitszeit nicht übersteigen
  const proTag = new Map<string, Projektzeit[]>();
  for (const z of projektzeiten) {
    const k = `${z.personId}|${z.datum}`;
    proTag.set(k, [...(proTag.get(k) ?? []), z]);
  }
  for (const [k, l] of proTag) {
    const b = bmap.get(k)!;
    const netto = b.ende! - b.beginn! - b.pausen.reduce((s, x) => s + x.bis - x.von, 0);
    let summe = l.reduce((s, z) => s + z.minuten, 0);
    for (const z of l) {
      if (summe <= netto) break;
      const weg = Math.min(z.minuten, summe - netto);
      z.minuten -= weg;
      summe -= weg;
    }
  }

  return {
    version: 1,
    erzeugtAm: heute,
    aufzeichnungAb,
    standorte: STANDORTE,
    oes: OES,
    personen,
    modelle: modelle(aufzeichnungAb),
    sonderurlaubsarten: [
      { id: 'su-hochzeit', name: 'Eigene Hochzeit', tage: 1 },
      { id: 'su-geburt', name: 'Geburt eines Kindes', tage: 1 },
      { id: 'su-umzug', name: 'Umzug', tage: 1 },
      { id: 'su-todesfall', name: 'Todesfall in der Familie', tage: 2 },
    ],
    buchungen,
    projektzeiten: projektzeiten.filter((z) => z.minuten > 0),
    antraege,
    krankmeldungen: krank,
    verstoesse: [],
    projekte,
    planungen,
    stellvertretungen: [
      { id: 'sv-1', fuerId: 'p-yilmaz', vertretungId: 'p-berger', von: addTage(mo, -3), bis: addTage(mo, 4) },
      { id: 'sv-2', fuerId: 'p-berger', vertretungId: 'p-yilmaz', von: addTage(mN, 14), bis: addTage(mN, 18) },
    ],
    audit: [
      { id: 'au-1', am: zeitstempel(aufzeichnungAb, 8), vonId: 'p-fischer', aktion: 'Arbeitszeitmodelle angelegt', objekt: 'Gleitzeit Vollzeit, Gleitzeit Teilzeit, Ausbildung' },
      { id: 'au-2', am: zeitstempel(addMonate(aufzeichnungAb, 9), 8), vonId: 'p-hahn', aktion: 'Regelprofil zugewiesen', objekt: 'Tim Becker: Jugendliche' },
      { id: 'au-3', am: zeitstempel(addTage(heute, -60), 8), vonId: 'p-hahn', aktion: 'Regelprofil zugewiesen', objekt: 'Marie Graf: Mutterschutz' },
    ],
    gelesen: {},
  };
}
