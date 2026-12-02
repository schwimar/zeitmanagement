import { useEffect, useState } from 'react';
import { navigiere } from '../App';
import { ABW_NAME, abwesenheitAm, ampelKonto, ampelSchutz, ampelUrlaub, buchungAm, konto, parameterFuer, standortLand, tag, urlaubskonto } from '../domain/konto';
import { direktUnterstellte, fuehrungskraft, istFuehrungskraft, name, oePfad } from '../domain/organisation';
import { feiertage, LAENDER } from '../domain/feiertage';
import { GRENZEN, REGEL_INFO, werteTagAus } from '../domain/regeln';
import { ART_NAME, STATUS_NAME, offeneAntraegeFuer } from '../domain/workflow';
import { addTage, montag, fmtDatum, fmtDauer, fmtMin, jetztMinute, tagLang } from '../domain/zeit';
import { useStore } from '../state/store';
import { AntragDialog, KrankDialog } from '../ui/Dialoge';
import { Ampel, Badge, Icon, Karte, Kennzahl, Seitenkopf } from '../ui/bausteine';

function useMinute() {
  const [m, setM] = useState(jetztMinute());
  useEffect(() => {
    const t = setInterval(() => setM(jetztMinute()), 15000);
    return () => clearInterval(t);
  }, []);
  return m;
}

export function Stempeluhr() {
  const { daten: d, nutzer, heute, aktionen } = useStore();
  const jetzt = useMinute();
  const b = buchungAm(d, nutzer.id, heute);
  const abw = abwesenheitAm(d, nutzer.id, heute);
  const zustand = !b || b.beginn === null ? 'aus' : b.ende !== null ? 'fertig' : b.pauseSeit != null ? 'pause' : 'da';
  const bisher = b && b.beginn !== null ? (b.ende ?? jetzt) - b.beginn - b.pausen.reduce((s, p) => s + p.bis - p.von, 0) - (b.pauseSeit != null ? jetzt - b.pauseSeit : 0) : 0;
  const statusText = { aus: 'Nicht eingestempelt', da: `Anwesend seit ${fmtMin(b?.beginn)} Uhr`, pause: `In Pause seit ${fmtMin(b?.pauseSeit)} Uhr`, fertig: `Feierabend um ${fmtMin(b?.ende)} Uhr` }[zustand];
  const farbe = { aus: 'var(--ink-muted)', da: 'var(--success)', pause: 'var(--warning)', fertig: 'var(--ink)' }[zustand];
  const a = b && b.ende !== null ? werteTagAus(b, GRENZEN[nutzer.profil], parameterFuer(d, nutzer, heute)) : null;

  return (
    <Karte titel="Stempeluhr" aktion={<span className="leise klein">{tagLang(heute)}, {fmtDatum(heute)}</span>}>
      <div className="zeile zeile--zwischen">
        <div>
          <div className="uhr" aria-hidden="true">{fmtMin(jetzt)}</div>
          <div className="stempel-status" style={{ color: farbe }} role="status">{statusText}</div>
        </div>
        <div className="kennzahl">
          <Kennzahl wert={fmtDauer(Math.max(0, bisher))} label={a ? `Arbeitszeit heute${a.abzug ? `, inkl. ${a.abzug} min Pausenabzug` : ''}` : 'Arbeitszeit heute'} />
        </div>
      </div>
      {abw && <p className="fisp-alert fisp-alert--info">Heute ist eine Abwesenheit eingetragen ({ABW_NAME[abw.art]}).</p>}
      <div className="knopfgruppe">
        {(zustand === 'aus' || zustand === 'fertig') && (
          <button type="button" className="fisp-button fisp-button--gross" onClick={() => aktionen.stempeln('kommen')}>
            {zustand === 'fertig' ? 'Erneut kommen' : 'Kommen'}
          </button>
        )}
        {zustand === 'da' && (
          <>
            <button type="button" className="fisp-button fisp-button--secondary fisp-button--gross" onClick={() => aktionen.stempeln('pause')}>Pause beginnen</button>
            <button type="button" className="fisp-button fisp-button--gross" onClick={() => aktionen.stempeln('gehen')}>Gehen</button>
          </>
        )}
        {zustand === 'pause' && (
          <button type="button" className="fisp-button fisp-button--gross" onClick={() => aktionen.stempeln('pauseEnde')}>Pause beenden</button>
        )}
      </div>
      {zustand === 'da' && bisher > 345 && b && b.pausen.length === 0 && (
        <p className="fisp-alert fisp-alert--warning" role="status">Nach mehr als 6 Stunden Arbeit sind 30 Minuten Pause vorgeschrieben (ArbZG §4).</p>
      )}
    </Karte>
  );
}

export function Uebersicht() {
  const { daten: d, nutzer, heute } = useStore();
  const [dialog, setDialog] = useState<null | 'antrag' | 'krank'>(null);
  const par = parameterFuer(d, nutzer, heute);
  const k = konto(d, nutzer.id, heute);
  const jahr = Number(heute.slice(0, 4));
  const u = urlaubskonto(d, nutzer, jahr, heute);
  const schutz = ampelSchutz(d, nutzer.id, heute, par);
  const gesamt = u.anspruch + u.uebertrag;
  const meineAntraege = d.antraege.filter((a) => a.personId === nutzer.id && (a.status === 'offen' || a.status === 'stufe2'));
  const hinweise = d.verstoesse.filter((v) => v.personId === nutzer.id && v.status !== 'entfallen' && v.datum >= addTage(heute, -30)).sort((a, b) => b.datum.localeCompare(a.datum));
  const fk = fuehrungskraft(d, nutzer.id);
  const land = standortLand(d, nutzer);
  const naechsterFeiertag = [...feiertage(jahr, land), ...feiertage(jahr + 1, land)].find((f) => f.datum >= heute);
  const fuehrung = istFuehrungskraft(d, nutzer.id);
  const team = direktUnterstellte(d, nutzer.id);
  const anwesend = team.filter((p) => buchungAm(d, p.id, heute)?.beginn != null && !buchungAm(d, p.id, heute)?.ende).length;
  const abwesend = team.filter((p) => abwesenheitAm(d, p.id, heute)).length;
  const offen = offeneAntraegeFuer(d, nutzer.id, heute).length;

  return (
    <>
      <Seitenkopf titel={`Hallo ${nutzer.vorname}`} untertitel={`${oePfad(d, nutzer.oeId)} · ${GRENZEN[nutzer.profil].name !== 'Standard' ? `Regelprofil ${GRENZEN[nutzer.profil].name} · ` : ''}${nutzer.wochenstunden} h/Woche`}>
        <button type="button" className="fisp-button" onClick={() => setDialog('antrag')}>
          <Icon name="plus" /> Abwesenheit beantragen
        </button>
        <button type="button" className="fisp-button fisp-button--secondary" onClick={() => setDialog('krank')}>
          Krank melden
        </button>
      </Seitenkopf>

      <div className="stapel">
        <div className="raster-2">
          <Stempeluhr />
          <section className="fisp-card karte karte--hero fisp-glow-dark fisp-on-dark" aria-labelledby="konto-titel">
            <h2 id="konto-titel">Mein Zeitkonto</h2>
            <div className="kennzahl__wert" style={{ color: '#fff', fontSize: 56 }}>{fmtDauer(k.saldo, true)}</div>
            <p>
              Monat {heute.slice(5, 7)}/{heute.slice(0, 4)}: Soll {fmtDauer(k.sollMonat)}, Ist {fmtDauer(k.istMonat)}
            </p>
            <p className="klein">
              Grenzen {par.kontoMin} h bis +{par.kontoMax} h{par.kappung ? `, Kappung über +${par.kontoMax} h zum Monatsende` : ''}
            </p>
            <div className="knopfgruppe">
              <button type="button" className="fisp-button fisp-button--secondary" onClick={() => navigiere('zeiterfassung')}>Buchungen ansehen</button>
            </div>
          </section>
        </div>

        <section aria-labelledby="ampeln-titel">
          <h2 id="ampeln-titel" className="sr-only">Ampeln</h2>
          <div className="raster">
            <div className="ampelkarte">
              <div className="zeile zeile--zwischen"><strong>Zeitkonto</strong><Ampel wert={ampelKonto(k.saldo, par)} /></div>
              <div className="ampelkarte__wert num">{fmtDauer(k.saldo, true)}</div>
              <span className="leise klein">Grün von {par.ampelKontoGelbUnten} bis +{par.ampelKontoGelbOben} h, Rot unter {par.ampelKontoRotUnten} oder über +{par.ampelKontoRotOben} h</span>
            </div>
            <div className="ampelkarte">
              <div className="zeile zeile--zwischen"><strong>Arbeitszeitschutz</strong><Ampel wert={schutz.ampel} /></div>
              <div className="ampelkarte__wert num">{schutz.anzahl} {schutz.anzahl === 1 ? 'Verstoß' : 'Verstöße'}</div>
              <span className="leise klein">in den letzten 30 Tagen (Höchstarbeitszeit, Pausen, Ruhezeit, Sonn- und Feiertage)</span>
            </div>
            <div className="ampelkarte">
              <div className="zeile zeile--zwischen"><strong>Urlaub {jahr}</strong><Ampel wert={ampelUrlaub(u, heute, par)} /></div>
              <div className="ampelkarte__wert num">{u.rest} von {gesamt} Tagen offen</div>
              <div className="balken" role="img" aria-label={`${u.genommen} Tage genommen, ${u.geplant} geplant, ${u.beantragt} beantragt, ${u.rest} offen`}>
                <span className="balken__genommen" style={{ width: `${(u.genommen / gesamt) * 100}%` }} />
                <span className="balken__geplant" style={{ width: `${(u.geplant / gesamt) * 100}%` }} />
                <span className="balken__beantragt" style={{ width: `${(Math.min(u.beantragt, u.rest) / gesamt) * 100}%` }} />
              </div>
              <span className="leise klein">{u.genommen} genommen · {u.geplant} geplant · {u.beantragt} beantragt</span>
            </div>
          </div>
        </section>

        <div className="raster-2">
          <Karte titel="Meine offenen Anträge" aktion={<a href="#/abwesenheiten">Alle Anträge</a>}>
            {meineAntraege.length === 0 ? (
              <p className="leise">Keine offenen Anträge.</p>
            ) : (
              <ul className="stapel" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 8 }}>
                {meineAntraege.map((a) => (
                  <li key={a.id} className="zeile zeile--zwischen">
                    <span>
                      <strong>{ART_NAME[a.art]}</strong> {fmtDatum(a.von)}
                      {a.bis !== a.von && ` – ${fmtDatum(a.bis)}`}
                    </span>
                    <Badge art="info">{STATUS_NAME[a.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <p className="leise klein">Genehmigung durch {fk ? name(fk) : 'die Personalabteilung'}.</p>
          </Karte>

          <Karte titel="Hinweise zu meiner Arbeitszeit" aktion={<a href="#/zeiterfassung">Zur Zeiterfassung</a>}>
            {hinweise.length === 0 ? (
              <p className="leise">In den letzten 30 Tagen gab es keine Regelverletzungen.</p>
            ) : (
              <ul className="stapel" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 10 }}>
                {hinweise.slice(0, 5).map((v) => (
                  <li key={v.id}>
                    <strong>{fmtDatum(v.datum)}: {REGEL_INFO[v.regel].titel}</strong>
                    <div className="leise klein">{v.detail}</div>
                  </li>
                ))}
              </ul>
            )}
          </Karte>
        </div>

        <div className="raster">
          {fuehrung && (
            <Karte titel="Mein Team heute" aktion={<a href="#/kalender">Teamkalender</a>}>
              <div className="zeile" style={{ gap: 32 }}>
                <Kennzahl wert={anwesend} label="eingestempelt" />
                <Kennzahl wert={abwesend} label="abwesend" />
                <Kennzahl wert={offen} label={<a href="#/genehmigungen">offene Anträge</a>} />
              </div>
            </Karte>
          )}
          <Karte titel="Nächster Feiertag">
            {naechsterFeiertag && (
              <p>
                <strong>{naechsterFeiertag.name}</strong>
                <br />
                {tagLang(naechsterFeiertag.datum)}, {fmtDatum(naechsterFeiertag.datum)}
                <br />
                <span className="leise klein">gilt für {LAENDER[land]}</span>
              </p>
            )}
          </Karte>
          <Karte titel="Diese Woche">
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="stapel">
              {[0, 1, 2, 3, 4].map((i) => {
                const t = addTage(montag(heute), i);
                const x = tag(d, nutzer, t);
                return (
                  <li key={t} className="zeile zeile--zwischen" style={{ gap: 8 }}>
                    <span className={t === heute ? 'fett' : ''}>{tagLang(t)}</span>
                    <span className="leise num">
                      {x.feiertag ?? (x.abwesenheit ? ABW_NAME[x.abwesenheit.art] : x.buchung?.beginn != null ? `${fmtMin(x.buchung.beginn)}–${fmtMin(x.buchung.ende)}` : t > heute ? 'geplant' : '–')}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Karte>
        </div>
      </div>

      <AntragDialog offen={dialog === 'antrag'} onSchliessen={() => setDialog(null)} />
      <KrankDialog offen={dialog === 'krank'} onSchliessen={() => setDialog(null)} personId={nutzer.id} />
    </>
  );
}
