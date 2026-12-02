import { useMemo, useState } from 'react';
import { ABW_NAME, konto, parameterFuer, tag } from '../domain/konto';
import { darfDetailsSehen, istPersonal, name, person, unterstellte } from '../domain/organisation';
import { GRENZEN, REGEL_INFO, werteTagAus } from '../domain/regeln';
import type { ISODate } from '../domain/types';
import { korrekturrecht, monatGesperrt } from '../domain/workflow';
import { addMonate, fmtDatumKurz, fmtDauer, fmtMin, fmtMonat, monatsanfang, monatsende, tagKurz, tageZwischen } from '../domain/zeit';
import { useStore } from '../state/store';
import { TagDialog } from '../ui/Dialoge';
import { Badge, Dialog, Feld, Icon, Karte, Kennzahl, Meldung, Seitenkopf, Tabelle } from '../ui/bausteine';

export function Zeiterfassung() {
  const { daten: d, nutzer, heute } = useStore();
  const [monat, setMonat] = useState(monatsanfang(heute));
  const [personId, setPersonId] = useState(nutzer.id);
  const [bearbeite, setBearbeite] = useState<ISODate | null>(null);
  const [projekttag, setProjekttag] = useState<ISODate | null>(null);

  const auswahl = useMemo(() => {
    const l = istPersonal(d, nutzer.id) ? d.personen : [nutzer, ...unterstellte(d, nutzer.id)];
    return l.filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i);
  }, [d, nutzer]);
  const pid = darfDetailsSehen(d, nutzer.id, personId) ? personId : nutzer.id;
  const p = person(d, pid)!;
  const eigen = pid === nutzer.id;
  const darfBearbeiten = eigen || istPersonal(d, nutzer.id);

  const bis = monatsende(monat) < heute ? monatsende(monat) : heute;
  const tage = monat <= heute ? tageZwischen(monat, bis).reverse() : [];
  const k = konto(d, pid, bis);
  const mon = k.monate[k.monate.length - 1];
  const gesperrt = monatGesperrt(d, p, monat, heute);
  const par = parameterFuer(d, p, heute);
  const verstoesse = d.verstoesse.filter((v) => v.personId === pid && v.status !== 'entfallen' && v.datum >= monat && v.datum <= bis);
  const offeneKorrekturen = d.antraege.filter((a) => a.personId === pid && a.art === 'korrektur' && (a.status === 'offen' || a.status === 'stufe2'));
  const hatProjekte = d.planungen.some((x) => x.personId === pid && x.status === 'aktiv');

  return (
    <>
      <Seitenkopf titel="Zeiterfassung" untertitel={eigen ? 'Kommen, Gehen und Pausen je Arbeitstag. Fehlbuchungen korrigierst du hier.' : `Buchungen von ${name(p)}`}>
        {auswahl.length > 1 && (
          <label className="zeile" style={{ gap: 8 }}>
            <span className="fett">Person</span>
            <select className="fisp-input" style={{ width: 'auto' }} value={pid} onChange={(e) => setPersonId(e.target.value)}>
              {auswahl.map((x) => <option key={x.id} value={x.id}>{name(x)}{x.id === nutzer.id ? ' (ich)' : ''}</option>)}
            </select>
          </label>
        )}
      </Seitenkopf>

      <div className="stapel">
        <Karte>
          <div className="zeile zeile--zwischen">
            <div className="zeile">
              <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Vorheriger Monat" onClick={() => setMonat(addMonate(monat, -1))} disabled={monat <= d.aufzeichnungAb}>
                <Icon name="links" />
              </button>
              <h2 style={{ fontSize: 22, fontWeight: 400, minWidth: 170, textAlign: 'center' }} aria-live="polite">{fmtMonat(monat)}</h2>
              <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Nächster Monat" onClick={() => setMonat(addMonate(monat, 1))} disabled={monat >= monatsanfang(heute)}>
                <Icon name="rechts" />
              </button>
            </div>
            <Badge art={gesperrt ? 'neutral' : 'info'}>{gesperrt ? 'Monat abgeschlossen' : `Abschluss am ${par.abschlussTag}. ${fmtMonat(addMonate(monat, 1))}`}</Badge>
          </div>
          <div className="zeile" style={{ gap: 40, marginTop: 8 }}>
            <Kennzahl wert={fmtDauer(mon?.soll ?? 0)} label="Soll im Monat" />
            <Kennzahl wert={fmtDauer(mon?.ist ?? 0)} label="Ist im Monat" />
            <Kennzahl wert={fmtDauer((mon?.ist ?? 0) - (mon?.soll ?? 0), true)} label="Saldo des Monats" />
            <Kennzahl wert={fmtDauer(k.saldo, true)} label={`Zeitkonto am ${fmtDatumKurz(bis)}`} />
          </div>
          {mon?.gekappt ? <Meldung art="warning">Am Monatsende wurden {fmtDauer(mon.gekappt)} gekappt (Obergrenze +{par.kontoMax} h).</Meldung> : null}
        </Karte>

        {offeneKorrekturen.length > 0 && (
          <Meldung art="info" titel={`${offeneKorrekturen.length} Korrekturantrag offen`}>
            {offeneKorrekturen.map((a) => `${fmtDatumKurz(a.von)}: ${a.begruendung}`).join(' · ')}
          </Meldung>
        )}
        {verstoesse.length > 0 && (
          <Meldung art="warning" titel={`${verstoesse.length} Regelverletzung(en) in diesem Monat`}>
            Die betroffenen Tage sind in der Tabelle markiert. {eigen ? 'Deine Führungskraft nimmt dazu Stellung.' : ''}
          </Meldung>
        )}

        <Tabelle titel={`Arbeitstage ${fmtMonat(monat)}`} versteckterTitel>
          <thead>
            <tr>
              <th scope="col">Tag</th>
              <th scope="col">Kommen</th>
              <th scope="col">Gehen</th>
              <th scope="col">Pausen</th>
              <th scope="col" className="num">Arbeitszeit</th>
              <th scope="col" className="num">Soll</th>
              <th scope="col" className="num">Saldo</th>
              <th scope="col">Hinweise</th>
              <th scope="col"><span className="sr-only">Aktionen</span></th>
            </tr>
          </thead>
          <tbody>
            {tage.map((t) => {
              const x = tag(d, p, t);
              const b = x.buchung;
              const a = b && b.ende !== null ? werteTagAus(b, GRENZEN[p.profil], parameterFuer(d, p, t)) : null;
              const tv = verstoesse.filter((v) => v.datum === t);
              const frei = x.soll === 0 && !b;
              const recht = korrekturrecht(d, p, t, heute);
              const pz = d.projektzeiten.filter((z) => z.personId === pid && z.datum === t).reduce((s, z) => s + z.minuten, 0);
              const laufend = t === heute && b && b.ende === null;
              return (
                <tr key={t} className={tv.some((v) => REGEL_INFO[v.regel].schutz) ? 'markiert' : undefined}>
                  <th scope="row">
                    {tagKurz(t)} {fmtDatumKurz(t)}
                  </th>
                  {frei && !x.abwesenheit ? (
                    <td colSpan={6} className="leise">{x.feiertag ?? 'arbeitsfrei'}</td>
                  ) : x.abwesenheit && !b ? (
                    <td colSpan={6}>
                      <Badge art={x.abwesenheit.art === 'krank' ? 'danger' : 'info'}>{ABW_NAME[x.abwesenheit.art]}{x.abwesenheit.halbtag ? ' (halber Tag)' : ''}</Badge>
                    </td>
                  ) : (
                    <>
                      <td className="num">{fmtMin(b?.beginn)}</td>
                      <td className="num">{laufend ? <Badge art="success">läuft</Badge> : fmtMin(b?.ende)}</td>
                      <td className="num">{b?.pausen.length ? b.pausen.map((y) => `${fmtMin(y.von)}–${fmtMin(y.bis)}`).join(', ') : '–'}{a && a.abzug > 0 && <div className="klein leise">+{a.abzug} min Abzug</div>}</td>
                      <td className="num">{a ? fmtDauer(a.netto) : '–'}{pz > 0 && <div className="klein leise">{fmtDauer(pz)} Projekt</div>}</td>
                      <td className="num">{fmtDauer(x.soll)}</td>
                      <td className="num">{laufend ? '–' : fmtDauer(x.ist - x.soll, true)}</td>
                    </>
                  )}
                  <td>
                    <div className="stapel" style={{ gap: 4 }}>
                      {tv.map((v) => (
                        <span key={v.id} title={v.detail}>
                          <Badge art={REGEL_INFO[v.regel].schutz ? 'danger' : 'warning'}>{REGEL_INFO[v.regel].titel}</Badge>
                        </span>
                      ))}
                      {b?.art === 'korrektur' && <Badge>korrigiert</Badge>}
                      {x.abwesenheit && b && <Badge art="info">{ABW_NAME[x.abwesenheit.art]}</Badge>}
                    </div>
                  </td>
                  <td className="aktionen">
                    {darfBearbeiten && !laufend && (
                      <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={() => setBearbeite(t)} aria-label={`${fmtDatumKurz(t)} ${recht === 'selbst' || !eigen ? 'bearbeiten' : recht === 'antrag' ? 'Korrektur beantragen' : 'ansehen'}`}>
                        {recht === 'personal' && !istPersonal(d, nutzer.id) ? 'Ansehen' : recht === 'antrag' && eigen ? 'Korrektur' : b ? 'Bearbeiten' : 'Nachtragen'}
                      </button>
                    )}
                    {eigen && hatProjekte && a && (
                      <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={() => setProjekttag(t)} aria-label={`Projektzeiten ${fmtDatumKurz(t)}`}>
                        Projekte
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Tabelle>
        {tage.length === 0 && <p className="leer">Für diesen Monat liegen noch keine Tage vor.</p>}
      </div>

      {bearbeite && <TagDialog offen onSchliessen={() => setBearbeite(null)} personId={pid} datum={bearbeite} />}
      {projekttag && <ProjektzeitDialog datum={projekttag} onSchliessen={() => setProjekttag(null)} />}
    </>
  );
}

function ProjektzeitDialog({ datum, onSchliessen }: { datum: ISODate; onSchliessen: () => void }) {
  const { daten: d, nutzer, aktionen } = useStore();
  const projekte = d.projekte.filter((prj) => d.planungen.some((x) => x.personId === nutzer.id && x.projektId === prj.id && x.status === 'aktiv'));
  const x = tag(d, nutzer, datum);
  const [werte, setWerte] = useState<Record<string, string>>(() =>
    Object.fromEntries(projekte.map((prj) => {
      const m = d.projektzeiten.find((z) => z.personId === nutzer.id && z.projektId === prj.id && z.datum === datum)?.minuten ?? 0;
      return [prj.id, m ? String(Math.round((m / 60) * 100) / 100).replace('.', ',') : ''];
    })),
  );
  const minuten = (s: string) => Math.round(Number((s || '0').replace(',', '.')) * 60);
  const summe = Object.values(werte).reduce((s, v) => s + (isNaN(minuten(v)) ? 0 : minuten(v)), 0);
  const zuViel = summe > x.netto;
  return (
    <Dialog
      offen
      titel={`Projektzeiten ${fmtDatumKurz(datum)}`}
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button
            type="button"
            className="fisp-button"
            disabled={zuViel}
            onClick={() => {
              for (const prj of projekte) aktionen.projektzeitBuchen(prj.id, datum, Math.max(0, minuten(werte[prj.id])));
              onSchliessen();
            }}
          >
            Speichern
          </button>
        </>
      }
    >
      <div className="formular">
        <p>Freiwillige Angabe für die Ressourcenplanung. Arbeitszeit an diesem Tag: <strong>{fmtDauer(x.netto)}</strong>.</p>
        {projekte.map((prj) => (
          <Feld key={prj.id} label={`${prj.kuerzel} · ${prj.name}`} hinweis="Stunden, z. B. 2,5">
            {(pp) => <input className="fisp-input" inputMode="decimal" {...pp} value={werte[prj.id]} onChange={(e) => setWerte({ ...werte, [prj.id]: e.target.value })} />}
          </Feld>
        ))}
        <p aria-live="polite" className={zuViel ? 'fett' : 'leise'} style={zuViel ? { color: 'var(--danger)' } : undefined}>
          Summe {fmtDauer(summe)}{zuViel ? ' – mehr als die Arbeitszeit des Tages.' : `, ohne Projekt ${fmtDauer(x.netto - summe)}.`}
        </p>
      </div>
    </Dialog>
  );
}
