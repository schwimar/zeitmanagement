import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { erzeugeBeispieldaten, PERSONAS } from '../domain/beispieldaten';
import { konto, parameterFuer } from '../domain/konto';
import { fuehrungskraft, name, person } from '../domain/organisation';
import { REGEL_INFO } from '../domain/regeln';
import type { Antrag, Daten, ISODate, Minute, ModellParameter, Pause, Person, Planung, Projekt } from '../domain/types';
import { synchronisiereVerstoesse, zustaendigkeit } from '../domain/verstoesse';
import { ART_NAME, entscheidungsrecht, korrekturrecht, naechsterStatus } from '../domain/workflow';
import { addTage, fmtDatum, fmtDauer, heute as heuteFn, jetztMinute } from '../domain/zeit';

const SCHLUESSEL = 'zeitmanagement-prototyp-v1';

interface Gespeichert {
  daten: Daten;
  geaendert: boolean;
  nutzerId: string;
}

function laden(heute: ISODate): Gespeichert {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) {
      const g = JSON.parse(roh) as Gespeichert;
      // Unveränderte Demo-Daten eines Vortags werden neu erzeugt, damit sie bis heute reichen.
      if (g.daten?.version === 1 && (g.geaendert || g.daten.erzeugtAm === heute)) return g;
    }
  } catch {
    /* Speicher nicht verfügbar – Prototyp läuft trotzdem */
  }
  return { daten: neu(heute), geaendert: false, nutzerId: PERSONAS[0].id };
}

function neu(heute: ISODate): Daten {
  const d = erzeugeBeispieldaten(heute);
  d.verstoesse = synchronisiereVerstoesse(d, heute);
  return d;
}

let auditNr = 0;
const uid = (pre: string) => `${pre}-${Date.now().toString(36)}-${(++auditNr).toString(36)}`;

export interface Toast {
  id: number;
  text: string;
  art: 'success' | 'info' | 'danger';
}

export interface Benachrichtigung {
  id: string;
  text: string;
  ziel: string;
  gelesen: boolean;
}

interface Store {
  daten: Daten;
  heute: ISODate;
  nutzer: Person;
  setNutzer: (id: string) => void;
  toasts: Toast[];
  melde: (text: string, art?: Toast['art']) => void;
  zuruecksetzen: () => void;
  aktionen: ReturnType<typeof erzeugeAktionen>;
  benachrichtigungen: Benachrichtigung[];
  alleGelesen: () => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider fehlt');
  return s;
}

type Aendere = (beschreibung: { aktion: string; objekt: string } | null, fn: (d: Daten) => void, syncPersonId?: string | null) => void;

function erzeugeAktionen(aendere: Aendere, nutzerId: string, heute: ISODate, melde: (t: string, a?: Toast['art']) => void) {
  const buchungFinden = (d: Daten, pid: string, datum: ISODate) => d.buchungen.find((b) => b.personId === pid && b.datum === datum);

  return {
    stempeln(art: 'kommen' | 'pause' | 'pauseEnde' | 'gehen') {
      const jetzt: Minute = jetztMinute();
      aendere(
        null,
        (d) => {
          let b = buchungFinden(d, nutzerId, heute);
          if (art === 'kommen') {
            if (b) {
              b.beginn = jetzt;
              b.ende = null;
            } else {
              b = { id: uid('b'), personId: nutzerId, datum: heute, beginn: jetzt, ende: null, pausen: [], art: 'stempel', versionen: [] };
              d.buchungen.push(b);
            }
            return;
          }
          if (!b) return;
          if (art === 'pause') b.pauseSeit = jetzt;
          if (art === 'pauseEnde' && b.pauseSeit != null) {
            if (jetzt > b.pauseSeit) b.pausen.push({ von: b.pauseSeit, bis: jetzt });
            b.pauseSeit = null;
          }
          if (art === 'gehen') {
            if (b.pauseSeit != null) {
              if (jetzt > b.pauseSeit) b.pausen.push({ von: b.pauseSeit, bis: jetzt });
              b.pauseSeit = null;
            }
            b.ende = Math.max(jetzt, (b.beginn ?? jetzt) + 1);
          }
        },
        nutzerId,
      );
      const texte = { kommen: 'Kommen gebucht', pause: 'Pause begonnen', pauseEnde: 'Pause beendet', gehen: 'Gehen gebucht' };
      melde(`${texte[art]} um ${String(Math.floor(jetzt / 60)).padStart(2, '0')}:${String(jetzt % 60).padStart(2, '0')} Uhr.`, 'success');
    },

    /** Direkte Änderung eines Tages (eigene Frist oder Personalabteilung). */
    tagSpeichern(personId: string, datum: ISODate, beginn: Minute | null, ende: Minute | null, pausen: Pause[], grund: string) {
      aendere(
        personId === nutzerId ? null : { aktion: 'Buchung korrigiert', objekt: `${datum} · ${personId}` },
        (d) => {
          let b = buchungFinden(d, personId, datum);
          const am = new Date().toISOString();
          if (!b) {
            b = { id: uid('b'), personId, datum, beginn, ende, pausen, art: 'nachtrag', versionen: [{ am, von: nutzerId, grund: grund || 'Nachtrag', vorher: null }] };
            d.buchungen.push(b);
          } else {
            b.versionen.push({ am, von: nutzerId, grund: grund || 'Korrektur', vorher: { beginn: b.beginn, ende: b.ende, pausen: b.pausen } });
            b.beginn = beginn;
            b.ende = ende;
            b.pausen = pausen;
            b.art = 'korrektur';
          }
          const p = person(d, personId)!;
          if (korrekturrecht(d, p, datum, heute) === 'personal') {
            d.audit.push({ id: uid('au'), am, vonId: nutzerId, aktion: 'Korrektur nach Monatsabschluss', objekt: `${name(p)}, ${fmtDatum(datum)}: ${grund}` });
          }
        },
        personId,
      );
      melde('Arbeitstag gespeichert. Die vorige Fassung bleibt in der Historie.', 'success');
    },

    antragStellen(a: Omit<Antrag, 'id' | 'status' | 'gestelltAm' | 'entscheidungen'>) {
      aendere(null, (d) => {
        d.antraege.push({ ...a, id: uid('a'), status: 'offen', gestelltAm: new Date().toISOString(), entscheidungen: [] });
      });
      melde(`${ART_NAME[a.art]}santrag gestellt. Deine Führungskraft wird benachrichtigt.`, 'success');
    },

    antragZurueckziehen(id: string) {
      aendere(null, (d) => {
        const a = d.antraege.find((x) => x.id === id);
        if (a && (a.status === 'offen' || a.status === 'stufe2')) a.status = 'zurueckgezogen';
      });
      melde('Antrag zurückgezogen.', 'info');
    },

    entscheiden(id: string, ergebnis: 'genehmigt' | 'abgelehnt', begruendung: string) {
      let syncId: string | null = null;
      aendere(
        null,
        (d) => {
          const a = d.antraege.find((x) => x.id === id);
          if (!a) return;
          const recht = entscheidungsrecht(d, nutzerId, a, heute);
          if (!recht.darf) return;
          a.entscheidungen.push({ stufe: a.status === 'stufe2' ? 2 : 1, vonId: nutzerId, inVertretungFuer: recht.inVertretungFuer, am: new Date().toISOString(), ergebnis, begruendung });
          a.status = naechsterStatus(d, a, ergebnis, heute);
          if (a.status === 'genehmigt' && a.art === 'korrektur' && a.korrektur) {
            const k = a.korrektur;
            let b = buchungFinden(d, a.personId, k.datum);
            const am = new Date().toISOString();
            if (!b) {
              b = { id: uid('b'), personId: a.personId, datum: k.datum, beginn: k.beginn, ende: k.ende, pausen: k.pausen, art: 'korrektur', versionen: [{ am, von: nutzerId, grund: `Korrekturantrag: ${a.begruendung}`, vorher: null }] };
              d.buchungen.push(b);
            } else {
              b.versionen.push({ am, von: nutzerId, grund: `Korrekturantrag: ${a.begruendung}`, vorher: { beginn: b.beginn, ende: b.ende, pausen: b.pausen } });
              b.beginn = k.beginn;
              b.ende = k.ende;
              b.pausen = k.pausen;
              b.art = 'korrektur';
            }
          }
          syncId = a.personId;
        },
        null,
      );
      // Personenbezogene Neuberechnung nach der Entscheidung
      if (syncId) aendere(null, () => {}, syncId);
      melde(ergebnis === 'genehmigt' ? 'Antrag genehmigt.' : 'Antrag abgelehnt.', ergebnis === 'genehmigt' ? 'success' : 'info');
    },

    krankMelden(personId: string, von: ISODate, bis: ISODate, auVorhanden: boolean) {
      aendere(
        null,
        (d) => {
          d.krankmeldungen.push({ id: uid('k'), personId, von, bis, auVorhanden, gemeldetVon: nutzerId, kenntnisGenommen: false });
        },
        personId,
      );
      melde('Krankmeldung erfasst. Gute Besserung!', 'success');
    },

    kenntnisNehmen(id: string) {
      aendere(null, (d) => {
        const k = d.krankmeldungen.find((x) => x.id === id);
        if (k) k.kenntnisGenommen = true;
      });
      melde('Krankmeldung zur Kenntnis genommen.', 'info');
    },

    stellungnahme(id: string, text: string) {
      aendere({ aktion: 'Regelverletzung abgeschlossen', objekt: id }, (d) => {
        const v = d.verstoesse.find((x) => x.id === id);
        if (v) {
          v.status = 'abgeschlossen';
          v.stellungnahme = { vonId: nutzerId, am: new Date().toISOString(), text };
        }
      });
      melde('Stellungnahme gespeichert, Fall abgeschlossen.', 'success');
    },

    projektzeitBuchen(projektId: string, datum: ISODate, minuten: number) {
      aendere(null, (d) => {
        const z = d.projektzeiten.find((x) => x.personId === nutzerId && x.projektId === projektId && x.datum === datum);
        if (z) z.minuten = minuten;
        else d.projektzeiten.push({ id: uid('pz'), personId: nutzerId, projektId, datum, minuten });
        d.projektzeiten = d.projektzeiten.filter((x) => x.minuten > 0);
      });
    },

    planungSetzen(projektId: string, personId: string, woche: ISODate, stunden: number) {
      aendere(null, (d) => {
        const p = d.planungen.find((x) => x.projektId === projektId && x.personId === personId && x.woche === woche);
        if (p) p.stunden = stunden;
        else d.planungen.push({ id: uid('pl'), projektId, personId, woche, stunden, status: 'aktiv' });
      });
    },

    zuordnen(projektId: string, personId: string, stunden: number, wochen: ISODate[], direkt: boolean) {
      aendere({ aktion: direkt ? 'Person Projekt zugeordnet' : 'Projektmitarbeit angefragt', objekt: `${projektId} · ${personId}` }, (d) => {
        for (const woche of wochen) {
          const status: Planung['status'] = direkt ? 'aktiv' : 'angefragt';
          const p = d.planungen.find((x) => x.projektId === projektId && x.personId === personId && x.woche === woche);
          if (p) Object.assign(p, { stunden, status, angefragtVon: direkt ? undefined : nutzerId });
          else d.planungen.push({ id: uid('pl'), projektId, personId, woche, stunden, status, angefragtVon: direkt ? undefined : nutzerId });
        }
      });
      melde(direkt ? 'Zuordnung gespeichert.' : 'Anfrage an die zuständige Führungskraft gesendet.', 'success');
    },

    anfrageBeantworten(projektId: string, personId: string, annehmen: boolean) {
      aendere({ aktion: annehmen ? 'Projektanfrage bestätigt' : 'Projektanfrage abgelehnt', objekt: `${projektId} · ${personId}` }, (d) => {
        for (const p of d.planungen) if (p.projektId === projektId && p.personId === personId && p.status === 'angefragt') p.status = annehmen ? 'aktiv' : 'abgelehnt';
      });
      melde(annehmen ? 'Anfrage bestätigt.' : 'Anfrage abgelehnt.', 'info');
    },

    projektAnlegen(p: Omit<Projekt, 'id' | 'verantwortlichId'>) {
      aendere({ aktion: 'Projekt angelegt', objekt: p.name }, (d) => {
        d.projekte.push({ ...p, id: uid('prj'), verantwortlichId: nutzerId });
      });
      melde('Projekt angelegt.', 'success');
    },

    stellvertretungAnlegen(fuerId: string, vertretungId: string, von: ISODate, bis: ISODate) {
      aendere({ aktion: 'Stellvertretung angelegt', objekt: `${fuerId} → ${vertretungId}, ${von}–${bis}` }, (d) => {
        d.stellvertretungen.push({ id: uid('sv'), fuerId, vertretungId, von, bis });
      });
      melde('Stellvertretung gespeichert.', 'success');
    },

    stellvertretungEntfernen(id: string) {
      aendere({ aktion: 'Stellvertretung entfernt', objekt: id }, (d) => {
        d.stellvertretungen = d.stellvertretungen.filter((s) => s.id !== id);
      });
    },

    modellSpeichern(modellId: string, gueltigAb: ISODate, parameter: ModellParameter) {
      aendere(
        { aktion: 'Regeln geändert', objekt: `${modellId}, gültig ab ${gueltigAb}` },
        (d) => {
          const m = d.modelle.find((x) => x.id === modellId);
          if (!m) return;
          const v = m.versionen.find((x) => x.gueltigAb === gueltigAb);
          if (v) v.parameter = parameter;
          else m.versionen.push({ gueltigAb, parameter });
          m.versionen.sort((a, b) => a.gueltigAb.localeCompare(b.gueltigAb));
        },
        'alle',
      );
      melde('Regeln gespeichert. Konten und Prüfungen wurden neu berechnet.', 'success');
    },

    personAendern(personId: string, patch: Partial<Person>, text: string) {
      aendere({ aktion: 'Stammdaten geändert', objekt: text }, (d) => {
        const p = d.personen.find((x) => x.id === personId);
        if (p) Object.assign(p, patch);
      }, personId);
      melde('Stammdaten gespeichert.', 'success');
    },

    sonderurlaubSpeichern(arten: Daten['sonderurlaubsarten']) {
      aendere({ aktion: 'Sonderurlaubsarten geändert', objekt: arten.map((a) => `${a.name} (${a.tage})`).join(', ') }, (d) => {
        d.sonderurlaubsarten = arten;
      });
      melde('Sonderurlaubsarten gespeichert.', 'success');
    },
  };
}

// ---------- Benachrichtigungen (aus dem Datenstand abgeleitet) ----------

function berechneBenachrichtigungen(d: Daten, nutzerId: string, heute: ISODate): Omit<Benachrichtigung, 'gelesen'>[] {
  const out: Omit<Benachrichtigung, 'gelesen'>[] = [];
  for (const a of d.antraege) {
    if (entscheidungsrecht(d, nutzerId, a, heute).darf) {
      out.push({ id: `antrag:${a.id}:${a.status}`, text: `${ART_NAME[a.art]}santrag von ${name(person(d, a.personId))} wartet auf deine Entscheidung.`, ziel: 'genehmigungen' });
    }
    if (a.personId === nutzerId && (a.status === 'genehmigt' || a.status === 'abgelehnt')) {
      const e = a.entscheidungen[a.entscheidungen.length - 1];
      if (e && e.vonId !== 'system' && e.am.slice(0, 10) >= addTage(heute, -14)) {
        out.push({ id: `entschieden:${a.id}:${a.status}`, text: `Dein ${ART_NAME[a.art]}santrag (${fmtDatum(a.von)}) wurde ${a.status}.`, ziel: 'abwesenheiten' });
      }
    }
  }
  for (const k of d.krankmeldungen) {
    if (!k.kenntnisGenommen && fuehrungskraft(d, k.personId)?.id === nutzerId) {
      out.push({ id: `krank:${k.id}`, text: `${name(person(d, k.personId))} hat sich krank gemeldet (ab ${fmtDatum(k.von)}).`, ziel: 'genehmigungen' });
    }
  }
  for (const v of d.verstoesse) {
    if (v.status !== 'offen') continue;
    const z = zustaendigkeit(d, v, heute);
    if (z.zustaendig?.id === nutzerId) {
      out.push({
        id: `verstoss:${v.id}:${z.stufe}`,
        text: `${z.stufe > 0 ? 'Eskaliert: ' : ''}${REGEL_INFO[v.regel].titel} bei ${name(person(d, v.personId))} am ${fmtDatum(v.datum)}.`,
        ziel: 'verstoesse',
      });
    }
    if (v.personId === nutzerId && v.datum >= addTage(heute, -30)) {
      out.push({ id: `eigen:${v.id}`, text: `Hinweis: ${REGEL_INFO[v.regel].titel} am ${fmtDatum(v.datum)}.`, ziel: 'zeiterfassung' });
    }
  }
  for (const p of d.planungen) {
    if (p.status === 'angefragt' && fuehrungskraft(d, p.personId)?.id === nutzerId) {
      const id = `anfrage:${p.projektId}:${p.personId}`;
      if (!out.some((x) => x.id === id)) {
        const prj = d.projekte.find((x) => x.id === p.projektId);
        out.push({ id, text: `${name(person(d, p.angefragtVon ?? ''))} möchte ${name(person(d, p.personId))} für ${prj?.kuerzel} einplanen.`, ziel: 'ressourcen' });
      }
    }
  }
  const ich = person(d, nutzerId);
  if (ich) {
    const par = parameterFuer(d, ich, heute);
    const saldo = konto(d, nutzerId, heute).saldo;
    if (par.kappung && saldo > par.kappungVorwarnung * 60) {
      out.push({ id: `kappung:${heute.slice(0, 7)}`, text: `Dein Zeitkonto steht bei ${fmtDauer(saldo, true)}. Über +${par.kontoMax} h verfällt am Monatsende.`, ziel: 'uebersicht' });
    }
    const tag = Number(heute.slice(8));
    if (tag >= par.erinnerungTag && tag < par.abschlussTag) {
      out.push({ id: `abschluss:${heute.slice(0, 7)}`, text: `Der Vormonat wird am ${par.abschlussTag}. abgeschlossen. Bitte offene Korrekturen bis dahin erledigen.`, ziel: 'zeiterfassung' });
    }
  }
  return out;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const heute = useMemo(() => heuteFn(), []);
  const [zustand, setZustand] = useState<Gespeichert>(() => laden(heute));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastNr = useRef(0);
  const zustandRef = useRef(zustand);
  zustandRef.current = zustand;

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(SCHLUESSEL, JSON.stringify(zustand));
      } catch {
        /* z. B. privates Fenster: Änderungen gelten bis zum Neuladen */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [zustand]);

  const melde = useCallback((text: string, art: Toast['art'] = 'info') => {
    const id = ++toastNr.current;
    setToasts((t) => [...t, { id, text, art }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const aendere: Aendere = useCallback(
    (beschreibung, fn, syncPersonId) => {
      setZustand((z) => {
        const d: Daten = structuredClone(z.daten);
        fn(d);
        if (beschreibung) d.audit.push({ id: uid('au'), am: new Date().toISOString(), vonId: z.nutzerId, ...beschreibung });
        // undefined/null: keine Neuberechnung · 'alle': alle Personen · sonst nur diese Person
        if (syncPersonId) d.verstoesse = synchronisiereVerstoesse(d, heute, syncPersonId === 'alle' ? undefined : syncPersonId);
        return { ...z, daten: d, geaendert: true };
      });
    },
    [heute],
  );

  const nutzerId = zustand.nutzerId;
  const aktionen = useMemo(() => erzeugeAktionen(aendere, nutzerId, heute, melde), [aendere, nutzerId, heute, melde]);

  const benachrichtigungen = useMemo(() => {
    const gelesen = new Set(zustand.daten.gelesen[nutzerId] ?? []);
    return berechneBenachrichtigungen(zustand.daten, nutzerId, heute).map((b) => ({ ...b, gelesen: gelesen.has(b.id) }));
  }, [zustand.daten, nutzerId, heute]);

  const store: Store = {
    daten: zustand.daten,
    heute,
    nutzer: person(zustand.daten, nutzerId) ?? zustand.daten.personen[0],
    setNutzer: (id) => setZustand((z) => ({ ...z, nutzerId: id })),
    toasts,
    melde,
    zuruecksetzen: () => {
      setZustand({ daten: neu(heute), geaendert: false, nutzerId: zustandRef.current.nutzerId });
      melde('Beispieldaten wurden zurückgesetzt.', 'info');
    },
    aktionen,
    benachrichtigungen,
    alleGelesen: () =>
      setZustand((z) => ({
        ...z,
        daten: { ...z.daten, gelesen: { ...z.daten.gelesen, [z.nutzerId]: benachrichtigungen.map((b) => b.id) } },
      })),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
