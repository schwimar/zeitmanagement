import { describe, expect, it } from 'vitest';
import { erzeugeBeispieldaten } from './beispieldaten';
import { feiertage, ostersonntag } from './feiertage';
import { ampelKonto, jahresanspruch, konto, urlaubskonto } from './konto';
import { fuehrungskraft, unterstellte, vorgesetztenkette } from './organisation';
import { GRENZEN, pruefeTag, STANDARD_PARAMETER, werteTagAus } from './regeln';
import type { Buchung } from './types';
import { synchronisiereVerstoesse, zustaendigkeit } from './verstoesse';
import { entscheidungsrecht, korrekturrecht, naechsterStatus, pruefeAntrag } from './workflow';

const b = (beginn: number, ende: number, pausen: [number, number][] = []): Buchung => ({
  id: 'x',
  personId: 'p',
  datum: '2026-11-10',
  beginn,
  ende,
  pausen: pausen.map(([von, bis]) => ({ von, bis })),
  art: 'stempel',
  versionen: [],
});
const h = (x: number, m = 0) => x * 60 + m;

describe('Feiertage', () => {
  it('berechnet Ostern', () => {
    expect(ostersonntag(2026)).toBe('2026-04-05');
    expect(ostersonntag(2027)).toBe('2027-03-28');
  });
  it('unterscheidet Bundesländer', () => {
    const be = feiertage(2026, 'BE').map((f) => f.name);
    const by = feiertage(2026, 'BY').map((f) => f.name);
    expect(be).toContain('Internationaler Frauentag');
    expect(by).toContain('Fronleichnam');
    expect(by).toContain('Mariä Himmelfahrt');
    expect(be).not.toContain('Fronleichnam');
  });
});

describe('Pausen und Höchstarbeitszeit (ArbZG §§3, 4)', () => {
  const g = GRENZEN.standard;
  it('zieht fehlende Pause gekappt ab', () => {
    // 6:30 h ohne Pause: Pflicht 30 min, Abzug nur bis 6:00 h
    const a = werteTagAus(b(h(8), h(14, 30)), g, STANDARD_PARAMETER);
    expect(a.pflichtpause).toBe(30);
    expect(a.abzug).toBe(30);
    expect(a.netto).toBe(360);
    const a2 = werteTagAus(b(h(8), h(14, 10)), g, STANDARD_PARAMETER);
    expect(a2.abzug).toBe(10);
    expect(a2.netto).toBe(360);
  });
  it('zählt nur Pausenblöcke ab 15 Minuten', () => {
    const a = werteTagAus(b(h(8), h(17), [[h(12), h(12, 10)], [h(13), h(13, 30)]]), g, STANDARD_PARAMETER);
    expect(a.pauseAnrechenbar).toBe(30);
  });
  it('meldet über 10 Stunden und fehlende Pause', () => {
    const f = pruefeTag({ buchung: b(h(7), h(18, 30), [[h(12), h(12, 30)]]), vortag: undefined, grenzen: g, parameter: STANDARD_PARAMETER, wochentag: 2, feiertag: undefined, istVergangen: true });
    expect(f.map((x) => x.regel)).toEqual(['hoechstarbeitszeit', 'pause']);
  });
  it('meldet Ruhezeit unter 11 Stunden', () => {
    const f = pruefeTag({ buchung: b(h(7), h(15), [[h(12), h(12, 30)]]), vortag: b(h(10), h(21, 30), [[h(12), h(13)]]), grenzen: g, parameter: STANDARD_PARAMETER, wochentag: 2, feiertag: undefined, istVergangen: true });
    expect(f.map((x) => x.regel)).toContain('ruhezeit');
  });
  it('wendet Jugendarbeitsschutz an', () => {
    const f = pruefeTag({ buchung: b(h(7, 30), h(16, 30), [[h(12), h(12, 30)]]), vortag: undefined, grenzen: GRENZEN.jugend, parameter: STANDARD_PARAMETER, wochentag: 2, feiertag: undefined, istVergangen: true });
    expect(f.map((x) => x.regel)).toEqual(['hoechstarbeitszeit', 'pause']);
  });
});

describe('Konto und Ampeln', () => {
  it('Ampel Zeitkonto nach Schwellen', () => {
    expect(ampelKonto(5 * 60, STANDARD_PARAMETER)).toBe('gruen');
    expect(ampelKonto(25 * 60, STANDARD_PARAMETER)).toBe('gelb');
    expect(ampelKonto(31 * 60, STANDARD_PARAMETER)).toBe('rot');
    expect(ampelKonto(-15 * 60, STANDARD_PARAMETER)).toBe('gelb');
  });
  it('Urlaubsanspruch anteilig', () => {
    const d = erzeugeBeispieldaten('2026-12-02');
    const demir = d.personen.find((p) => p.id === 'p-demir')!;
    expect(jahresanspruch(demir, 2026)).toBe(24);
    const schaefer = d.personen.find((p) => p.id === 'p-schaefer')!;
    expect(jahresanspruch(schaefer, 2026)).toBe(35);
  });
});

describe('Beispieldaten', () => {
  const heute = '2026-12-02';
  const d = erzeugeBeispieldaten(heute);
  d.verstoesse = synchronisiereVerstoesse(d, heute);
  it('bildet die Hierarchie ab', () => {
    expect(fuehrungskraft(d, 'p-vogt')?.id).toBe('p-berger');
    expect(fuehrungskraft(d, 'p-berger')?.id).toBe('p-klein');
    expect(vorgesetztenkette(d, 'p-vogt').map((p) => p.id)).toEqual(['p-berger', 'p-klein', 'p-reuter', 'p-albers']);
    expect(fuehrungskraft(d, 'p-albers')).toBeUndefined();
    expect(unterstellte(d, 'p-klein').length).toBe(10);
  });
  it('erkennt Verstöße', () => {
    const regeln = new Set(d.verstoesse.map((v) => v.regel));
    for (const r of ['hoechstarbeitszeit', 'pause', 'ruhezeit', 'sonntag', 'nachtarbeit', 'unvollstaendig']) expect(regeln).toContain(r);
  });
  it('eskaliert nach 5 Arbeitstagen', () => {
    const v = d.verstoesse.find((x) => x.personId === 'p-vogt')!;
    expect(zustaendigkeit(d, { ...v, erkanntAm: '2026-12-01' }, heute).zustaendig?.id).toBe('p-berger');
    expect(zustaendigkeit(d, { ...v, erkanntAm: '2026-11-20' }, heute).zustaendig?.id).toBe('p-klein');
  });
  it('Konto ist berechenbar und plausibel', () => {
    for (const p of d.personen) {
      const k = konto(d, p.id, heute);
      expect(Math.abs(k.saldo)).toBeLessThan(80 * 60);
    }
    const u = urlaubskonto(d, d.personen.find((p) => p.id === 'p-vogt')!, 2026, heute);
    expect(u.anspruch).toBe(30);
    expect(u.rest).toBeGreaterThanOrEqual(0);
  });
  it('Genehmigungsrechte inklusive Vertretung', () => {
    const a = d.antraege.find((x) => x.personId === 'p-hartmann' && x.status === 'offen')!;
    expect(entscheidungsrecht(d, 'p-berger', a, heute)).toEqual({ darf: true, inVertretungFuer: 'p-yilmaz' });
    const eigen = d.antraege.find((x) => x.personId === 'p-berger' && x.status === 'offen')!;
    expect(entscheidungsrecht(d, 'p-berger', eigen, heute).darf).toBe(false);
    expect(entscheidungsrecht(d, 'p-klein', eigen, heute).darf).toBe(true);
    const gf = d.antraege.find((x) => x.personId === 'p-albers' && x.status === 'offen')!;
    expect(entscheidungsrecht(d, 'p-hahn', gf, heute).darf).toBe(true);
  });
  it('zweite Stufe, wenn konfiguriert', () => {
    const a = d.antraege.find((x) => x.personId === 'p-vogt' && x.status === 'offen')!;
    expect(naechsterStatus(d, a, 'genehmigt', heute)).toBe('genehmigt');
    d.modelle[0].versionen[0].parameter = { ...STANDARD_PARAMETER, zweiteStufe: { ...STANDARD_PARAMETER.zweiteStufe, urlaub: true } };
    expect(naechsterStatus(d, a, 'genehmigt', heute)).toBe('stufe2');
    d.modelle[0].versionen[0].parameter = { ...STANDARD_PARAMETER };
  });
  it('Korrekturrechte nach Frist und Monatsabschluss', () => {
    const p = d.personen.find((x) => x.id === 'p-vogt')!;
    expect(korrekturrecht(d, p, '2026-11-28', heute)).toBe('selbst');
    expect(korrekturrecht(d, p, '2026-11-20', heute)).toBe('antrag');
    expect(korrekturrecht(d, p, '2026-10-20', heute)).toBe('personal');
  });
  it('lehnt zu viele Gleittage ab', () => {
    const r = pruefeAntrag(d, { personId: 'p-vogt', art: 'gleittag', von: '2026-12-07', bis: '2026-12-09', begruendung: '' }, heute);
    expect(r.fehler.join(' ')).toMatch(/Gleittage/);
  });
});
