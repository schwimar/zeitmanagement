import { useMemo, useState } from 'react';
import { tag } from '../domain/konto';
import { name, person, unterstellte } from '../domain/organisation';
import type { ISODate, Person } from '../domain/types';
import { addTage, fmtDatum, fmtDatumKurz, kw, montag } from '../domain/zeit';
import { useStore } from '../state/store';
import { Badge, Dialog, Feld, Icon, Karte, Meldung, Segmente, Seitenkopf } from '../ui/bausteine';

function kapazitaet(d: ReturnType<typeof useStore>['daten'], p: Person, woche: ISODate): number {
  let m = 0;
  for (let i = 0; i < 7; i++) m += tag(d, p, addTage(woche, i)).soll;
  return m / 60;
}

function ist(d: ReturnType<typeof useStore>['daten'], personId: string, woche: ISODate, projektId?: string): number {
  const ende = addTage(woche, 6);
  return d.projektzeiten.filter((z) => z.personId === personId && z.datum >= woche && z.datum <= ende && (!projektId || z.projektId === projektId)).reduce((s, z) => s + z.minuten, 0) / 60;
}

const h = (x: number) => `${Math.round(x * 10) / 10}`.replace('.', ',');

export function Ressourcen() {
  const { daten: d, nutzer, heute } = useStore();
  const [ansicht, setAnsicht] = useState<'personen' | 'projekte'>('personen');
  const [start, setStart] = useState(addTage(montag(heute), -14));
  const [dialog, setDialog] = useState<null | 'projekt' | 'zuordnung'>(null);
  const wochen = useMemo(() => Array.from({ length: 10 }, (_, i) => addTage(start, 7 * i)), [start]);
  const team = unterstellte(d, nutzer.id);
  const meineProjekte = d.projekte.filter((prj) => prj.verantwortlichId === nutzer.id || d.planungen.some((x) => x.projektId === prj.id && team.some((p) => p.id === x.personId)));
  const [projektId, setProjektId] = useState(meineProjekte[0]?.id ?? '');

  return (
    <>
      <Seitenkopf titel="Ressourcenplanung" untertitel="Personen in Stunden pro Woche auf Projekte verplanen. Kapazität berücksichtigt Urlaub, Krankheit und Feiertage.">
        <button type="button" className="fisp-button" onClick={() => setDialog('zuordnung')}>
          <Icon name="plus" /> Person zuordnen
        </button>
        <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setDialog('projekt')}>
          Projekt anlegen
        </button>
      </Seitenkopf>
      <div className="stapel">
        <div className="zeile zeile--zwischen">
          <Segmente label="Ansicht" wert={ansicht} onWahl={setAnsicht} werte={[{ id: 'personen', text: 'Auslastung je Person' }, { id: 'projekte', text: 'Projekte' }]} />
          <div className="zeile">
            <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Vier Wochen zurück" onClick={() => setStart(addTage(start, -28))}><Icon name="links" /></button>
            <span className="fett">KW {kw(wochen[0])} – KW {kw(wochen[wochen.length - 1])}</span>
            <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Vier Wochen vor" onClick={() => setStart(addTage(start, 28))}><Icon name="rechts" /></button>
          </div>
        </div>
        {ansicht === 'personen' ? (
          <Auslastung wochen={wochen} personen={team} />
        ) : (
          <ProjektPlanung wochen={wochen} projekte={meineProjekte} projektId={projektId} setProjektId={setProjektId} />
        )}
      </div>
      <ProjektDialog offen={dialog === 'projekt'} onSchliessen={() => setDialog(null)} />
      <ZuordnungDialog offen={dialog === 'zuordnung'} onSchliessen={() => setDialog(null)} projekte={meineProjekte} />
    </>
  );
}

function Auslastung({ wochen, personen }: { wochen: ISODate[]; personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const aktuelleWoche = montag(heute);
  return (
    <Karte titel="Auslastung: geplante Stunden gegen Kapazität">
      <div className="fisp-tablewrap" role="region" aria-label="Auslastung je Person und Woche" tabIndex={0}>
        <table className="fisp-table">
          <caption className="sr-only">Geplante Projektstunden je Person und Woche im Verhältnis zur Kapazität</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              {wochen.map((w) => <th key={w} scope="col" className="num">KW {kw(w)}{w === aktuelleWoche && <div className="klein">aktuell</div>}</th>)}
            </tr>
          </thead>
          <tbody>
            {personen.map((p) => (
              <tr key={p.id}>
                <th scope="row">{name(p)}<div className="klein leise" style={{ fontWeight: 400 }}>{p.wochenstunden} h/Woche</div></th>
                {wochen.map((w) => {
                  const plan = d.planungen.filter((x) => x.personId === p.id && x.woche === w && x.status === 'aktiv').reduce((s, x) => s + x.stunden, 0);
                  const kap = kapazitaet(d, p, w);
                  const quote = kap ? plan / kap : plan ? 2 : 0;
                  const cls = quote > 1 ? 'ueber' : quote > 0.85 ? 'hoch' : 'ok';
                  const i = w < aktuelleWoche ? ist(d, p.id, w) : null;
                  return (
                    <td key={w} className="num">
                      {plan > 0 || kap < p.wochenstunden ? (
                        <>
                          <span className={`auslastung auslastung--${cls}`}>
                            {cls === 'ueber' && <span aria-hidden="true">▲ </span>}
                            {h(plan)}/{h(kap)}
                          </span>
                          <span className="sr-only">{cls === 'ueber' ? ', überbucht' : cls === 'hoch' ? ', hoch ausgelastet' : ''}</span>
                          {i !== null && <div className="klein leise">Ist {h(i)}</div>}
                        </>
                      ) : (
                        <span className="leise">–</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legende">
        <span><span className="auslastung auslastung--ok">bis 85 %</span></span>
        <span><span className="auslastung auslastung--hoch">86–100 %</span></span>
        <span><span className="auslastung auslastung--ueber">▲ überbucht</span></span>
        <span>Werte: geplant / Kapazität in Stunden. Ist = freiwillig gebuchte Projektzeit.</span>
      </div>
    </Karte>
  );
}

function ProjektPlanung({ wochen, projekte, projektId, setProjektId }: { wochen: ISODate[]; projekte: ReturnType<typeof useStore>['daten']['projekte']; projektId: string; setProjektId: (s: string) => void }) {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const prj = d.projekte.find((p) => p.id === projektId);
  const team = new Set(unterstellte(d, nutzer.id).map((p) => p.id));
  if (!prj) return <Meldung art="info">Noch keine Projekte. Lege ein Projekt an oder ordne Personen zu.</Meldung>;
  const personenIds = [...new Set(d.planungen.filter((x) => x.projektId === prj.id && x.status !== 'abgelehnt').map((x) => x.personId))];
  const darfPlanen = (pid: string) => prj.verantwortlichId === nutzer.id || team.has(pid);
  const aktuelleWoche = montag(heute);
  return (
    <Karte
      titel={`${prj.kuerzel} · ${prj.name}`}
      aktion={
        <select className="fisp-input" style={{ width: 'auto' }} aria-label="Projekt wählen" value={projektId} onChange={(e) => setProjektId(e.target.value)}>
          {projekte.map((p) => <option key={p.id} value={p.id}>{p.kuerzel} · {p.name}</option>)}
        </select>
      }
    >
      <p className="leise klein">Laufzeit {fmtDatum(prj.von)} – {fmtDatum(prj.bis)} · verantwortlich {name(person(d, prj.verantwortlichId))}. Stunden direkt in der Tabelle ändern.</p>
      <div className="fisp-tablewrap" role="region" aria-label="Projektplanung" tabIndex={0}>
        <table className="fisp-table">
          <caption className="sr-only">Geplante Stunden je Person und Woche für {prj.name}</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              {wochen.map((w) => <th key={w} scope="col" className="num">KW {kw(w)}<div className="klein" style={{ fontWeight: 400 }}>{fmtDatumKurz(w)}</div></th>)}
            </tr>
          </thead>
          <tbody>
            {personenIds.map((pid) => {
              const p = person(d, pid)!;
              const angefragt = d.planungen.some((x) => x.projektId === prj.id && x.personId === pid && x.status === 'angefragt');
              return (
                <tr key={pid}>
                  <th scope="row">
                    {name(p)}
                    {angefragt && <div><Badge art="warning">angefragt</Badge></div>}
                  </th>
                  {wochen.map((w) => {
                    const pl = d.planungen.find((x) => x.projektId === prj.id && x.personId === pid && x.woche === w);
                    const vergangen = w < aktuelleWoche;
                    return (
                      <td key={w} className="num">
                        {darfPlanen(pid) && !vergangen && pl?.status !== 'angefragt' ? (
                          <input
                            className="fisp-input"
                            inputMode="numeric"
                            aria-label={`${name(p)}, KW ${kw(w)}, Stunden`}
                            defaultValue={pl?.stunden ?? ''}
                            key={`${pl?.stunden}`}
                            onBlur={(e) => {
                              const v = Math.max(0, Number(e.target.value.replace(',', '.')) || 0);
                              if (v !== (pl?.stunden ?? 0)) aktionen.planungSetzen(prj.id, pid, w, v);
                            }}
                          />
                        ) : (
                          <span>{pl ? h(pl.stunden) : '–'}</span>
                        )}
                        {vergangen && <div className="klein leise">Ist {h(ist(d, pid, w, prj.id))}</div>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Karte>
  );
}

function ProjektDialog({ offen, onSchliessen }: { offen: boolean; onSchliessen: () => void }) {
  const { heute, aktionen } = useStore();
  const [nameP, setName] = useState('');
  const [kuerzel, setKuerzel] = useState('');
  const [von, setVon] = useState(heute);
  const [bis, setBis] = useState(addTage(heute, 180));
  const [versucht, setVersucht] = useState(false);
  const ok = nameP.trim() && kuerzel.trim() && bis >= von;
  return (
    <Dialog
      offen={offen}
      titel="Projekt anlegen"
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button type="button" className="fisp-button" onClick={() => { setVersucht(true); if (ok) { aktionen.projektAnlegen({ name: nameP, kuerzel: kuerzel.toUpperCase(), von, bis }); onSchliessen(); setName(''); setKuerzel(''); } }}>Anlegen</button>
        </>
      }
    >
      <div className="formular">
        <Feld label="Name" pflicht fehler={versucht && !nameP.trim() ? 'Bitte einen Namen angeben.' : undefined}>{(p) => <input className="fisp-input" {...p} value={nameP} onChange={(e) => setName(e.target.value)} />}</Feld>
        <Feld label="Kürzel" pflicht hinweis="2–6 Zeichen" fehler={versucht && !kuerzel.trim() ? 'Bitte ein Kürzel angeben.' : undefined}>{(p) => <input className="fisp-input" maxLength={6} {...p} value={kuerzel} onChange={(e) => setKuerzel(e.target.value)} />}</Feld>
        <div className="felder">
          <Feld label="Beginn">{(p) => <input type="date" className="fisp-input" {...p} value={von} onChange={(e) => setVon(e.target.value)} />}</Feld>
          <Feld label="Ende">{(p) => <input type="date" className="fisp-input" {...p} value={bis} min={von} onChange={(e) => setBis(e.target.value)} />}</Feld>
        </div>
      </div>
    </Dialog>
  );
}

function ZuordnungDialog({ offen, onSchliessen, projekte }: { offen: boolean; onSchliessen: () => void; projekte: ReturnType<typeof useStore>['daten']['projekte'] }) {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const [projektId, setProjektId] = useState('');
  const [personId, setPersonId] = useState('');
  const [stunden, setStunden] = useState('8');
  const [anzahl, setAnzahl] = useState('8');
  const team = new Set(unterstellte(d, nutzer.id).map((p) => p.id));
  const eigene = d.projekte.filter((p) => p.verantwortlichId === nutzer.id || projekte.some((x) => x.id === p.id));
  const direkt = team.has(personId);
  const ok = projektId && personId && Number(stunden) > 0;
  return (
    <Dialog
      offen={offen}
      titel="Person einem Projekt zuordnen"
      onSchliessen={onSchliessen}
      fuss={
        <>
          <button type="button" className="fisp-button fisp-button--secondary" onClick={onSchliessen}>Abbrechen</button>
          <button
            type="button"
            className="fisp-button"
            disabled={!ok}
            onClick={() => {
              const wochen = Array.from({ length: Math.max(1, Number(anzahl) || 1) }, (_, i) => addTage(montag(heute), 7 * (i + 1)));
              aktionen.zuordnen(projektId, personId, Number(stunden.replace(',', '.')), wochen, direkt);
              onSchliessen();
            }}
          >
            {personId && !direkt ? 'Anfrage senden' : 'Zuordnen'}
          </button>
        </>
      }
    >
      <div className="formular">
        <Feld label="Projekt" pflicht>
          {(p) => (
            <select className="fisp-input" {...p} value={projektId} onChange={(e) => setProjektId(e.target.value)}>
              <option value="">Bitte wählen</option>
              {eigene.map((x) => <option key={x.id} value={x.id}>{x.kuerzel} · {x.name}</option>)}
            </select>
          )}
        </Feld>
        <Feld label="Person" pflicht>
          {(p) => (
            <select className="fisp-input" {...p} value={personId} onChange={(e) => setPersonId(e.target.value)}>
              <option value="">Bitte wählen</option>
              <optgroup label="Mein Bereich">
                {d.personen.filter((x) => team.has(x.id)).map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
              </optgroup>
              <optgroup label="Andere Bereiche (Anfrage)">
                {d.personen.filter((x) => !team.has(x.id) && x.id !== nutzer.id && !x.personal).map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
              </optgroup>
            </select>
          )}
        </Feld>
        <div className="felder">
          <Feld label="Stunden pro Woche">{(p) => <input className="fisp-input" inputMode="decimal" {...p} value={stunden} onChange={(e) => setStunden(e.target.value)} />}</Feld>
          <Feld label="Anzahl Wochen" hinweis="ab nächster Woche">{(p) => <input className="fisp-input" inputMode="numeric" {...p} value={anzahl} onChange={(e) => setAnzahl(e.target.value)} />}</Feld>
        </div>
        {personId && !direkt && <Meldung art="info">Diese Person gehört nicht zu deinem Bereich. Ihre Führungskraft muss die Anfrage bestätigen.</Meldung>}
      </div>
    </Dialog>
  );
}
