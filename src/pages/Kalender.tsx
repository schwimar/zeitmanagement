import { useMemo, useState } from 'react';
import { feiertage, LAENDER, SCHULFERIEN, schulferien } from '../domain/feiertage';
import { ABW_NAME, abwesenheitAm, istArbeitstag, standortLand, tag } from '../domain/konto';
import { darfDetailsSehen, name, oePfad, personenInOE, sichtbareOEs } from '../domain/organisation';
import type { Bundesland, ISODate } from '../domain/types';
import { addMonate, addTage, fmtDatum, fmtDatumKurz, fmtMin, fmtMonat, kw, monatsanfang, monatsende, montag, tagKurz, tageZwischen, wochentag } from '../domain/zeit';
import { useStore } from '../state/store';
import { AntragDialog } from '../ui/Dialoge';
import { Icon, Karte, Segmente, Seitenkopf, Tabelle } from '../ui/bausteine';

type Ansicht = 'ich' | 'team' | 'planung';

export function Kalender() {
  const [ansicht, setAnsicht] = useState<Ansicht>('ich');
  return (
    <>
      <Seitenkopf titel="Kalender" untertitel="Eigene Termine, Teamabwesenheiten, Feiertage und Schulferien.">
        <Segmente
          label="Ansicht"
          wert={ansicht}
          onWahl={setAnsicht}
          werte={[
            { id: 'ich', text: 'Mein Kalender' },
            { id: 'team', text: 'Team' },
            { id: 'planung', text: 'Urlaubsplanung' },
          ]}
        />
      </Seitenkopf>
      {ansicht === 'ich' && <MeinKalender />}
      {ansicht === 'team' && <TeamKalender />}
      {ansicht === 'planung' && <Urlaubsplanung />}
    </>
  );
}

function MonatsNavigation({ monat, setMonat }: { monat: ISODate; setMonat: (m: ISODate) => void }) {
  return (
    <div className="zeile">
      <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Vorheriger Monat" onClick={() => setMonat(addMonate(monat, -1))}>
        <Icon name="links" />
      </button>
      <h2 style={{ fontSize: 22, fontWeight: 400, minWidth: 170, textAlign: 'center' }} aria-live="polite">{fmtMonat(monat)}</h2>
      <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" aria-label="Nächster Monat" onClick={() => setMonat(addMonate(monat, 1))}>
        <Icon name="rechts" />
      </button>
    </div>
  );
}

function MeinKalender() {
  const { daten: d, nutzer, heute } = useStore();
  const [monat, setMonat] = useState(monatsanfang(heute));
  const [antragAb, setAntragAb] = useState<ISODate | null>(null);
  const land = standortLand(d, nutzer);
  const start = montag(monat);
  const ende = addTage(montag(monatsende(monat)), 6);
  const tage = tageZwischen(start, ende);

  return (
    <div className="stapel">
      <Karte aktion={<span className="leise klein">Feiertage und Schulferien: {LAENDER[land]}</span>} titel={<MonatsNavigation monat={monat} setMonat={setMonat} />}>
        <div className="monat">
          {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => <div key={t} className="monat__kopf" aria-hidden="true">{t}</div>)}
          {tage.map((t) => {
            const x = tag(d, nutzer, t);
            const beantragt = !x.abwesenheit ? abwesenheitAm(d, nutzer.id, t, true) : undefined;
            const ferien = schulferien(t, land);
            const aussen = t.slice(0, 7) !== monat.slice(0, 7);
            const klickbar = t >= heute && istArbeitstag(d, nutzer, t) && !x.abwesenheit && !beantragt;
            const inhalt = (
              <>
                <span className="monat__nr"><span className="sr-only">{tagKurz(t)}, </span>{Number(t.slice(8))}<span className="sr-only">. {fmtMonat(t)}</span></span>
                {x.feiertag && <span className="chip chip--feiertag">{x.feiertag}</span>}
                {x.abwesenheit && <span className={`chip chip--${x.abwesenheit.art}`}>{ABW_NAME[x.abwesenheit.art]}{x.abwesenheit.halbtag ? ' ½' : ''}</span>}
                {beantragt && <span className="chip chip--beantragt">{ABW_NAME[beantragt.art]} beantragt</span>}
                {x.buchung?.beginn != null && <span className="chip chip--arbeit num">{fmtMin(x.buchung.beginn)}–{fmtMin(x.buchung.ende)}</span>}
                {ferien && !aussen && <span className="chip chip--ferien">{ferien.name}</span>}
              </>
            );
            const cls = `monat__tag ${aussen ? 'monat__tag--aussen' : ''} ${wochentag(t) >= 6 ? 'monat__tag--wochenende' : ''} ${t === heute ? 'monat__tag--heute' : ''}`;
            return klickbar ? (
              <button key={t} type="button" className={cls} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }} onClick={() => setAntragAb(t)} aria-label={`${tagKurz(t)}, ${fmtDatum(t)}${ferien && !aussen ? `, ${ferien.name}` : ""}: Abwesenheit beantragen`}>
                {inhalt}
              </button>
            ) : (
              <div key={t} className={cls} aria-current={t === heute ? 'date' : undefined}>
                {inhalt}
              </div>
            );
          })}
        </div>
        <div className="legende" aria-label="Legende">
          <span><i style={{ background: 'var(--fisp-navy)' }} /> Urlaub</span>
          <span><i className="chip--beantragt" /> beantragt</span>
          <span><i style={{ background: 'var(--info-surface)' }} /> Gleittag</span>
          <span><i style={{ background: 'var(--danger-surface)' }} /> Krank</span>
          <span><i style={{ background: 'var(--surface-highlight)' }} /> Feiertag</span>
          <span>Freie Arbeitstage in der Zukunft anklicken, um Urlaub zu beantragen.</span>
        </div>
      </Karte>
      <FeiertageUndFerien land={land} jahr={Number(monat.slice(0, 4))} />
      <AntragDialog offen={!!antragAb} start={antragAb ?? undefined} onSchliessen={() => setAntragAb(null)} />
    </div>
  );
}

function FeiertageUndFerien({ land, jahr }: { land: Bundesland; jahr: number }) {
  const ferien = SCHULFERIEN.filter((f) => f.land === land && (f.von.startsWith(String(jahr)) || f.bis.startsWith(String(jahr))));
  return (
    <div className="raster-2">
      <Tabelle titel={`Gesetzliche Feiertage ${jahr}, ${LAENDER[land]}`}>
        <thead><tr><th scope="col">Datum</th><th scope="col">Feiertag</th></tr></thead>
        <tbody>
          {feiertage(jahr, land).map((f) => (
            <tr key={f.datum}><td>{tagKurz(f.datum)} {fmtDatum(f.datum)}</td><td>{f.name}</td></tr>
          ))}
        </tbody>
      </Tabelle>
      <div className="stapel" style={{ alignContent: 'start' }}>
        <Tabelle titel={`Schulferien ${jahr}, ${LAENDER[land]}`}>
          <thead><tr><th scope="col">Ferien</th><th scope="col">Zeitraum</th></tr></thead>
          <tbody>
            {ferien.map((f) => (
              <tr key={f.von}><td>{f.name}</td><td>{fmtDatum(f.von)} – {fmtDatum(f.bis)}</td></tr>
            ))}
          </tbody>
        </Tabelle>
        <p className="leise klein">Schulferien sind Beispieldaten für den Prototyp und werden vor dem Produktivbetrieb aus den amtlichen Veröffentlichungen der Länder übernommen.</p>
      </div>
    </div>
  );
}

function TeamKalender() {
  const { daten: d, nutzer, heute } = useStore();
  const oes = sichtbareOEs(d, nutzer.id);
  const [oeId, setOeId] = useState(nutzer.oeId);
  const [monat, setMonat] = useState(monatsanfang(heute));
  const personen = personenInOE(d, oeId, true);
  const tage = tageZwischen(monat, monatsende(monat));
  const kuerzel: Record<string, string> = { urlaub: 'U', gleittag: 'G', sonderurlaub: 'S', krank: 'K' };

  return (
    <Karte
      titel={<MonatsNavigation monat={monat} setMonat={setMonat} />}
      aktion={
        oes.length > 1 ? (
          <label className="zeile" style={{ gap: 8 }}>
            <span className="fett">Organisationseinheit</span>
            <select className="fisp-input" style={{ width: 'auto' }} value={oeId} onChange={(e) => setOeId(e.target.value)}>
              {oes.map((o) => <option key={o.id} value={o.id}>{oePfad(d, o.id)}</option>)}
            </select>
          </label>
        ) : undefined
      }
    >
      <div className="fisp-tablewrap" role="region" aria-label={`Teamkalender ${fmtMonat(monat)}`} tabIndex={0} style={{ border: 0 }}>
        <table className="gitter">
          <caption className="sr-only">Abwesenheiten {oePfad(d, oeId)}, {fmtMonat(monat)}</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              {tage.map((t) => (
                <th key={t} scope="col" className={t === heute ? 'heute' : undefined}>
                  <span aria-hidden="true">{tagKurz(t).slice(0, 2)}<br />{Number(t.slice(8))}</span>
                  <span className="sr-only">{fmtDatum(t)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {personen.map((p) => {
              const details = darfDetailsSehen(d, nutzer.id, p.id);
              return (
                <tr key={p.id}>
                  <th scope="row">{name(p)}</th>
                  {tage.map((t) => {
                    const ft = tag(d, p, t).feiertag;
                    const we = !p.arbeitstage.includes(wochentag(t));
                    const a = abwesenheitAm(d, p.id, t, details);
                    let cls = we ? 'we' : ft ? 'ft' : '';
                    let text = '';
                    let sr = '';
                    if (a && !we && !ft) {
                      if (!details) {
                        cls = 'a-abwesend';
                        text = 'A';
                        sr = 'abwesend';
                      } else if (!a.genehmigt) {
                        cls = 'a-beantragt';
                        text = kuerzel[a.art];
                        sr = `${ABW_NAME[a.art]} beantragt`;
                      } else {
                        cls = `a-${a.art}`;
                        text = kuerzel[a.art];
                        sr = ABW_NAME[a.art];
                      }
                    } else if (ft) sr = ft;
                    return (
                      <td key={t} className={cls} title={sr || undefined}>
                        <span aria-hidden="true">{text}</span>
                        {sr && <span className="sr-only">{sr}</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="legende">
        <span><i style={{ background: 'var(--fisp-navy)' }} /> U Urlaub</span>
        <span><i style={{ background: 'var(--info-surface)' }} /> G Gleittag</span>
        <span><i style={{ background: 'var(--success-surface)' }} /> S Sonderurlaub</span>
        <span><i style={{ background: 'var(--danger-surface)' }} /> K Krank</span>
        <span><i className="chip--beantragt" /> beantragt</span>
        <span><i style={{ background: 'var(--surface-highlight)' }} /> Feiertag</span>
        <span>A = abwesend (Grund nur für Führungskräfte sichtbar)</span>
      </div>
    </Karte>
  );
}

function Urlaubsplanung() {
  const { daten: d, nutzer, heute } = useStore();
  const [mitBeantragt, setMitBeantragt] = useState(true);
  const wochen = useMemo(() => Array.from({ length: 26 }, (_, i) => addTage(montag(heute), 7 * i)), [heute]);
  const sichtbar = sichtbareOEs(d, nutzer.id);
  // Mitarbeitende sehen ihr Team und die übergeordnete OE, Führungskräfte ihre Unterstruktur.
  const oes = sichtbar.length > 1 ? sichtbar : d.oes.filter((o) => o.id === nutzer.oeId || d.oes.find((x) => x.id === nutzer.oeId)?.parentId === o.id);
  const laender = [...new Set(d.standorte.map((s) => s.bundesland))];

  const werte = useMemo(() => {
    const m = new Map<string, { quote: number; genehmigt: number; beantragt: number; personen: number }>();
    for (const o of oes) {
      const personen = personenInOE(d, o.id, true);
      for (const w of wochen) {
        let soll = 0;
        let gen = 0;
        let ant = 0;
        for (const p of personen) {
          for (let i = 0; i < 5; i++) {
            const t = addTage(w, i);
            if (!istArbeitstag(d, p, t)) continue;
            soll++;
            const a = abwesenheitAm(d, p.id, t, true);
            if (a?.genehmigt) gen += a.halbtag ? 0.5 : 1;
            else if (a) ant += a.halbtag ? 0.5 : 1;
          }
        }
        const quote = soll ? ((gen + (mitBeantragt ? ant : 0)) / soll) * 100 : 0;
        m.set(`${o.id}|${w}`, { quote, genehmigt: gen, beantragt: ant, personen: personen.length });
      }
    }
    return m;
  }, [d, oes, wochen, mitBeantragt]);

  const stufe = (q: number) => (q < 10 ? 0 : q < 20 ? 1 : q < 30 ? 2 : q < 45 ? 3 : 4);

  return (
    <div className="stapel">
      <Karte titel="Wann ist noch wenig los? Abwesenheitsquote je Organisationseinheit und Woche">
        <p className="leise">
          Anteil der Arbeitstage, an denen Personen der OE abwesend sind, in Prozent. Wochen unter 10 % sind grün umrandet und als günstig für Urlaub markiert. Es werden nur Anzahlen gezeigt, keine Namen.
        </p>
        <label className="fisp-check">
          <input type="checkbox" checked={mitBeantragt} onChange={(e) => setMitBeantragt(e.target.checked)} /> Beantragte Abwesenheiten einbeziehen
        </label>
        <div className="fisp-tablewrap" role="region" aria-label="Abwesenheitsquote je OE und Woche" tabIndex={0} style={{ border: 0 }}>
          <table className="gitter heat">
            <caption className="sr-only">Abwesenheitsquote in Prozent je Organisationseinheit und Kalenderwoche</caption>
            <thead>
              <tr>
                <th scope="col">OE</th>
                {wochen.map((w) => (
                  <th key={w} scope="col">
                    KW {kw(w)}
                    <br />
                    <span className="klein">{fmtDatumKurz(w)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {oes.map((o) => (
                <tr key={o.id}>
                  <th scope="row">{o.name}<div className="klein leise" style={{ fontWeight: 400 }}>{personenInOE(d, o.id, true).length} Personen</div></th>
                  {wochen.map((w) => {
                    const v = werte.get(`${o.id}|${w}`)!;
                    const s = stufe(v.quote);
                    return (
                      <td key={w} className={`heat-${s} ${s === 0 ? 'guenstig' : ''}`} title={`${Math.round(v.quote)} %: ${v.genehmigt} Tage genehmigt, ${v.beantragt} beantragt`}>
                        {Math.round(v.quote)}
                        <span className="sr-only"> Prozent{s === 0 ? ', günstig' : ''}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {laender.map((l) => (
                <tr key={l}>
                  <th scope="row" className="leise" style={{ fontWeight: 400 }}>Schulferien {l}</th>
                  {wochen.map((w) => {
                    const f = tageZwischen(w, addTage(w, 4)).some((t) => schulferien(t, l));
                    return (
                      <td key={w} className="we" title={f ? `Schulferien ${LAENDER[l]}` : undefined}>
                        {f ? <span aria-label={`Schulferien ${LAENDER[l]}`}>F</span> : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="heat-skala" aria-hidden="true">
          <span className="heat-0">unter 10 %</span>
          <span className="heat-1">10–19 %</span>
          <span className="heat-2">20–29 %</span>
          <span className="heat-3">30–44 %</span>
          <span className="heat-4">ab 45 %</span>
        </div>
      </Karte>
      <p className="leise klein">Feiertage der Standorte sind in der Quote berücksichtigt: sie zählen weder als Arbeitstag noch als Abwesenheit.</p>
    </div>
  );
}
