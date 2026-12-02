import { useState } from 'react';
import { istPersonal, name, oe, person, unterstellte } from '../domain/organisation';
import { REGEL_INFO } from '../domain/regeln';
import type { Regel, Verstoss, VerstossStatus } from '../domain/types';
import { zustaendigkeit } from '../domain/verstoesse';
import { fmtDatum } from '../domain/zeit';
import { useStore } from '../state/store';
import { Badge, csvHerunterladen, Dialog, Feld, Icon, Leer, Seitenkopf, Tabelle } from '../ui/bausteine';

const STUFE = ['Führungskraft', '2. Ebene', '3. Ebene', '4. Ebene'];

export function Verstoesse() {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const hr = istPersonal(d, nutzer.id);
  const [status, setStatus] = useState<VerstossStatus | 'alle'>('offen');
  const [regel, setRegel] = useState<Regel | 'alle'>('alle');
  const [nurMeine, setNurMeine] = useState(!hr);
  const [fall, setFall] = useState<Verstoss | null>(null);
  const [text, setText] = useState('');
  const [versucht, setVersucht] = useState(false);

  const sichtbar = new Set(hr ? d.personen.map((p) => p.id) : unterstellte(d, nutzer.id).map((p) => p.id));
  const liste = d.verstoesse
    .filter((v) => sichtbar.has(v.personId))
    .filter((v) => status === 'alle' || v.status === status)
    .filter((v) => regel === 'alle' || v.regel === regel)
    .map((v) => ({ v, z: zustaendigkeit(d, v, heute) }))
    .filter(({ v, z }) => !nurMeine || v.status !== 'offen' || z.zustaendig?.id === nutzer.id)
    .sort((a, b) => b.z.stufe - a.z.stufe || b.v.datum.localeCompare(a.v.datum));
  const darfAbschliessen = (v: Verstoss) => v.status === 'offen' && (hr || zustaendigkeit(d, v, heute).zustaendig?.id === nutzer.id || unterstellte(d, nutzer.id).some((p) => p.id === v.personId));

  return (
    <>
      <Seitenkopf titel="Regelverletzungen" untertitel="Verstöße gegen Arbeitszeitgesetz und Betriebsvereinbarung. Ohne Stellungnahme eskaliert ein Fall nach 5 Arbeitstagen eine Ebene höher.">
        <button
          type="button"
          className="fisp-button fisp-button--secondary"
          onClick={() =>
            csvHerunterladen(
              'regelverletzungen.csv',
              ['Datum', 'Person', 'OE', 'Regel', 'Quelle', 'Detail', 'Status', 'Zuständig', 'Stellungnahme'],
              liste.map(({ v, z }) => [fmtDatum(v.datum), name(person(d, v.personId)), oe(d, person(d, v.personId)!.oeId)?.name ?? '', REGEL_INFO[v.regel].titel, REGEL_INFO[v.regel].quelle, v.detail, v.status, name(z.zustaendig), v.stellungnahme?.text ?? '']),
            )
          }
        >
          <Icon name="download" /> CSV
        </button>
      </Seitenkopf>
      <div className="stapel">
        <div className="felder" style={{ alignItems: 'end' }}>
          <Feld label="Status">
            {(p) => (
              <select className="fisp-input" {...p} value={status} onChange={(e) => setStatus(e.target.value as VerstossStatus | 'alle')}>
                <option value="offen">Offen</option>
                <option value="abgeschlossen">Abgeschlossen</option>
                <option value="entfallen">Entfallen (korrigiert)</option>
                <option value="alle">Alle</option>
              </select>
            )}
          </Feld>
          <Feld label="Regel">
            {(p) => (
              <select className="fisp-input" {...p} value={regel} onChange={(e) => setRegel(e.target.value as Regel | 'alle')}>
                <option value="alle">Alle Regeln</option>
                {(Object.keys(REGEL_INFO) as Regel[]).map((r) => <option key={r} value={r}>{REGEL_INFO[r].titel}</option>)}
              </select>
            )}
          </Feld>
          <label className="fisp-check fisp-field">
            <input type="checkbox" checked={nurMeine} onChange={(e) => setNurMeine(e.target.checked)} /> Nur Fälle, für die ich gerade zuständig bin
          </label>
        </div>

        {liste.length === 0 ? (
          <Leer>Keine Fälle für diese Auswahl.</Leer>
        ) : (
          <Tabelle titel={`${liste.length} Fälle`}>
            <thead>
              <tr>
                <th scope="col">Datum</th>
                <th scope="col">Person</th>
                <th scope="col">Regel</th>
                <th scope="col">Status</th>
                <th scope="col">Zuständig</th>
                <th scope="col"><span className="sr-only">Aktionen</span></th>
              </tr>
            </thead>
            <tbody>
              {liste.map(({ v, z }) => (
                <tr key={v.id}>
                  <td>{fmtDatum(v.datum)}</td>
                  <td>{name(person(d, v.personId))}<div className="klein leise">{oe(d, person(d, v.personId)!.oeId)?.name}</div></td>
                  <td>
                    <strong>{REGEL_INFO[v.regel].titel}</strong>
                    <div className="klein">{v.detail}</div>
                    <div className="klein leise">{REGEL_INFO[v.regel].quelle}</div>
                  </td>
                  <td>
                    {v.status === 'offen' && <Badge art={z.stufe > 0 ? 'danger' : 'warning'}>{z.stufe > 0 ? `eskaliert (${STUFE[z.stufe] ?? `${z.stufe + 1}. Ebene`})` : 'offen'}</Badge>}
                    {v.status === 'abgeschlossen' && <Badge art="success">abgeschlossen</Badge>}
                    {v.status === 'entfallen' && <Badge>entfallen</Badge>}
                    {v.stellungnahme && <div className="klein leise">„{v.stellungnahme.text}“ – {name(person(d, v.stellungnahme.vonId))}</div>}
                  </td>
                  <td>
                    {v.status === 'offen' ? (
                      <>
                        {name(z.zustaendig)}
                        <div className="klein leise">nächste Eskalation in {z.faelligAm} Arbeitstag(en)</div>
                      </>
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="aktionen">
                    {darfAbschliessen(v) && (
                      <button type="button" className="fisp-button fisp-button--klein" onClick={() => { setFall(v); setText(''); setVersucht(false); }}>
                        Stellungnahme
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabelle>
        )}
      </div>

      <Dialog
        offen={!!fall}
        titel="Stellungnahme und Abschluss"
        onSchliessen={() => setFall(null)}
        fuss={
          <>
            <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setFall(null)}>Abbrechen</button>
            <button type="button" className="fisp-button" onClick={() => { setVersucht(true); if (fall && text.trim()) { aktionen.stellungnahme(fall.id, text); setFall(null); } }}>Fall abschließen</button>
          </>
        }
      >
        {fall && (
          <div className="formular">
            <p>
              <strong>{REGEL_INFO[fall.regel].titel}</strong> bei {name(person(d, fall.personId))} am {fmtDatum(fall.datum)}.
              <br />
              <span className="leise">{fall.detail}</span>
            </p>
            <Feld label="Ursache und Maßnahme" pflicht hinweis="Zum Beispiel: Release-Einsatz, Ausgleich am Folgetag vereinbart." fehler={versucht && !text.trim() ? 'Bitte eine Stellungnahme eingeben.' : undefined}>
              {(p) => <textarea className="fisp-input" {...p} rows={4} value={text} onChange={(e) => setText(e.target.value)} />}
            </Feld>
          </div>
        )}
      </Dialog>
    </>
  );
}
