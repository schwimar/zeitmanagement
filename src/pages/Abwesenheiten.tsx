import { useState } from 'react';
import { ampelUrlaub, gleittageImMonat, istArbeitstag, parameterFuer, urlaubskonto } from '../domain/konto';
import { fuehrungskraft, name, person } from '../domain/organisation';
import type { Antrag } from '../domain/types';
import { ART_NAME, STATUS_NAME } from '../domain/workflow';
import { fmtDatum, fmtMin, tageZwischen } from '../domain/zeit';
import { useStore } from '../state/store';
import { AntragDialog, KrankDialog } from '../ui/Dialoge';
import { Ampel, Badge, Icon, Karte, Kennzahl, Seitenkopf, Tabelle } from '../ui/bausteine';

const statusArt = (s: Antrag['status']) => (s === 'genehmigt' ? 'success' : s === 'abgelehnt' ? 'danger' : s === 'zurueckgezogen' ? 'neutral' : 'info') as 'success' | 'danger' | 'neutral' | 'info';

export function Abwesenheiten() {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const [dialog, setDialog] = useState<null | 'antrag' | 'krank'>(null);
  const jahr = Number(heute.slice(0, 4));
  const u = urlaubskonto(d, nutzer, jahr, heute);
  const par = parameterFuer(d, nutzer, heute);
  const antraege = d.antraege.filter((a) => a.personId === nutzer.id).sort((a, b) => b.von.localeCompare(a.von));
  const krank = d.krankmeldungen.filter((k) => k.personId === nutzer.id).sort((a, b) => b.von.localeCompare(a.von));
  const fk = fuehrungskraft(d, nutzer.id);
  const tageImAntrag = (a: Antrag) => (a.halbtag ? 0.5 : tageZwischen(a.von, a.bis).filter((t) => istArbeitstag(d, nutzer, t)).length);

  return (
    <>
      <Seitenkopf titel="Abwesenheiten" untertitel={`Urlaub, Gleittage, Sonderurlaub und Krankmeldungen. Genehmigung durch ${fk ? name(fk) : 'die Personalabteilung'}.`}>
        <button type="button" className="fisp-button" onClick={() => setDialog('antrag')}>
          <Icon name="plus" /> Neuer Antrag
        </button>
        <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setDialog('krank')}>
          Krank melden
        </button>
      </Seitenkopf>

      <div className="stapel">
        <Karte titel={`Urlaubskonto ${jahr}`} aktion={<Ampel wert={ampelUrlaub(u, heute, par)} />}>
          <div className="zeile" style={{ gap: 40 }}>
            <Kennzahl wert={u.anspruch} label={`Anspruch${nutzer.schwerbehindert ? ' inkl. 5 Tage Zusatzurlaub' : ''}`} />
            {u.uebertrag > 0 && <Kennzahl wert={u.uebertrag} label={`Übertrag (verfällt ${fmtDatum(u.verfallAm!)})`} />}
            <Kennzahl wert={u.genommen} label="genommen" />
            <Kennzahl wert={u.geplant} label="genehmigt, geplant" />
            <Kennzahl wert={u.beantragt} label="beantragt" />
            <Kennzahl wert={u.rest} label="noch nicht verplant" />
          </div>
          <p className="leise klein">
            Nicht genommener Urlaub kann bis {par.uebertragBis.split('-').reverse().join('.')}. des Folgejahres übertragen werden und verfällt danach (BUrlG §7). Gleittage im laufenden Monat: {gleittageImMonat(d, nutzer.id, heute)} von {par.gleittageProMonat}.
          </p>
        </Karte>

        <Tabelle titel="Meine Anträge">
          <thead>
            <tr>
              <th scope="col">Art</th>
              <th scope="col">Zeitraum</th>
              <th scope="col" className="num">Tage</th>
              <th scope="col">Status</th>
              <th scope="col">Entscheidung</th>
              <th scope="col"><span className="sr-only">Aktionen</span></th>
            </tr>
          </thead>
          <tbody>
            {antraege.map((a) => {
              const e = a.entscheidungen[a.entscheidungen.length - 1];
              return (
                <tr key={a.id}>
                  <td>
                    {ART_NAME[a.art]}
                    {a.sonderartId && <div className="klein leise">{d.sonderurlaubsarten.find((s) => s.id === a.sonderartId)?.name}</div>}
                    {a.korrektur && <div className="klein leise">neu: {fmtMin(a.korrektur.beginn)}–{fmtMin(a.korrektur.ende)}</div>}
                  </td>
                  <td>{fmtDatum(a.von)}{a.bis !== a.von && ` – ${fmtDatum(a.bis)}`}{a.halbtag && ' (halber Tag)'}</td>
                  <td className="num">{a.art === 'korrektur' ? '–' : tageImAntrag(a)}</td>
                  <td><Badge art={statusArt(a.status)}>{STATUS_NAME[a.status]}</Badge></td>
                  <td className="klein">
                    {e && e.vonId !== 'system' ? (
                      <>
                        {name(person(d, e.vonId))}
                        {e.inVertretungFuer && ` (in Vertretung für ${name(person(d, e.inVertretungFuer))})`}
                        {e.begruendung && <div className="leise">„{e.begruendung}“</div>}
                      </>
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="aktionen">
                    {(a.status === 'offen' || a.status === 'stufe2') && (
                      <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={() => aktionen.antragZurueckziehen(a.id)}>
                        Zurückziehen
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Tabelle>

        <Tabelle titel="Meine Krankmeldungen">
          <thead>
            <tr>
              <th scope="col">Zeitraum</th>
              <th scope="col" className="num">Kalendertage</th>
              <th scope="col">Bescheinigung</th>
              <th scope="col">Führungskraft</th>
            </tr>
          </thead>
          <tbody>
            {krank.length === 0 && (
              <tr><td colSpan={4} className="leise">Keine Krankmeldungen.</td></tr>
            )}
            {krank.map((k) => (
              <tr key={k.id}>
                <td>{fmtDatum(k.von)} – {fmtDatum(k.bis)}</td>
                <td className="num">{tageZwischen(k.von, k.bis).length}</td>
                <td>{k.auVorhanden ? 'liegt vor' : tageZwischen(k.von, k.bis).length > 3 ? <Badge art="warning">fehlt</Badge> : 'nicht nötig'}</td>
                <td>{k.kenntnisGenommen ? 'zur Kenntnis genommen' : 'noch nicht gesehen'}</td>
              </tr>
            ))}
          </tbody>
        </Tabelle>
      </div>

      <AntragDialog offen={dialog === 'antrag'} onSchliessen={() => setDialog(null)} />
      <KrankDialog offen={dialog === 'krank'} onSchliessen={() => setDialog(null)} personId={nutzer.id} />
    </>
  );
}
