import { useState } from 'react';
import { abwesenheitAm, buchungAm, istArbeitstag, urlaubskonto } from '../domain/konto';
import { direktUnterstellte, fuehrungskraft, geleiteteOEs, istFuehrungskraft, istPersonal, name, oe, person, personenInOE } from '../domain/organisation';
import type { Antrag } from '../domain/types';
import { ART_NAME, STATUS_NAME, entscheidungsrecht, offeneAntraegeFuer } from '../domain/workflow';
import { addTage, fmtDatum, fmtMin, tageZwischen } from '../domain/zeit';
import { useStore } from '../state/store';
import { Badge, Dialog, Feld, Karte, Leer, Meldung, Seitenkopf, Tabelle } from '../ui/bausteine';

export function Genehmigungen() {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const [entscheidung, setEntscheidung] = useState<{ antrag: Antrag; ergebnis: 'genehmigt' | 'abgelehnt' } | null>(null);
  const [begruendung, setBegruendung] = useState('');
  const [versucht, setVersucht] = useState(false);
  const offen = offeneAntraegeFuer(d, nutzer.id, heute).sort((a, b) => a.von.localeCompare(b.von));
  const krank = d.krankmeldungen.filter((k) => !k.kenntnisGenommen && fuehrungskraft(d, k.personId)?.id === nutzer.id);
  const anfragen = Object.values(
    d.planungen
      .filter((p) => p.status === 'angefragt' && fuehrungskraft(d, p.personId)?.id === nutzer.id)
      .reduce<Record<string, { projektId: string; personId: string; von: string; wochen: number; stunden: number; angefragtVon?: string }>>((acc, p) => {
        const k = p.projektId + p.personId;
        acc[k] ??= { projektId: p.projektId, personId: p.personId, von: p.woche, wochen: 0, stunden: p.stunden, angefragtVon: p.angefragtVon };
        acc[k].wochen++;
        return acc;
      }, {}),
  );
  const verlauf = d.antraege
    .filter((a) => a.entscheidungen.some((e) => e.vonId === nutzer.id))
    .sort((a, b) => (b.entscheidungen.at(-1)?.am ?? '').localeCompare(a.entscheidungen.at(-1)?.am ?? ''))
    .slice(0, 15);

  const bestaetigen = () => {
    setVersucht(true);
    if (!entscheidung) return;
    if (entscheidung.ergebnis === 'abgelehnt' && !begruendung.trim()) return;
    aktionen.entscheiden(entscheidung.antrag.id, entscheidung.ergebnis, begruendung);
    setEntscheidung(null);
  };

  return (
    <>
      <Seitenkopf titel="Genehmigungen" untertitel="Anträge, Krankmeldungen und Projektanfragen, über die du entscheidest." />
      <div className="stapel">
        <Karte titel={`Offene Anträge (${offen.length})`}>
          {offen.length === 0 ? (
            <Leer>Keine offenen Anträge. Gut gemacht.</Leer>
          ) : (
            <div className="stapel">
              {offen.map((a) => (
                <AntragKarte key={a.id} antrag={a} onEntscheiden={(ergebnis) => { setEntscheidung({ antrag: a, ergebnis }); setBegruendung(''); setVersucht(false); }} />
              ))}
            </div>
          )}
        </Karte>

        {krank.length > 0 && (
          <Karte titel="Krankmeldungen zur Kenntnis">
            <ul className="stapel" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {krank.map((k) => (
                <li key={k.id} className="zeile zeile--zwischen">
                  <span>
                    <strong>{name(person(d, k.personId))}</strong>: {fmtDatum(k.von)} – {fmtDatum(k.bis)}
                    {k.auVorhanden ? ', Bescheinigung liegt vor' : ''}
                  </span>
                  <button type="button" className="fisp-button fisp-button--klein" onClick={() => aktionen.kenntnisNehmen(k.id)}>Zur Kenntnis genommen</button>
                </li>
              ))}
            </ul>
          </Karte>
        )}

        {anfragen.length > 0 && (
          <Karte titel="Projektanfragen für dein Team">
            <ul className="stapel" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {anfragen.map((x) => {
                const prj = d.projekte.find((p) => p.id === x.projektId);
                return (
                  <li key={x.projektId + x.personId} className="zeile zeile--zwischen">
                    <span>
                      <strong>{name(person(d, x.angefragtVon ?? ''))}</strong> möchte <strong>{name(person(d, x.personId))}</strong> für {prj?.kuerzel} ({prj?.name}) einplanen: {x.stunden} h/Woche, {x.wochen} Wochen ab {fmtDatum(x.von)}.
                    </span>
                    <span className="knopfgruppe">
                      <button type="button" className="fisp-button fisp-button--klein" onClick={() => aktionen.anfrageBeantworten(x.projektId, x.personId, true)}>Bestätigen</button>
                      <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" onClick={() => aktionen.anfrageBeantworten(x.projektId, x.personId, false)}>Ablehnen</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Karte>
        )}

        {(istFuehrungskraft(d, nutzer.id) || istPersonal(d, nutzer.id)) && <Stellvertretungen />}

        <Tabelle titel="Zuletzt entschieden">
          <thead>
            <tr><th scope="col">Person</th><th scope="col">Art</th><th scope="col">Zeitraum</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {verlauf.length === 0 && <tr><td colSpan={4} className="leise">Noch keine Entscheidungen.</td></tr>}
            {verlauf.map((a) => (
              <tr key={a.id}>
                <td>{name(person(d, a.personId))}</td>
                <td>{ART_NAME[a.art]}</td>
                <td>{fmtDatum(a.von)}{a.bis !== a.von && ` – ${fmtDatum(a.bis)}`}</td>
                <td><Badge art={a.status === 'genehmigt' ? 'success' : a.status === 'abgelehnt' ? 'danger' : 'info'}>{STATUS_NAME[a.status]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </Tabelle>
      </div>

      <Dialog
        offen={!!entscheidung}
        titel={entscheidung?.ergebnis === 'genehmigt' ? 'Antrag genehmigen' : 'Antrag ablehnen'}
        onSchliessen={() => setEntscheidung(null)}
        fuss={
          <>
            <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setEntscheidung(null)}>Abbrechen</button>
            <button type="button" className={`fisp-button ${entscheidung?.ergebnis === 'abgelehnt' ? 'fisp-button--danger' : ''}`} onClick={bestaetigen}>
              {entscheidung?.ergebnis === 'genehmigt' ? 'Genehmigen' : 'Ablehnen'}
            </button>
          </>
        }
      >
        {entscheidung && (
          <div className="formular">
            <p>
              {ART_NAME[entscheidung.antrag.art]} von <strong>{name(person(d, entscheidung.antrag.personId))}</strong>, {fmtDatum(entscheidung.antrag.von)}
              {entscheidung.antrag.bis !== entscheidung.antrag.von && ` – ${fmtDatum(entscheidung.antrag.bis)}`}
            </p>
            <Feld label="Begründung" pflicht={entscheidung.ergebnis === 'abgelehnt'} fehler={versucht && entscheidung.ergebnis === 'abgelehnt' && !begruendung.trim() ? 'Eine Ablehnung braucht eine Begründung.' : undefined}>
              {(p) => <textarea className="fisp-input" {...p} rows={3} value={begruendung} onChange={(e) => setBegruendung(e.target.value)} />}
            </Feld>
          </div>
        )}
      </Dialog>
    </>
  );
}

function AntragKarte({ antrag: a, onEntscheiden }: { antrag: Antrag; onEntscheiden: (e: 'genehmigt' | 'abgelehnt') => void }) {
  const { daten: d, nutzer, heute } = useStore();
  const p = person(d, a.personId)!;
  const recht = entscheidungsrecht(d, nutzer.id, a, heute);
  const tage = tageZwischen(a.von, a.bis).filter((t) => istArbeitstag(d, p, t));
  const kollegen = personenInOE(d, p.oeId, false).filter((x) => x.id !== p.id);
  const parallel = new Set(kollegen.filter((x) => tage.some((t) => abwesenheitAm(d, x.id, t, true))).map((x) => x.id)).size;
  const u = a.art === 'urlaub' ? urlaubskonto(d, p, Number(a.von.slice(0, 4)), heute) : null;
  const b = a.korrektur ? buchungAm(d, a.personId, a.korrektur.datum) : undefined;
  const team = oe(d, p.oeId);
  return (
    <article className="ampelkarte" aria-label={`${ART_NAME[a.art]} von ${name(p)}`}>
      <div className="zeile zeile--zwischen">
        <div>
          <strong style={{ fontSize: 17 }}>{name(p)}</strong> <span className="leise">· {team?.name}</span>
          <div>
            {ART_NAME[a.art]}
            {a.sonderartId && ` (${d.sonderurlaubsarten.find((s) => s.id === a.sonderartId)?.name})`}: {fmtDatum(a.von)}
            {a.bis !== a.von && ` – ${fmtDatum(a.bis)}`}
            {a.halbtag && ', halber Tag'}
            {a.art !== 'korrektur' && ` · ${a.halbtag ? 0.5 : tage.length} Arbeitstag(e)`}
          </div>
        </div>
        <div className="zeile" style={{ gap: 8 }}>
          {a.status === 'stufe2' && <Badge art="info">2. Stufe</Badge>}
          {recht.inVertretungFuer && <Badge art="warning">in Vertretung für {name(person(d, recht.inVertretungFuer))}</Badge>}
        </div>
      </div>
      {a.begruendung && <p className="leise">„{a.begruendung}“</p>}
      {a.korrektur && (
        <p className="klein">
          Bisher: {b ? `${fmtMin(b.beginn)}–${fmtMin(b.ende)}, Pausen ${b.pausen.map((x) => `${fmtMin(x.von)}–${fmtMin(x.bis)}`).join(', ') || 'keine'}` : 'keine Buchung'}
          <br />
          Neu: {fmtMin(a.korrektur.beginn)}–{fmtMin(a.korrektur.ende)}, Pausen {a.korrektur.pausen.map((x) => `${fmtMin(x.von)}–${fmtMin(x.bis)}`).join(', ') || 'keine'}
        </p>
      )}
      {a.art !== 'korrektur' && (
        <p className="klein">
          {parallel === 0 ? 'Im Zeitraum ist niemand sonst aus dem Team abwesend.' : `Im Zeitraum sind ${parallel} von ${kollegen.length} Personen aus dem Team ganz oder teilweise abwesend.`}
          {u && ` Resturlaub nach Genehmigung: ${u.rest - (a.halbtag ? 0.5 : tage.length)} Tage.`}
        </p>
      )}
      {a.von < heute && a.art !== 'korrektur' && <Meldung art="info">Der Zeitraum hat bereits begonnen.</Meldung>}
      <div className="knopfgruppe">
        <button type="button" className="fisp-button fisp-button--klein" onClick={() => onEntscheiden('genehmigt')}>Genehmigen</button>
        <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" onClick={() => onEntscheiden('abgelehnt')}>Ablehnen</button>
      </div>
    </article>
  );
}

function Stellvertretungen() {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const hr = istPersonal(d, nutzer.id);
  const fuehrungskraefte = d.personen.filter((p) => geleiteteOEs(d, p.id).length > 0);
  const [fuer, setFuer] = useState(istFuehrungskraft(d, nutzer.id) ? nutzer.id : fuehrungskraefte[0].id);
  const kandidaten = d.personen.filter((p) => p.id !== fuer && (geleiteteOEs(d, p.id).length > 0 || direktUnterstellte(d, fuer).some((x) => x.id === p.id)));
  const [vertretung, setVertretung] = useState('');
  const [von, setVon] = useState(heute);
  const [bis, setBis] = useState(addTage(heute, 7));
  const liste = d.stellvertretungen.filter((s) => hr || s.fuerId === nutzer.id || s.vertretungId === nutzer.id).sort((a, b) => a.von.localeCompare(b.von));
  return (
    <Karte titel="Stellvertretungen">
      <p className="leise klein">Eine Vertretung darf im Zeitraum alle Anträge entscheiden, für die die vertretene Führungskraft zuständig ist. Jede Entscheidung vermerkt die Vertretung.</p>
      <Tabelle titel="Eingetragene Stellvertretungen" versteckterTitel>
        <thead><tr><th scope="col">Führungskraft</th><th scope="col">Vertretung</th><th scope="col">Zeitraum</th><th scope="col"><span className="sr-only">Aktionen</span></th></tr></thead>
        <tbody>
          {liste.length === 0 && <tr><td colSpan={4} className="leise">Keine Stellvertretungen.</td></tr>}
          {liste.map((s) => (
            <tr key={s.id}>
              <td>{name(person(d, s.fuerId))}</td>
              <td>{name(person(d, s.vertretungId))}</td>
              <td>{fmtDatum(s.von)} – {fmtDatum(s.bis)} {s.von <= heute && heute <= s.bis && <Badge art="success">aktiv</Badge>}</td>
              <td className="aktionen">
                {(hr || s.fuerId === nutzer.id) && (
                  <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={() => aktionen.stellvertretungEntfernen(s.id)}>Entfernen</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
      <form className="felder" style={{ alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); if (vertretung && bis >= von) aktionen.stellvertretungAnlegen(fuer, vertretung, von, bis); }}>
        {hr && (
          <Feld label="Für">
            {(p) => (
              <select className="fisp-input" {...p} value={fuer} onChange={(e) => setFuer(e.target.value)}>
                {fuehrungskraefte.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
              </select>
            )}
          </Feld>
        )}
        <Feld label="Vertretung">
          {(p) => (
            <select className="fisp-input" {...p} value={vertretung} onChange={(e) => setVertretung(e.target.value)}>
              <option value="">Bitte wählen</option>
              {kandidaten.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
            </select>
          )}
        </Feld>
        <Feld label="Von">{(p) => <input type="date" className="fisp-input" {...p} value={von} onChange={(e) => setVon(e.target.value)} />}</Feld>
        <Feld label="Bis">{(p) => <input type="date" className="fisp-input" {...p} value={bis} min={von} onChange={(e) => setBis(e.target.value)} />}</Feld>
        <div className="fisp-field"><button type="submit" className="fisp-button" disabled={!vertretung}>Hinzufügen</button></div>
      </form>
    </Karte>
  );
}
