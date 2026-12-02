import { useEffect, useState } from 'react';
import { LAENDER } from '../domain/feiertage';
import { name, oePfad, person } from '../domain/organisation';
import { GRENZEN, parameterAm } from '../domain/regeln';
import type { Antragsart, ModellParameter, Person, Regelprofil, Sonderurlaubsart } from '../domain/types';
import { ART_NAME } from '../domain/workflow';
import { addMonate, fmtDatum, fmtMin, fmtZeitstempel, monatsanfang, parseMin } from '../domain/zeit';
import { useStore } from '../state/store';
import { Badge, Dialog, Feld, Icon, Karte, Meldung, Segmente, Seitenkopf, Tabelle } from '../ui/bausteine';

type Bereich = 'regeln' | 'personen' | 'sonderurlaub' | 'audit' | 'prototyp';

export function Administration() {
  const [bereich, setBereich] = useState<Bereich>('regeln');
  return (
    <>
      <Seitenkopf titel="Administration" untertitel="Regeln der Betriebsvereinbarung, Stammdaten und Nachvollziehbarkeit. Nur für die Personalabteilung.">
        <Segmente
          label="Bereich"
          wert={bereich}
          onWahl={setBereich}
          werte={[
            { id: 'regeln', text: 'Regeln' },
            { id: 'personen', text: 'Personen' },
            { id: 'sonderurlaub', text: 'Sonderurlaub' },
            { id: 'audit', text: 'Audit-Log' },
            { id: 'prototyp', text: 'Prototyp' },
          ]}
        />
      </Seitenkopf>
      {bereich === 'regeln' && <Regeln />}
      {bereich === 'personen' && <Personen />}
      {bereich === 'sonderurlaub' && <Sonderurlaub />}
      {bereich === 'audit' && <Audit />}
      {bereich === 'prototyp' && <Prototyp />}
    </>
  );
}

// ---------- Regeln ----------

function Zahl({ label, wert, onWert, hinweis, einheit }: { label: string; wert: number; onWert: (n: number) => void; hinweis?: string; einheit?: string }) {
  return (
    <Feld label={einheit ? `${label} (${einheit})` : label} hinweis={hinweis}>
      {(p) => <input className="fisp-input" type="number" step="any" {...p} value={wert} onChange={(e) => onWert(Number(e.target.value))} />}
    </Feld>
  );
}

function Uhrzeit({ label, wert, onWert }: { label: string; wert: number; onWert: (n: number) => void }) {
  const [t, setT] = useState(fmtMin(wert));
  useEffect(() => setT(fmtMin(wert)), [wert]);
  return (
    <Feld label={label} hinweis="hh:mm" fehler={parseMin(t) === null ? 'Uhrzeit im Format hh:mm' : undefined}>
      {(p) => <input className="fisp-input" inputMode="numeric" {...p} value={t} onChange={(e) => { setT(e.target.value); const m = parseMin(e.target.value); if (m !== null) onWert(m); }} />}
    </Feld>
  );
}

function Schalter({ label, wert, onWert, hinweis }: { label: string; wert: boolean; onWert: (b: boolean) => void; hinweis?: string }) {
  return (
    <div className="fisp-field">
      <label className="fisp-check">
        <input type="checkbox" checked={wert} onChange={(e) => onWert(e.target.checked)} /> {label}
      </label>
      {hinweis && <div className="fisp-field__hint">{hinweis}</div>}
    </div>
  );
}

function pruefeParameter(p: ModellParameter): string[] {
  const f: string[] = [];
  if (p.rahmenEnde <= p.rahmenBeginn) f.push('Die Rahmenzeit muss nach ihrem Beginn enden.');
  if (p.kernzeit && (p.kernzeit.von < p.rahmenBeginn || p.kernzeit.bis > p.rahmenEnde || p.kernzeit.bis <= p.kernzeit.von)) f.push('Die Kernzeit muss innerhalb der Rahmenzeit liegen.');
  if (!(p.kontoMin < 0 && p.kontoMax > 0)) f.push('Die Untergrenze des Zeitkontos muss negativ, die Obergrenze positiv sein.');
  if (p.kappungVorwarnung > p.kontoMax) f.push('Die Vorwarnung muss unter der Obergrenze liegen.');
  if (!(p.ampelKontoRotUnten <= p.ampelKontoGelbUnten && p.ampelKontoGelbUnten < 0 && p.ampelKontoGelbOben > 0 && p.ampelKontoGelbOben <= p.ampelKontoRotOben)) f.push('Ampel Zeitkonto: Gelb muss zwischen Grün und Rot liegen.');
  if (p.ampelSchutzGelb > p.ampelSchutzRot) f.push('Ampel Arbeitszeitschutz: Gelb muss vor Rot kommen.');
  if (p.korrekturfristTage < 0 || p.korrekturfristTage > 31) f.push('Die Korrekturfrist muss zwischen 0 und 31 Tagen liegen.');
  if (p.abschlussTag < 1 || p.abschlussTag > 28 || p.erinnerungTag >= p.abschlussTag) f.push('Abschluss zwischen dem 1. und 28., Erinnerung davor.');
  if (p.eskalationNachArbeitstagen < 1) f.push('Eskalation frühestens nach einem Arbeitstag.');
  return f;
}

function Regeln() {
  const { daten: d, heute, aktionen } = useStore();
  const [modellId, setModellId] = useState(d.modelle[0].id);
  const modell = d.modelle.find((m) => m.id === modellId)!;
  const [gueltigAb, setGueltigAb] = useState(addMonate(monatsanfang(heute), 1));
  const [p, setP] = useState<ModellParameter>(() => parameterAm(modell, gueltigAb));
  const [versucht, setVersucht] = useState(false);
  useEffect(() => {
    setP(structuredClone(parameterAm(modell, gueltigAb)));
    setVersucht(false);
  }, [modellId]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof ModellParameter>(k: K, v: ModellParameter[K]) => setP({ ...p, [k]: v });
  const fehler = pruefeParameter(p);
  const betroffene = d.personen.filter((x) => x.modellId === modellId).length;

  return (
    <div className="stapel">
      <Karte titel="Arbeitszeitmodell" aktion={
        <select className="fisp-input" style={{ width: 'auto' }} aria-label="Arbeitszeitmodell wählen" value={modellId} onChange={(e) => setModellId(e.target.value)}>
          {d.modelle.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      }>
        <p>{modell.beschreibung}. Gilt für <strong>{betroffene} Personen</strong>.</p>
        <p className="leise klein">Versionen: {modell.versionen.map((v) => `ab ${fmtDatum(v.gueltigAb)}`).join(' · ')}. Eine Änderung gilt ab dem gewählten Datum; frühere Zeiträume rechnen weiter mit der alten Fassung.</p>
        <Meldung art="info">Gesetzliche Grenzen (ArbZG, JArbSchG, MuSchG) sind fest hinterlegt und lassen sich hier nicht lockern, nur durch strengere BV-Werte ergänzen.</Meldung>
      </Karte>

      <form className="stapel" onSubmit={(e) => { e.preventDefault(); setVersucht(true); if (!fehler.length) aktionen.modellSpeichern(modellId, gueltigAb, p); }}>
        <div className="raster-2">
          <Karte titel="Rahmen- und Kernzeit">
            <div className="felder">
              <Uhrzeit label="Rahmenzeit Beginn" wert={p.rahmenBeginn} onWert={(v) => set('rahmenBeginn', v)} />
              <Uhrzeit label="Rahmenzeit Ende" wert={p.rahmenEnde} onWert={(v) => set('rahmenEnde', v)} />
            </div>
            <Schalter label="Kernzeit festlegen" wert={!!p.kernzeit} onWert={(b) => set('kernzeit', b ? { von: 9 * 60, bis: 15 * 60 } : null)} hinweis="Ohne Kernzeit ist die Arbeitszeit innerhalb der Rahmenzeit frei wählbar." />
            {p.kernzeit && (
              <div className="felder">
                <Uhrzeit label="Kernzeit von" wert={p.kernzeit.von} onWert={(v) => set('kernzeit', { ...p.kernzeit!, von: v })} />
                <Uhrzeit label="Kernzeit bis" wert={p.kernzeit.bis} onWert={(v) => set('kernzeit', { ...p.kernzeit!, bis: v })} />
              </div>
            )}
            <Schalter label="Fehlende gesetzliche Pause automatisch abziehen" wert={p.automatischerPausenabzug} onWert={(b) => set('automatischerPausenabzug', b)} hinweis="Abzug höchstens bis zur Schwelle, ab der die Pause nötig wird (z. B. 6:00 h)." />
          </Karte>

          <Karte titel="Zeitkonto und Gleitzeit">
            <div className="felder">
              <Zahl label="Untergrenze" einheit="h" wert={p.kontoMin} onWert={(v) => set('kontoMin', v)} />
              <Zahl label="Obergrenze" einheit="h" wert={p.kontoMax} onWert={(v) => set('kontoMax', v)} />
              <Zahl label="Vorwarnung ab" einheit="h" wert={p.kappungVorwarnung} onWert={(v) => set('kappungVorwarnung', v)} />
              <Zahl label="Gleittage pro Monat" wert={p.gleittageProMonat} onWert={(v) => set('gleittageProMonat', v)} />
            </div>
            <Schalter label="Kappung: Stunden über der Obergrenze verfallen zum Monatsende" wert={p.kappung} onWert={(b) => set('kappung', b)} />
          </Karte>

          <Karte titel="Ampeln">
            <fieldset>
              <legend>Zeitkonto (Stunden)</legend>
              <div className="felder">
                <Zahl label="Rot unter" wert={p.ampelKontoRotUnten} onWert={(v) => set('ampelKontoRotUnten', v)} />
                <Zahl label="Gelb unter" wert={p.ampelKontoGelbUnten} onWert={(v) => set('ampelKontoGelbUnten', v)} />
                <Zahl label="Gelb über" wert={p.ampelKontoGelbOben} onWert={(v) => set('ampelKontoGelbOben', v)} />
                <Zahl label="Rot über" wert={p.ampelKontoRotOben} onWert={(v) => set('ampelKontoRotOben', v)} />
              </div>
            </fieldset>
            <fieldset>
              <legend>Arbeitszeitschutz (Verstöße in 30 Tagen)</legend>
              <div className="felder">
                <Zahl label="Gelb ab" wert={p.ampelSchutzGelb} onWert={(v) => set('ampelSchutzGelb', v)} />
                <Zahl label="Rot ab" wert={p.ampelSchutzRot} onWert={(v) => set('ampelSchutzRot', v)} />
              </div>
            </fieldset>
            <fieldset>
              <legend>Urlaub (offener Anteil am Stichtag)</legend>
              <div className="felder">
                <Zahl label="Gelb ab" einheit="%" wert={p.ampelUrlaubGelbProzent} onWert={(v) => set('ampelUrlaubGelbProzent', v)} />
                <Feld label="Gelb Stichtag" hinweis="TT.MM.">{(x) => <input className="fisp-input" {...x} value={p.ampelUrlaubGelbStichtag.split('-').reverse().join('.')} onChange={(e) => { const m = /^(\d{2})\.(\d{2})$/.exec(e.target.value); if (m) set('ampelUrlaubGelbStichtag', `${m[2]}-${m[1]}`); }} />}</Feld>
                <Zahl label="Rot ab" einheit="%" wert={p.ampelUrlaubRotProzent} onWert={(v) => set('ampelUrlaubRotProzent', v)} />
                <Feld label="Rot Stichtag" hinweis="TT.MM.">{(x) => <input className="fisp-input" {...x} value={p.ampelUrlaubRotStichtag.split('-').reverse().join('.')} onChange={(e) => { const m = /^(\d{2})\.(\d{2})$/.exec(e.target.value); if (m) set('ampelUrlaubRotStichtag', `${m[2]}-${m[1]}`); }} />}</Feld>
              </div>
            </fieldset>
          </Karte>

          <Karte titel="Urlaub, Korrekturen und Abschluss">
            <Schalter label="Halbe Urlaubstage erlauben" wert={p.halbeUrlaubstage} onWert={(b) => set('halbeUrlaubstage', b)} />
            <div className="felder">
              <Zahl label="Korrekturfrist" einheit="Tage" wert={p.korrekturfristTage} onWert={(v) => set('korrekturfristTage', v)} hinweis="So lange korrigieren Mitarbeitende selbst." />
              <Zahl label="Monatsabschluss am" einheit="Tag" wert={p.abschlussTag} onWert={(v) => set('abschlussTag', v)} />
              <Zahl label="Erinnerung ab" einheit="Tag" wert={p.erinnerungTag} onWert={(v) => set('erinnerungTag', v)} />
              <Zahl label="Eskalation nach" einheit="Arbeitstagen" wert={p.eskalationNachArbeitstagen} onWert={(v) => set('eskalationNachArbeitstagen', v)} />
            </div>
            <fieldset>
              <legend>Zweite Genehmigungsstufe (nächsthöhere Ebene)</legend>
              {(Object.keys(p.zweiteStufe) as Antragsart[]).map((a) => (
                <Schalter key={a} label={ART_NAME[a]} wert={p.zweiteStufe[a]} onWert={(b) => set('zweiteStufe', { ...p.zweiteStufe, [a]: b })} />
              ))}
            </fieldset>
          </Karte>
        </div>

        <Karte>
          <div className="zeile zeile--zwischen" style={{ alignItems: 'end' }}>
            <Feld label="Gültig ab" hinweis="Neue Version der Regeln ab diesem Datum.">
              {(x) => <input type="date" className="fisp-input" {...x} value={gueltigAb} onChange={(e) => setGueltigAb(e.target.value)} />}
            </Feld>
            <div className="knopfgruppe fisp-field">
              <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setP(structuredClone(parameterAm(modell, gueltigAb)))}>Verwerfen</button>
              <button type="submit" className="fisp-button">Regeln speichern</button>
            </div>
          </div>
          {versucht && fehler.length > 0 && (
            <Meldung art="danger" titel="Bitte prüfen">
              <ul className="fehlerliste">{fehler.map((f) => <li key={f}>{f}</li>)}</ul>
            </Meldung>
          )}
        </Karte>
      </form>

      <Tabelle titel="Gesetzliche Grenzen je Regelprofil (fest hinterlegt)">
        <thead>
          <tr><th scope="col">Profil</th><th scope="col">Quelle</th><th scope="col" className="num">Max. Tag</th><th scope="col">Pausen</th><th scope="col" className="num">Ruhezeit</th><th scope="col">Nachtruhe</th></tr>
        </thead>
        <tbody>
          {(Object.keys(GRENZEN) as Regelprofil[]).map((k) => {
            const g = GRENZEN[k];
            return (
              <tr key={k}>
                <th scope="row">{g.name}</th>
                <td>{g.quelle}</td>
                <td className="num">{fmtMin(g.maxTagMin)} h</td>
                <td>{g.pausenstufen.map(([ab, m]) => `${m} min ab ${fmtMin(ab)} h`).join(', ')}</td>
                <td className="num">{g.ruhezeitMin / 60} h</td>
                <td>{g.nachtVerbot ? `${fmtMin(g.nachtVerbot.von)}–${fmtMin(g.nachtVerbot.bis)} Uhr` : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </Tabelle>
    </div>
  );
}

// ---------- Personen ----------

function Personen() {
  const { daten: d } = useStore();
  const [suche, setSuche] = useState('');
  const [bearbeite, setBearbeite] = useState<Person | null>(null);
  const liste = d.personen.filter((p) => name(p).toLowerCase().includes(suche.toLowerCase()));
  return (
    <div className="stapel">
      <div style={{ maxWidth: 360 }}>
        <Feld label="Person suchen">{(p) => <input className="fisp-input" type="search" {...p} value={suche} onChange={(e) => setSuche(e.target.value)} />}</Feld>
      </div>
      <Tabelle titel={`${liste.length} Personen`}>
        <thead>
          <tr><th scope="col">Name</th><th scope="col">OE</th><th scope="col">Standort</th><th scope="col">Modell</th><th scope="col">Profil</th><th scope="col" className="num">h/Woche</th><th scope="col" className="num">Urlaub</th><th scope="col"><span className="sr-only">Aktionen</span></th></tr>
        </thead>
        <tbody>
          {liste.map((p) => (
            <tr key={p.id}>
              <th scope="row">{name(p)}{p.personal && <div><Badge>Personalabteilung</Badge></div>}</th>
              <td className="klein">{oePfad(d, p.oeId)}</td>
              <td>{d.standorte.find((s) => s.id === p.standortId)?.name}</td>
              <td>{d.modelle.find((m) => m.id === p.modellId)?.name}</td>
              <td>{p.profil === 'standard' ? 'Standard' : <Badge art="info">{GRENZEN[p.profil].name}</Badge>}</td>
              <td className="num">{p.wochenstunden} ({p.arbeitstage.length} Tage)</td>
              <td className="num">{p.urlaubstage}{p.schwerbehindert ? ' + 5' : ''}</td>
              <td className="aktionen"><button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={() => setBearbeite(p)} aria-label={`${name(p)} bearbeiten`}>Bearbeiten</button></td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
      {bearbeite && <PersonDialog person={bearbeite} onSchliessen={() => setBearbeite(null)} />}
    </div>
  );
}

function PersonDialog({ person: p0, onSchliessen }: { person: Person; onSchliessen: () => void }) {
  const { daten: d, aktionen } = useStore();
  const [p, setP] = useState<Person>(structuredClone(p0));
  const set = <K extends keyof Person>(k: K, v: Person[K]) => setP({ ...p, [k]: v });
  const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const ok = p.arbeitstage.length > 0 && p.wochenstunden > 0 && p.wochenstunden <= 48;
  return (
    <Dialog
      offen
      breit
      titel={`Stammdaten: ${name(p0)}`}
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button type="button" className="fisp-button" disabled={!ok} onClick={() => { aktionen.personAendern(p.id, p, `${name(p)}: Modell ${p.modellId}, Profil ${p.profil}, ${p.wochenstunden} h, ${p.urlaubstage} Urlaubstage`); onSchliessen(); }}>Speichern</button>
        </>
      }
    >
      <div className="formular">
        <div className="felder">
          <Feld label="Organisationseinheit">{(x) => <select className="fisp-input" {...x} value={p.oeId} onChange={(e) => set('oeId', e.target.value)}>{d.oes.map((o) => <option key={o.id} value={o.id}>{oePfad(d, o.id)}</option>)}</select>}</Feld>
          <Feld label="Standort">{(x) => <select className="fisp-input" {...x} value={p.standortId} onChange={(e) => set('standortId', e.target.value)}>{d.standorte.map((s) => <option key={s.id} value={s.id}>{s.name} ({LAENDER[s.bundesland]})</option>)}</select>}</Feld>
          <Feld label="Arbeitszeitmodell">{(x) => <select className="fisp-input" {...x} value={p.modellId} onChange={(e) => set('modellId', e.target.value)}>{d.modelle.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}</Feld>
          <Feld label="Regelprofil" hinweis="Gesetzliche Sonderregeln">{(x) => <select className="fisp-input" {...x} value={p.profil} onChange={(e) => set('profil', e.target.value as Regelprofil)}>{(Object.keys(GRENZEN) as Regelprofil[]).map((k) => <option key={k} value={k}>{GRENZEN[k].name}</option>)}</select>}</Feld>
          <Zahl label="Wochenstunden" wert={p.wochenstunden} onWert={(v) => set('wochenstunden', v)} />
          <Zahl label="Urlaubstage (5-Tage-Woche)" wert={p.urlaubstage} onWert={(v) => set('urlaubstage', v)} />
        </div>
        <fieldset>
          <legend>Arbeitstage</legend>
          <div className="zeile">
            {TAGE.map((t, i) => (
              <label key={t} className="fisp-check">
                <input type="checkbox" checked={p.arbeitstage.includes(i + 1)} onChange={(e) => set('arbeitstage', e.target.checked ? [...p.arbeitstage, i + 1].sort() : p.arbeitstage.filter((x) => x !== i + 1))} /> {t}
              </label>
            ))}
          </div>
        </fieldset>
        <Schalter label="Schwerbehinderung (5 Tage Zusatzurlaub, SGB IX §208)" wert={p.schwerbehindert} onWert={(b) => set('schwerbehindert', b)} />
        <Schalter label="Rolle Personalabteilung" wert={p.personal} onWert={(b) => set('personal', b)} />
        {p.profil !== p0.profil && <Meldung art="info">Das Regelprofil gilt rückwirkend für die Prüfung aller Tage. Im Produktivsystem bekommt es ein Gültig-ab-Datum.</Meldung>}
      </div>
    </Dialog>
  );
}

// ---------- Sonderurlaub ----------

function Sonderurlaub() {
  const { daten: d, aktionen } = useStore();
  const [arten, setArten] = useState<Sonderurlaubsart[]>(structuredClone(d.sonderurlaubsarten));
  return (
    <Karte titel="Arten von Sonderurlaub" aktion={<button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" onClick={() => setArten([...arten, { id: `su-${Date.now()}`, name: '', tage: 1 }])}><Icon name="plus" /> Art hinzufügen</button>}>
      <p className="leise klein">Anlässe und Tage aus Tarifvertrag oder Betriebsvereinbarung (vgl. BGB §616). Mitarbeitende wählen beim Antrag den Anlass.</p>
      <div className="stapel" style={{ gap: 8 }}>
        {arten.map((a, i) => (
          <div key={a.id} className="zeile" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
            <div style={{ flex: 1 }}><Feld label={`Anlass ${i + 1}`}>{(x) => <input className="fisp-input" {...x} value={a.name} onChange={(e) => setArten(arten.map((y) => (y.id === a.id ? { ...y, name: e.target.value } : y)))} />}</Feld></div>
            <div style={{ width: 120 }}><Zahl label="Tage" wert={a.tage} onWert={(v) => setArten(arten.map((y) => (y.id === a.id ? { ...y, tage: v } : y)))} /></div>
            <button type="button" className="fisp-button fisp-button--geist fisp-button--klein fisp-field" aria-label={`${a.name || `Anlass ${i + 1}`} entfernen`} onClick={() => setArten(arten.filter((y) => y.id !== a.id))}><Icon name="schliessen" /></button>
          </div>
        ))}
      </div>
      <div className="knopfgruppe">
        <button type="button" className="fisp-button" disabled={arten.some((a) => !a.name.trim() || a.tage < 0.5)} onClick={() => aktionen.sonderurlaubSpeichern(arten)}>Speichern</button>
      </div>
    </Karte>
  );
}

// ---------- Audit ----------

function Audit() {
  const { daten: d } = useStore();
  const liste = [...d.audit].sort((a, b) => b.am.localeCompare(a.am));
  return (
    <Tabelle titel="Audit-Log: Änderungen an Regeln, Stammdaten, Korrekturen nach Abschluss und Entscheidungen">
      <thead><tr><th scope="col">Zeitpunkt</th><th scope="col">Person</th><th scope="col">Aktion</th><th scope="col">Objekt</th></tr></thead>
      <tbody>
        {liste.map((a) => (
          <tr key={a.id}>
            <td className="num">{fmtZeitstempel(a.am)}</td>
            <td>{name(person(d, a.vonId))}</td>
            <td>{a.aktion}</td>
            <td className="klein">{a.objekt}</td>
          </tr>
        ))}
      </tbody>
    </Tabelle>
  );
}

function Prototyp() {
  const { daten: d, zuruecksetzen } = useStore();
  return (
    <Karte titel="Prototyp">
      <p>
        Dieser Prototyp läuft vollständig im Browser. Die Beispieldaten ({d.personen.length} erfundene Personen, {d.buchungen.length.toLocaleString('de-DE')} Buchungen seit {fmtDatum(d.aufzeichnungAb)}) wurden am {fmtDatum(d.erzeugtAm)} erzeugt. Änderungen bleiben nur in diesem Browser gespeichert.
      </p>
      <div className="knopfgruppe">
        <button type="button" className="fisp-button fisp-button--danger" onClick={zuruecksetzen}><Icon name="zuruecksetzen" /> Alle Daten zurücksetzen</button>
      </div>
    </Karte>
  );
}
