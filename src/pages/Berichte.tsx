import { useMemo, useState, type ReactNode } from 'react';
import { ampelKonto, ampelSchutz, ampelUrlaub, AMPEL_TEXT, abwesenheitAm, istArbeitstag, konto, parameterFuer, urlaubskonto } from '../domain/konto';
import { istPersonal, name, oePfad, personenInOE, sichtbareOEs, unterOEs } from '../domain/organisation';
import { REGEL_INFO } from '../domain/regeln';
import type { Daten, ISODate, Person } from '../domain/types';
import { addMonate, addTage, fmtDatum, fmtDauer, monatKurz, monatsanfang, monatsende, montag, tageZwischen } from '../domain/zeit';
import { useStore } from '../state/store';
import { Ampel, csvHerunterladen, Icon, Karte, Meldung, Seitenkopf, Tabelle } from '../ui/bausteine';

type Bericht = 'konten' | 'ueberstunden' | 'urlaub' | 'abwesenheit' | 'verstoesse' | 'projekte' | 'bem';

interface Tab {
  id: Bericht;
  text: string;
}

export function Berichte() {
  const { daten: d, nutzer, heute } = useStore();
  const hr = istPersonal(d, nutzer.id);
  const oes = sichtbareOEs(d, nutzer.id).filter((o) => hr || o.leiterId === nutzer.id || d.oes.some((x) => x.leiterId === nutzer.id && unterOEs(d, x.id).includes(o.id)));
  const [oeId, setOeId] = useState(oes[0]?.id ?? 'gf');
  const [bericht, setBericht] = useState<Bericht>('konten');
  const tabs: Tab[] = [
    { id: 'konten', text: 'Zeitkonten und Ampeln' },
    { id: 'ueberstunden', text: 'Überstunden-Entwicklung' },
    { id: 'urlaub', text: 'Urlaub' },
    { id: 'abwesenheit', text: 'Abwesenheitsquote' },
    { id: 'verstoesse', text: 'Regelverletzungen' },
    { id: 'projekte', text: 'Projektauslastung' },
    ...(hr ? [{ id: 'bem' as const, text: 'BEM-Hinweise' }] : []),
  ];
  const personen = personenInOE(d, oeId, true).filter((p) => p.id !== nutzer.id || hr);

  return (
    <>
      <Seitenkopf titel="Berichte" untertitel={`Stand ${fmtDatum(heute)}. Du siehst nur deine Unterstruktur${hr ? ' – als Personalabteilung alle Bereiche' : ''}.`}>
        <button type="button" className="fisp-button fisp-button--secondary" onClick={() => window.print()}>
          <Icon name="drucken" /> Als PDF drucken
        </button>
      </Seitenkopf>
      <div className="stapel">
        <div className="zeile nicht-drucken">
          <label className="zeile" style={{ gap: 8 }}>
            <span className="fett">Organisationseinheit</span>
            <select className="fisp-input" style={{ width: 'auto' }} value={oeId} onChange={(e) => setOeId(e.target.value)}>
              {oes.map((o) => <option key={o.id} value={o.id}>{oePfad(d, o.id)}</option>)}
            </select>
          </label>
        </div>
        <div className="fisp-tabs nicht-drucken" role="tablist" aria-label="Berichte">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={bericht === t.id}
              aria-controls="berichtsinhalt"
              tabIndex={bericht === t.id ? 0 : -1}
              className="fisp-tab"
              onClick={() => setBericht(t.id)}
              onKeyDown={(e) => {
                const i = tabs.findIndex((x) => x.id === t.id);
                const n = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : null;
                if (n) {
                  setBericht(n.id);
                  document.getElementById(`tab-${n.id}`)?.focus();
                }
              }}
            >
              {t.text}
            </button>
          ))}
        </div>
        <div id="berichtsinhalt" role="tabpanel" aria-labelledby={`tab-${bericht}`}>
          <h2 className="sr-only">{tabs.find((t) => t.id === bericht)?.text}</h2>
          {bericht === 'konten' && <Konten personen={personen} />}
          {bericht === 'ueberstunden' && <Ueberstunden personen={personen} />}
          {bericht === 'urlaub' && <UrlaubBericht personen={personen} />}
          {bericht === 'abwesenheit' && <Abwesenheitsquote oeId={oeId} />}
          {bericht === 'verstoesse' && <VerstossBericht personen={personen} />}
          {bericht === 'projekte' && <ProjektBericht personen={personen} />}
          {bericht === 'bem' && hr && <BemBericht personen={personen} />}
        </div>
      </div>
    </>
  );
}

function Export({ datei, kopf, zeilen }: { datei: string; kopf: string[]; zeilen: (string | number)[][] }) {
  return (
    <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein nicht-drucken" onClick={() => csvHerunterladen(datei, kopf, zeilen)}>
      <Icon name="download" /> CSV
    </button>
  );
}

function Rahmen({ titel, export: ex, children, hinweis }: { titel: string; export?: ReactNode; children: ReactNode; hinweis?: ReactNode }) {
  return (
    <Karte titel={titel} aktion={ex}>
      {hinweis && <p className="leise klein">{hinweis}</p>}
      {children}
    </Karte>
  );
}

const zahl = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');

function Konten({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const zeilen = personen.map((p) => {
    const par = parameterFuer(d, p, heute);
    const k = konto(d, p.id, heute);
    const s = ampelSchutz(d, p.id, heute, par);
    const u = urlaubskonto(d, p, Number(heute.slice(0, 4)), heute);
    return { p, saldo: k.saldo, ak: ampelKonto(k.saldo, par), as: s, au: ampelUrlaub(u, heute, par), rest: u.rest };
  });
  const rang = { rot: 0, gelb: 1, gruen: 2 };
  zeilen.sort((a, b) => rang[a.ak] + rang[a.as.ampel] + rang[a.au] - (rang[b.ak] + rang[b.as.ampel] + rang[b.au]));
  return (
    <Rahmen
      titel="Zeitkonten und Ampeln"
      hinweis="Sortiert nach Handlungsbedarf. Arbeitszeitschutz zählt Verstöße der letzten 30 Tagen."
      export={<Export datei="zeitkonten.csv" kopf={['Person', 'Saldo (h)', 'Ampel Zeitkonto', 'Verstöße 30 Tage', 'Ampel Arbeitszeitschutz', 'Resturlaub', 'Ampel Urlaub']} zeilen={zeilen.map((z) => [name(z.p), zahl(z.saldo / 60), AMPEL_TEXT[z.ak], z.as.anzahl, AMPEL_TEXT[z.as.ampel], zahl(z.rest), AMPEL_TEXT[z.au]])} />}
    >
      <Tabelle titel="Zeitkonten und Ampeln" versteckterTitel>
        <thead>
          <tr><th scope="col">Person</th><th scope="col" className="num">Saldo</th><th scope="col">Zeitkonto</th><th scope="col">Arbeitszeitschutz</th><th scope="col">Urlaub</th></tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.p.id}>
              <th scope="row">{name(z.p)}</th>
              <td className="num">{fmtDauer(z.saldo, true)}</td>
              <td><Ampel wert={z.ak} /></td>
              <td><Ampel wert={z.as.ampel} text={`${z.as.anzahl} Verstöße`} /></td>
              <td><Ampel wert={z.au} text={`${zahl(z.rest)} Tage offen`} /></td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
    </Rahmen>
  );
}

function Ueberstunden({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const monate = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of personen) for (const x of konto(d, p.id, heute).monate) m.set(x.monat, (m.get(x.monat) ?? 0) + x.saldo);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12);
  }, [d, personen, heute]);
  const max = Math.max(1, ...monate.map(([, v]) => Math.abs(v)));
  const W = 760;
  const H = 260;
  const bw = W / Math.max(1, monate.length);
  const hatNegativ = monate.some(([, v]) => v < 0);
  const null0 = hatNegativ ? H / 2 + 10 : H - 30;
  const skala = (null0 - 30) / max;
  return (
    <Rahmen
      titel="Summe der Zeitkonten zum Monatsende"
      hinweis={`${personen.length} Personen. Der laufende Monat zeigt den Stand von heute. Gekappte Stunden sind bereits abgezogen.`}
      export={<Export datei="ueberstunden.csv" kopf={['Monat', 'Summe Salden (h)']} zeilen={monate.map(([m, v]) => [monatKurz(m), zahl(v / 60)])} />}
    >
      <svg className="diagramm" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Summe der Zeitkonten: ${monate.map(([m, v]) => `${monatKurz(m)} ${zahl(v / 60)} Stunden`).join(', ')}`}>
        <line className="achse" x1="0" x2={W} y1={null0} y2={null0} />
        {monate.map(([m, v], i) => {
          const hgt = Math.abs(v) * skala;
          const x = i * bw + bw * 0.18;
          const y = v >= 0 ? null0 - hgt : null0;
          return (
            <g key={m}>
              <rect className={v >= 0 ? 'balken-pos' : 'balken-neg'} x={x} y={y} width={bw * 0.64} height={Math.max(1, hgt)} rx="4" />
              <text x={x + bw * 0.32} y={v >= 0 ? y - 6 : y + hgt + 14} textAnchor="middle" fontWeight="700">{Math.round(v / 60)}</text>
              <text x={x + bw * 0.32} y={H - 8} textAnchor="middle">{monatKurz(m)}</text>
            </g>
          );
        })}
      </svg>
      <p className="klein leise">Werte in Stunden. Magenta = Summe im Minus.</p>
    </Rahmen>
  );
}

function UrlaubBericht({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const jahr = Number(heute.slice(0, 4));
  const zeilen = personen.map((p) => ({ p, u: urlaubskonto(d, p, jahr, heute), a: ampelUrlaub(urlaubskonto(d, p, jahr, heute), heute, parameterFuer(d, p, heute)) }));
  return (
    <Rahmen
      titel={`Urlaub ${jahr}`}
      export={<Export datei={`urlaub-${jahr}.csv`} kopf={['Person', 'Anspruch', 'Übertrag', 'Genommen', 'Geplant', 'Beantragt', 'Offen']} zeilen={zeilen.map(({ p, u }) => [name(p), zahl(u.anspruch), u.uebertrag, zahl(u.genommen), zahl(u.geplant), zahl(u.beantragt), zahl(u.rest)])} />}
    >
      <Tabelle titel={`Urlaub ${jahr}`} versteckterTitel>
        <thead>
          <tr><th scope="col">Person</th><th scope="col" className="num">Anspruch</th><th scope="col" className="num">Genommen</th><th scope="col" className="num">Geplant</th><th scope="col" className="num">Beantragt</th><th scope="col" className="num">Offen</th><th scope="col">Ampel</th></tr>
        </thead>
        <tbody>
          {zeilen.map(({ p, u, a }) => (
            <tr key={p.id}>
              <th scope="row">{name(p)}</th>
              <td className="num">{zahl(u.anspruch + u.uebertrag)}</td>
              <td className="num">{zahl(u.genommen)}</td>
              <td className="num">{zahl(u.geplant)}</td>
              <td className="num">{zahl(u.beantragt)}</td>
              <td className="num">{zahl(u.rest)}</td>
              <td><Ampel wert={a} /></td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
    </Rahmen>
  );
}

function quoten(d: Daten, personen: Person[], von: ISODate, bis: ISODate) {
  let soll = 0;
  let abw = 0;
  let krank = 0;
  for (const p of personen) {
    for (const t of tageZwischen(von, bis)) {
      if (!istArbeitstag(d, p, t)) continue;
      soll++;
      const a = abwesenheitAm(d, p.id, t);
      if (a) {
        abw += a.halbtag ? 0.5 : 1;
        if (a.art === 'krank') krank++;
      }
    }
  }
  return { gesamt: soll ? (abw / soll) * 100 : 0, krank: soll ? (krank / soll) * 100 : 0 };
}

function Abwesenheitsquote({ oeId }: { oeId: string }) {
  const { daten: d, heute } = useStore();
  const kinder = [d.oes.find((o) => o.id === oeId)!, ...d.oes.filter((o) => o.parentId === oeId)];
  const monate = Array.from({ length: 9 }, (_, i) => addMonate(monatsanfang(heute), i - 6));
  const zeilen = kinder.map((o) => ({ o, werte: monate.map((m) => quoten(d, personenInOE(d, o.id, true), m, monatsende(m))) }));
  return (
    <Rahmen
      titel="Abwesenheitsquote je OE und Monat"
      hinweis="Anteil der Arbeitstage mit Abwesenheit, in Prozent; in Klammern davon Krankheit. Nur aggregiert, ohne Personenbezug. Künftige Monate enthalten genehmigte Abwesenheiten."
      export={<Export datei="abwesenheitsquote.csv" kopf={['OE', ...monate.flatMap((m) => [`${monatKurz(m)} gesamt %`, `${monatKurz(m)} krank %`])]} zeilen={zeilen.map(({ o, werte }) => [o.name, ...werte.flatMap((w) => [zahl(w.gesamt), zahl(w.krank)])])} />}
    >
      <Tabelle titel="Abwesenheitsquote" versteckterTitel>
        <thead>
          <tr><th scope="col">OE</th>{monate.map((m) => <th key={m} scope="col" className="num">{monatKurz(m)}</th>)}</tr>
        </thead>
        <tbody>
          {zeilen.map(({ o, werte }) => (
            <tr key={o.id}>
              <th scope="row">{o.name}</th>
              {werte.map((w, i) => <td key={i} className="num">{zahl(w.gesamt)} %<div className="klein leise">({zahl(w.krank)} %)</div></td>)}
            </tr>
          ))}
        </tbody>
      </Tabelle>
    </Rahmen>
  );
}

function VerstossBericht({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const ab = addTage(heute, -90);
  const ids = new Set(personen.map((p) => p.id));
  const v = d.verstoesse.filter((x) => ids.has(x.personId) && x.status !== 'entfallen' && x.datum >= ab);
  const regeln = [...new Set(v.map((x) => x.regel))];
  const zeilen = personen
    .map((p) => ({ p, je: regeln.map((r) => v.filter((x) => x.personId === p.id && x.regel === r).length), offen: v.filter((x) => x.personId === p.id && x.status === 'offen').length }))
    .filter((z) => z.je.some((n) => n > 0));
  return (
    <Rahmen
      titel="Regelverletzungen der letzten 90 Tage"
      hinweis={<>Fälle bearbeiten unter <a href="#/verstoesse">Regelverletzungen</a>.</>}
      export={<Export datei="regelverletzungen.csv" kopf={['Person', ...regeln.map((r) => REGEL_INFO[r].titel), 'offen']} zeilen={zeilen.map((z) => [name(z.p), ...z.je, z.offen])} />}
    >
      {zeilen.length === 0 ? (
        <Meldung art="success">Keine Regelverletzungen in den letzten 90 Tagen.</Meldung>
      ) : (
        <Tabelle titel="Regelverletzungen je Person" versteckterTitel>
          <thead>
            <tr><th scope="col">Person</th>{regeln.map((r) => <th key={r} scope="col" className="num">{REGEL_INFO[r].titel}</th>)}<th scope="col" className="num">davon offen</th></tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr key={z.p.id}>
                <th scope="row">{name(z.p)}</th>
                {z.je.map((n, i) => <td key={i} className="num">{n || '–'}</td>)}
                <td className="num fett">{z.offen}</td>
              </tr>
            ))}
          </tbody>
        </Tabelle>
      )}
    </Rahmen>
  );
}

function ProjektBericht({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const ids = new Set(personen.map((p) => p.id));
  const mo = montag(heute);
  const vorher = [addTage(mo, -28), addTage(mo, -1)] as const;
  const danach = [mo, addTage(mo, 27)] as const;
  const zeilen = d.projekte
    .map((prj) => {
      const pl = d.planungen.filter((x) => x.projektId === prj.id && ids.has(x.personId) && x.status === 'aktiv');
      const planVorher = pl.filter((x) => x.woche >= vorher[0] && x.woche <= vorher[1]).reduce((s, x) => s + x.stunden, 0);
      const planDanach = pl.filter((x) => x.woche >= danach[0] && x.woche <= danach[1]).reduce((s, x) => s + x.stunden, 0);
      const ist = d.projektzeiten.filter((z) => z.projektId === prj.id && ids.has(z.personId) && z.datum >= vorher[0] && z.datum <= vorher[1]).reduce((s, z) => s + z.minuten, 0) / 60;
      return { prj, personen: new Set(pl.map((x) => x.personId)).size, planVorher, ist, planDanach };
    })
    .filter((z) => z.personen > 0);
  return (
    <Rahmen
      titel="Projektauslastung"
      hinweis="Plan gegen Ist der letzten 4 Wochen und Plan der nächsten 4 Wochen, nur für Personen der gewählten OE. Ist-Werte stammen aus freiwilligen Projektzeitbuchungen."
      export={<Export datei="projektauslastung.csv" kopf={['Projekt', 'Personen', 'Plan letzte 4 Wochen (h)', 'Ist letzte 4 Wochen (h)', 'Plan nächste 4 Wochen (h)']} zeilen={zeilen.map((z) => [z.prj.name, z.personen, zahl(z.planVorher), zahl(z.ist), zahl(z.planDanach)])} />}
    >
      <Tabelle titel="Projektauslastung" versteckterTitel>
        <thead>
          <tr><th scope="col">Projekt</th><th scope="col" className="num">Personen</th><th scope="col" className="num">Plan (−4 Wochen)</th><th scope="col" className="num">Ist (−4 Wochen)</th><th scope="col" className="num">Erfüllung</th><th scope="col" className="num">Plan (+4 Wochen)</th></tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.prj.id}>
              <th scope="row">{z.prj.kuerzel} · {z.prj.name}</th>
              <td className="num">{z.personen}</td>
              <td className="num">{zahl(z.planVorher)} h</td>
              <td className="num">{zahl(z.ist)} h</td>
              <td className="num">{z.planVorher ? `${Math.round((z.ist / z.planVorher) * 100)} %` : '–'}</td>
              <td className="num">{zahl(z.planDanach)} h</td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
    </Rahmen>
  );
}

function BemBericht({ personen }: { personen: Person[] }) {
  const { daten: d, heute } = useStore();
  const ab = addTage(heute, -365);
  const zeilen = personen
    .map((p) => {
      const tage = d.krankmeldungen
        .filter((k) => k.personId === p.id && k.bis >= ab)
        .flatMap((k) => tageZwischen(k.von > ab ? k.von : ab, k.bis < heute ? k.bis : heute))
        .filter((t) => istArbeitstag(d, p, t)).length;
      return { p, tage };
    })
    .filter((z) => z.tage > 0)
    .sort((a, b) => b.tage - a.tage);
  return (
    <Rahmen titel="BEM-Hinweise (nur Personalabteilung)" hinweis="Nach SGB IX §167 Abs. 2 ist ein Betriebliches Eingliederungsmanagement anzubieten, wenn eine Person innerhalb von 12 Monaten länger als 6 Wochen arbeitsunfähig war (hier: ab 30 Arbeitstagen bei 5-Tage-Woche). Führungskräfte sehen diese Übersicht nicht.">
      <Tabelle titel="Arbeitsunfähigkeit der letzten 12 Monate" versteckterTitel>
        <thead><tr><th scope="col">Person</th><th scope="col" className="num">AU-Arbeitstage (12 Monate)</th><th scope="col">BEM</th></tr></thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.p.id}>
              <th scope="row">{name(z.p)}</th>
              <td className="num">{z.tage}</td>
              <td>{z.tage >= Math.round(6 * z.p.arbeitstage.length) ? <Ampel wert="rot" text="BEM anbieten" /> : z.tage >= 20 ? <Ampel wert="gelb" text="beobachten" /> : '–'}</td>
            </tr>
          ))}
        </tbody>
      </Tabelle>
    </Rahmen>
  );
}
