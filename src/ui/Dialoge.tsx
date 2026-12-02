import { useEffect, useState } from 'react';
import { feiertagName } from '../domain/feiertage';
import { buchungAm, istArbeitstag, parameterFuer, standortLand, urlaubskonto } from '../domain/konto';
import { istPersonal, name, person } from '../domain/organisation';
import { GRENZEN, pruefeTag, REGEL_INFO, werteTagAus } from '../domain/regeln';
import type { Antragsart, ISODate, Pause } from '../domain/types';
import { korrekturrecht, pruefeAntrag } from '../domain/workflow';
import { addTage, fmtDatum, fmtDauer, fmtMin, parseMin, tageZwischen, wochentag } from '../domain/zeit';
import { useStore } from '../state/store';
import { Dialog, Feld, Icon, Meldung, Segmente } from './bausteine';

// ---------- Abwesenheit beantragen ----------

export function AntragDialog({ offen, onSchliessen, start }: { offen: boolean; onSchliessen: () => void; start?: ISODate }) {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const [art, setArt] = useState<Exclude<Antragsart, 'korrektur'>>('urlaub');
  const [von, setVon] = useState(start ?? addTage(heute, 14));
  const [bis, setBis] = useState(start ?? addTage(heute, 18));
  const [halbtag, setHalbtag] = useState(false);
  const [sonderart, setSonderart] = useState('');
  const [grund, setGrund] = useState('');
  const [versucht, setVersucht] = useState(false);
  useEffect(() => {
    if (offen) {
      setVersucht(false);
      if (start) {
        setVon(start);
        setBis(start);
      }
    }
  }, [offen, start]);
  const par = parameterFuer(d, nutzer, heute);
  const antrag = { personId: nutzer.id, art, von, bis: halbtag ? von : bis, halbtag: art === 'urlaub' && halbtag, sonderartId: art === 'sonderurlaub' ? sonderart : undefined, begruendung: grund };
  const pruefung = pruefeAntrag(d, antrag, heute);
  const arbeitstage = von && bis ? tageZwischen(von, antrag.bis).filter((t) => istArbeitstag(d, nutzer, t)).length : 0;
  const u = urlaubskonto(d, nutzer, Number(von.slice(0, 4)), heute);

  const absenden = () => {
    setVersucht(true);
    if (pruefung.fehler.length) return;
    aktionen.antragStellen(antrag);
    onSchliessen();
    setGrund('');
  };

  return (
    <Dialog
      offen={offen}
      titel="Abwesenheit beantragen"
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button type="button" className="fisp-button" onClick={absenden}>Antrag stellen</button>
        </>
      }
    >
      <form className="formular" onSubmit={(e) => { e.preventDefault(); absenden(); }}>
        <fieldset>
          <legend>Art</legend>
          <Segmente
            label="Art der Abwesenheit"
            wert={art}
            onWahl={setArt}
            werte={[
              { id: 'urlaub', text: 'Urlaub' },
              { id: 'gleittag', text: 'Gleittag' },
              { id: 'sonderurlaub', text: 'Sonderurlaub' },
            ]}
          />
        </fieldset>
        {art === 'sonderurlaub' && (
          <Feld label="Anlass" pflicht>
            {(p) => (
              <select className="fisp-input" {...p} value={sonderart} onChange={(e) => setSonderart(e.target.value)}>
                <option value="">Bitte wählen</option>
                {d.sonderurlaubsarten.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.tage} {s.tage === 1 ? 'Tag' : 'Tage'})</option>
                ))}
              </select>
            )}
          </Feld>
        )}
        <div className="felder">
          <Feld label="Von" pflicht>
            {(p) => <input type="date" className="fisp-input" {...p} value={von} onChange={(e) => { setVon(e.target.value); if (e.target.value > bis) setBis(e.target.value); }} />}
          </Feld>
          {!halbtag && (
            <Feld label="Bis" pflicht>
              {(p) => <input type="date" className="fisp-input" {...p} value={bis} min={von} onChange={(e) => setBis(e.target.value)} />}
            </Feld>
          )}
        </div>
        {art === 'urlaub' && par.halbeUrlaubstage && (
          <label className="fisp-check">
            <input type="checkbox" checked={halbtag} onChange={(e) => setHalbtag(e.target.checked)} /> Halber Tag
          </label>
        )}
        <Feld label="Anmerkung" hinweis="Optional, für deine Führungskraft sichtbar.">
          {(p) => <textarea className="fisp-input" {...p} rows={2} value={grund} onChange={(e) => setGrund(e.target.value)} style={{ minHeight: 72 }} />}
        </Feld>
        <p className="leise klein" aria-live="polite">
          {art === 'urlaub' ? `${halbtag ? 0.5 : arbeitstage} Urlaubstag(e). Danach offen: ${u.rest - u.beantragt - (halbtag ? 0.5 : arbeitstage)} Tage.` : `${arbeitstage} Arbeitstag(e).`}
          {art === 'gleittag' && ` Gleittage werden vom Zeitkonto abgezogen, höchstens ${par.gleittageProMonat} pro Monat.`}
        </p>
        {versucht && pruefung.fehler.length > 0 && (
          <Meldung art="danger" titel="Bitte prüfen">
            <ul className="fehlerliste">{pruefung.fehler.map((f) => <li key={f}>{f}</li>)}</ul>
          </Meldung>
        )}
        {pruefung.hinweise.length > 0 && <Meldung art="info">{pruefung.hinweise.join(' ')}</Meldung>}
      </form>
    </Dialog>
  );
}

// ---------- Krankmeldung ----------

export function KrankDialog({ offen, onSchliessen, personId }: { offen: boolean; onSchliessen: () => void; personId: string }) {
  const { daten: d, heute, aktionen, nutzer } = useStore();
  const [von, setVon] = useState(heute);
  const [bis, setBis] = useState(heute);
  const [au, setAu] = useState(false);
  const p = person(d, personId);
  const tage = Math.max(0, Math.round((Date.parse(bis) - Date.parse(von)) / 86400000) + 1);
  return (
    <Dialog
      offen={offen}
      titel={personId === nutzer.id ? 'Krank melden' : `Krankmeldung für ${name(p)}`}
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button type="button" className="fisp-button" disabled={bis < von} onClick={() => { aktionen.krankMelden(personId, von, bis, au); onSchliessen(); }}>
            Krankmeldung senden
          </button>
        </>
      }
    >
      <div className="formular">
        <div className="felder">
          <Feld label="Erster Krankheitstag" pflicht>{(pp) => <input type="date" className="fisp-input" {...pp} value={von} onChange={(e) => setVon(e.target.value)} />}</Feld>
          <Feld label="Voraussichtlich bis" pflicht>{(pp) => <input type="date" className="fisp-input" {...pp} value={bis} min={von} onChange={(e) => setBis(e.target.value)} />}</Feld>
        </div>
        <label className="fisp-check">
          <input type="checkbox" checked={au} onChange={(e) => setAu(e.target.checked)} /> Arbeitsunfähigkeitsbescheinigung liegt vor (eAU)
        </label>
        {tage > 3 && !au && <Meldung art="warning">Ab dem 4. Kalendertag ist eine ärztliche Bescheinigung nötig (EFZG §5). Die eAU ruft der Arbeitgeber bei der Krankenkasse ab.</Meldung>}
        <Meldung art="info">Gib keine Diagnose an. Das System speichert nur den Zeitraum; dein Team sieht lediglich „abwesend“.</Meldung>
      </div>
    </Dialog>
  );
}

// ---------- Arbeitstag bearbeiten bzw. Korrektur beantragen ----------

export function TagDialog({ offen, onSchliessen, personId, datum }: { offen: boolean; onSchliessen: () => void; personId: string; datum: ISODate }) {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const p = person(d, personId)!;
  const b = buchungAm(d, personId, datum);
  const [beginn, setBeginn] = useState('');
  const [ende, setEnde] = useState('');
  const [pausen, setPausen] = useState<{ von: string; bis: string }[]>([]);
  const [grund, setGrund] = useState('');
  const [versucht, setVersucht] = useState(false);

  useEffect(() => {
    if (!offen) return;
    setBeginn(b?.beginn != null ? fmtMin(b.beginn) : '');
    setEnde(b?.ende != null ? fmtMin(b.ende) : '');
    setPausen(b?.pausen.map((x) => ({ von: fmtMin(x.von), bis: fmtMin(x.bis) })) ?? []);
    setGrund('');
    setVersucht(false);
  }, [offen, b]);

  const recht = korrekturrecht(d, p, datum, heute);
  const hr = istPersonal(d, nutzer.id);
  const eigen = personId === nutzer.id;
  const modus: 'direkt' | 'antrag' | 'gesperrt' = recht === 'personal' ? (hr && !eigen ? 'direkt' : hr && eigen ? 'antrag' : 'gesperrt') : eigen ? (recht === 'selbst' ? 'direkt' : 'antrag') : hr ? 'direkt' : 'gesperrt';

  const pb = parseMin(beginn);
  const pe = parseMin(ende);
  const pp: Pause[] = pausen.map((x) => ({ von: parseMin(x.von) ?? -1, bis: parseMin(x.bis) ?? -1 }));
  const fehler: string[] = [];
  if (beginn && pb === null) fehler.push('Kommen: Uhrzeit im Format hh:mm angeben.');
  if (ende && pe === null) fehler.push('Gehen: Uhrzeit im Format hh:mm angeben.');
  if (pb !== null && pe !== null && pe <= pb) fehler.push('Gehen muss nach Kommen liegen. Arbeit über Mitternacht bitte auf zwei Tage aufteilen.');
  pp.forEach((x, i) => {
    if (x.von < 0 || x.bis < 0) fehler.push(`Pause ${i + 1}: Uhrzeiten im Format hh:mm angeben.`);
    else if (x.bis <= x.von) fehler.push(`Pause ${i + 1}: Ende muss nach Beginn liegen.`);
    else if (pb !== null && pe !== null && (x.von < pb || x.bis > pe)) fehler.push(`Pause ${i + 1} liegt außerhalb der Arbeitszeit.`);
  });
  if (!grund.trim() && (b || modus === 'antrag')) fehler.push('Bitte eine Begründung angeben.');

  const vorschau =
    pb !== null && pe !== null && pe > pb && fehler.every((f) => f.startsWith('Bitte'))
      ? (() => {
          const tmp = { id: 'tmp', personId, datum, beginn: pb, ende: pe, pausen: pp, art: 'nachtrag' as const, versionen: [] };
          const g = GRENZEN[p.profil];
          const par = parameterFuer(d, p, datum);
          return {
            a: werteTagAus(tmp, g, par),
            befunde: pruefeTag({ buchung: tmp, vortag: buchungAm(d, personId, addTage(datum, -1)), grenzen: g, parameter: par, wochentag: wochentag(datum), feiertag: feiertagName(datum, standortLand(d, p)), istVergangen: datum < heute }),
          };
        })()
      : null;

  const speichern = () => {
    setVersucht(true);
    if (fehler.length) return;
    const pausenSortiert = [...pp].sort((a, c) => a.von - c.von);
    if (modus === 'direkt') aktionen.tagSpeichern(personId, datum, pb, pe, pausenSortiert, grund);
    else aktionen.antragStellen({ personId, art: 'korrektur', von: datum, bis: datum, begruendung: grund, korrektur: { datum, beginn: pb, ende: pe, pausen: pausenSortiert } });
    onSchliessen();
  };

  return (
    <Dialog
      offen={offen}
      titel={`${b ? 'Arbeitstag bearbeiten' : 'Arbeitstag nachtragen'}: ${fmtDatum(datum)}`}
      onSchliessen={onSchliessen}
      fuss={
        modus === 'gesperrt' ? (
          <button type="button" className="fisp-button" onClick={onSchliessen}>Schließen</button>
        ) : (
          <>
            <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
            <button type="button" className="fisp-button" onClick={speichern}>{modus === 'antrag' ? 'Korrektur beantragen' : 'Speichern'}</button>
          </>
        )
      }
    >
      <div className="formular">
        {!eigen && <p><strong>{name(p)}</strong></p>}
        {modus === 'antrag' && <Meldung art="info" titel="Korrekturantrag">Die Frist für eigene Korrekturen ({parameterFuer(d, p, heute).korrekturfristTage} Tage) ist abgelaufen. Die Änderung wird erst nach Genehmigung durch die Führungskraft wirksam.</Meldung>}
        {modus === 'gesperrt' && <Meldung art="warning" titel="Monat abgeschlossen">Änderungen an diesem Tag nimmt nur noch die Personalabteilung vor.</Meldung>}
        {modus === 'direkt' && recht === 'personal' && <Meldung art="warning">Der Monat ist abgeschlossen. Als Personalabteilung korrigierst du direkt; die Änderung wird im Audit-Log vermerkt.</Meldung>}
        <fieldset disabled={modus === 'gesperrt'} className="formular">
          <div className="felder">
            <Feld label="Kommen" hinweis="hh:mm">{(x) => <input className="fisp-input" inputMode="numeric" placeholder="08:00" {...x} value={beginn} onChange={(e) => setBeginn(e.target.value)} />}</Feld>
            <Feld label="Gehen" hinweis="hh:mm">{(x) => <input className="fisp-input" inputMode="numeric" placeholder="16:30" {...x} value={ende} onChange={(e) => setEnde(e.target.value)} />}</Feld>
          </div>
          <fieldset>
            <legend>Pausen</legend>
            <div className="stapel" style={{ gap: 8 }}>
              {pausen.map((x, i) => (
                <div key={i} className="zeile" style={{ flexWrap: 'nowrap' }}>
                  <input className="fisp-input" aria-label={`Pause ${i + 1} von`} inputMode="numeric" value={x.von} onChange={(e) => setPausen(pausen.map((y, j) => (j === i ? { ...y, von: e.target.value } : y)))} />
                  <span aria-hidden="true">–</span>
                  <input className="fisp-input" aria-label={`Pause ${i + 1} bis`} inputMode="numeric" value={x.bis} onChange={(e) => setPausen(pausen.map((y, j) => (j === i ? { ...y, bis: e.target.value } : y)))} />
                  <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" aria-label={`Pause ${i + 1} entfernen`} onClick={() => setPausen(pausen.filter((_, j) => j !== i))}>
                    <Icon name="schliessen" />
                  </button>
                </div>
              ))}
              <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" style={{ justifySelf: 'start' }} onClick={() => setPausen([...pausen, { von: '12:00', bis: '12:30' }])}>
                <Icon name="plus" /> Pause hinzufügen
              </button>
            </div>
          </fieldset>
          <Feld label="Begründung" pflicht={!!b || modus === 'antrag'} hinweis="Wird mit der Änderung gespeichert.">
            {(x) => <input className="fisp-input" {...x} value={grund} onChange={(e) => setGrund(e.target.value)} />}
          </Feld>
        </fieldset>
        {vorschau && (
          <div aria-live="polite">
            <p className="klein">
              Arbeitszeit <strong>{fmtDauer(vorschau.a.netto)}</strong>
              {vorschau.a.abzug > 0 && `, davon ${vorschau.a.abzug} min automatischer Pausenabzug`}
              {vorschau.a.ausserhalbRahmen > 0 && `, ${vorschau.a.ausserhalbRahmen} min außerhalb der Rahmenzeit`}
            </p>
            {vorschau.befunde.length > 0 && (
              <Meldung art="warning" titel="Hinweis: Diese Buchung verletzt Regeln">
                <ul className="fehlerliste">{vorschau.befunde.map((f) => <li key={f.regel}>{REGEL_INFO[f.regel].titel}: {f.detail}</li>)}</ul>
                Du kannst trotzdem speichern. Die Erfassung muss die tatsächliche Arbeitszeit zeigen; deine Führungskraft wird informiert.
              </Meldung>
            )}
          </div>
        )}
        {versucht && fehler.length > 0 && (
          <Meldung art="danger" titel="Bitte prüfen">
            <ul className="fehlerliste">{fehler.map((f) => <li key={f}>{f}</li>)}</ul>
          </Meldung>
        )}
        {b && b.versionen.length > 0 && (
          <details>
            <summary>Änderungshistorie ({b.versionen.length})</summary>
            <ol className="versionen">
              {b.versionen.map((v, i) => (
                <li key={i}>
                  {new Date(v.am).toLocaleString('de-DE')}, {name(person(d, v.von))}: {v.grund}
                  {v.vorher && ` (vorher ${fmtMin(v.vorher.beginn)}–${fmtMin(v.vorher.ende)})`}
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </Dialog>
  );
}
