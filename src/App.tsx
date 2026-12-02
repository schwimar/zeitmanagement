import { useEffect, useRef, useState, type ReactNode } from 'react';
import logo from './assets/fisp-logo-white.svg';
import { PERSONAS } from './domain/beispieldaten';
import { fuehrungskraft, istFuehrungskraft, istPersonal, name, person, ROLLEN_NAME, rolle, vertretungen } from './domain/organisation';
import { offeneAntraegeFuer } from './domain/workflow';
import { zustaendigkeit } from './domain/verstoesse';
import { Abwesenheiten } from './pages/Abwesenheiten';
import { Administration } from './pages/Administration';
import { Berichte } from './pages/Berichte';
import { Genehmigungen } from './pages/Genehmigungen';
import { Kalender } from './pages/Kalender';
import { Ressourcen } from './pages/Ressourcen';
import { Uebersicht } from './pages/Uebersicht';
import { Verstoesse } from './pages/Verstoesse';
import { Zeiterfassung } from './pages/Zeiterfassung';
import { useStore } from './state/store';
import { Badge, Icon } from './ui/bausteine';

export type Seite = 'uebersicht' | 'zeiterfassung' | 'abwesenheiten' | 'kalender' | 'genehmigungen' | 'ressourcen' | 'berichte' | 'verstoesse' | 'administration';

interface NavEintrag {
  id: Seite;
  text: string;
  icon: string;
  sichtbar: boolean;
  zaehler?: number;
}

function leseHash(): Seite {
  const h = location.hash.replace(/^#\/?/, '') as Seite;
  return h || 'uebersicht';
}

export function navigiere(s: Seite) {
  location.hash = `/${s}`;
}

function RollenWahl({ klasse }: { klasse: string }) {
  const { daten: d, nutzer, setNutzer } = useStore();
  return (
    <label className={klasse}>
      <span>Ansicht als</span>
      <select value={nutzer.id} onChange={(e) => setNutzer(e.target.value)} aria-label="Ansicht als Person wählen (Prototyp)">
        {PERSONAS.map((p) => (
          <option key={p.id} value={p.id}>
            {name(person(d, p.id))} · {p.rolle}
          </option>
        ))}
      </select>
    </label>
  );
}

export function App() {
  const { daten: d, nutzer, heute, toasts, benachrichtigungen, alleGelesen, zuruecksetzen } = useStore();
  const [seite, setSeite] = useState<Seite>(leseHash);
  const [menueOffen, setMenueOffen] = useState(false);
  const [glockeOffen, setGlockeOffen] = useState(false);
  const [thema, setThema] = useState<'hell' | 'dunkel' | 'system'>(() => {
    try {
      return (localStorage.getItem('zm-thema') as 'hell' | 'dunkel' | null) ?? 'system';
    } catch {
      return 'system';
    }
  });
  const schublade = useRef<HTMLDialogElement>(null);
  const ersterRender = useRef(true);

  useEffect(() => {
    const h = () => setSeite(leseHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  // Beim Seitenwechsel den Fokus auf die Überschrift setzen (Screenreader, Tastatur)
  useEffect(() => {
    if (ersterRender.current) {
      ersterRender.current = false;
      return;
    }
    setMenueOffen(false);
    requestAnimationFrame(() => document.getElementById('seitentitel')?.focus());
    window.scrollTo(0, 0);
  }, [seite]);

  useEffect(() => {
    const r = document.documentElement;
    if (thema === 'system') r.removeAttribute('data-theme');
    else r.setAttribute('data-theme', thema === 'dunkel' ? 'dark' : 'light');
    try {
      localStorage.setItem('zm-thema', thema);
    } catch {
      /* ohne Speicher */
    }
  }, [thema]);

  useEffect(() => {
    const s = schublade.current;
    if (!s) return;
    if (menueOffen && !s.open) s.showModal();
    if (!menueOffen && s.open) s.close();
  }, [menueOffen]);

  const fk = istFuehrungskraft(d, nutzer.id);
  const hr = istPersonal(d, nutzer.id);
  const hatVertretung = vertretungen(d, nutzer.id, heute).length > 0;
  const offene =
    offeneAntraegeFuer(d, nutzer.id, heute).length +
    d.krankmeldungen.filter((k) => !k.kenntnisGenommen && fuehrungskraft(d, k.personId)?.id === nutzer.id).length +
    new Set(d.planungen.filter((p) => p.status === 'angefragt' && fuehrungskraft(d, p.personId)?.id === nutzer.id).map((p) => p.projektId + p.personId)).size;
  const verstossZahl = d.verstoesse.filter((v) => v.status === 'offen' && (hr || zustaendigkeit(d, v, heute).zustaendig?.id === nutzer.id)).length;

  const nav: NavEintrag[] = [
    { id: 'uebersicht', text: 'Übersicht', icon: 'start', sichtbar: true },
    { id: 'zeiterfassung', text: 'Zeiterfassung', icon: 'uhr', sichtbar: true },
    { id: 'abwesenheiten', text: 'Abwesenheiten', icon: 'sonne', sichtbar: true },
    { id: 'kalender', text: 'Kalender', icon: 'kalender', sichtbar: true },
    { id: 'genehmigungen', text: 'Genehmigungen', icon: 'haken', sichtbar: fk || hr || hatVertretung, zaehler: offene },
    { id: 'ressourcen', text: 'Ressourcenplanung', icon: 'stapel', sichtbar: fk },
    { id: 'berichte', text: 'Berichte', icon: 'diagramm', sichtbar: fk || hr },
    { id: 'verstoesse', text: 'Regelverletzungen', icon: 'warnung', sichtbar: fk || hr, zaehler: verstossZahl },
    { id: 'administration', text: 'Administration', icon: 'zahnrad', sichtbar: hr },
  ];
  const sichtbar = nav.filter((n) => n.sichtbar);
  const aktiv = sichtbar.some((n) => n.id === seite) ? seite : 'uebersicht';
  const ungelesen = benachrichtigungen.filter((b) => !b.gelesen).length;

  const navListe = (
    <nav aria-label="Hauptnavigation">
      <ul className="navliste">
        {sichtbar.map((n) => (
          <li key={n.id}>
            <a className="navlink" href={`#/${n.id}`} aria-current={aktiv === n.id ? 'page' : undefined} onClick={() => setMenueOffen(false)}>
              <Icon name={n.icon} />
              {n.text}
              {!!n.zaehler && (
                <Badge art="warning">
                  {n.zaehler}
                  <span className="sr-only"> offen</span>
                </Badge>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );

  const fussInfo = (
    <div className="nav-fuss">
      <RollenWahl klasse="rollenwahl rollenwahl--menue nur-mobil-block" />
      <span>
        Angemeldet als <strong>{name(nutzer)}</strong>, {ROLLEN_NAME[rolle(d, nutzer.id)]}
      </span>
      <span>Prototyp mit Beispieldaten. Änderungen bleiben nur in diesem Browser.</span>
      <button type="button" className="fisp-button fisp-button--secondary fisp-button--klein" onClick={zuruecksetzen}>
        <Icon name="zuruecksetzen" /> Daten zurücksetzen
      </button>
    </div>
  );

  let inhalt: ReactNode;
  switch (aktiv) {
    case 'zeiterfassung': inhalt = <Zeiterfassung />; break;
    case 'abwesenheiten': inhalt = <Abwesenheiten />; break;
    case 'kalender': inhalt = <Kalender />; break;
    case 'genehmigungen': inhalt = <Genehmigungen />; break;
    case 'ressourcen': inhalt = <Ressourcen />; break;
    case 'berichte': inhalt = <Berichte />; break;
    case 'verstoesse': inhalt = <Verstoesse />; break;
    case 'administration': inhalt = <Administration />; break;
    default: inhalt = <Uebersicht />;
  }

  return (
    <div className="fisp">
      <a className="skip-link" href="#inhalt" onClick={(e) => { e.preventDefault(); document.getElementById('seitentitel')?.focus(); }}>
        Zum Inhalt springen
      </a>
      <header className="kopf">
        <div className="fisp-appheader">
          <div className="fisp-appheader__bar">
            <div className="zeile" style={{ flexWrap: 'nowrap', minWidth: 0 }}>
              <button type="button" className="icon-knopf nur-mobil" aria-label="Menü öffnen" aria-expanded={menueOffen} onClick={() => setMenueOffen(true)}>
                <Icon name="menue" />
              </button>
              <a className="kopf__marke" href="#/uebersicht" aria-label="Zeitmanagement, zur Übersicht">
                <img src={logo} alt="finanz informatik solutions plus" />
                <span className="kopf__app">Zeitmanagement</span>
              </a>
            </div>
            <div className="kopf__aktionen">
              <RollenWahl klasse="rollenwahl nur-desktop" />
              <button
                type="button"
                className="icon-knopf"
                aria-label={`Farbschema: ${thema === 'system' ? 'wie System' : thema}. Umschalten`}
                onClick={() => setThema(thema === 'system' ? 'dunkel' : thema === 'dunkel' ? 'hell' : 'system')}
              >
                <Icon name={thema === 'dunkel' ? 'mond' : 'sonne'} />
              </button>
              <button type="button" className="icon-knopf" aria-label={`Benachrichtigungen, ${ungelesen} ungelesen`} aria-expanded={glockeOffen} aria-controls="benachrichtigungen" onClick={() => setGlockeOffen(!glockeOffen)}>
                <Icon name="glocke" />
                {ungelesen > 0 && <span className="zaehler" aria-hidden="true">{ungelesen}</span>}
              </button>
            </div>
          </div>
        </div>
        <div className="fisp-brandline" />
        {glockeOffen && (
          <div className="panel" id="benachrichtigungen" role="region" aria-label="Benachrichtigungen" onKeyDown={(e) => e.key === 'Escape' && setGlockeOffen(false)}>
            <div className="panel__kopf">
              <strong>Benachrichtigungen</strong>
              <button type="button" className="fisp-button fisp-button--geist fisp-button--klein" onClick={alleGelesen} disabled={!ungelesen}>
                Alle gelesen
              </button>
            </div>
            {benachrichtigungen.length === 0 ? (
              <p className="leer">Keine Benachrichtigungen.</p>
            ) : (
              <ul>
                {benachrichtigungen.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => { navigiere(b.ziel as Seite); setGlockeOffen(false); }}>
                      <span className={`punkt ${b.gelesen ? 'punkt--gelesen' : ''}`} aria-hidden="true" />
                      <span>
                        {!b.gelesen && <span className="sr-only">Neu: </span>}
                        {b.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="panel__fuss">E-Mail-Benachrichtigungen folgen im Produktivsystem.</div>
          </div>
        )}
      </header>

      <dialog ref={schublade} className="schublade" aria-label="Menü" onClose={() => setMenueOffen(false)}>
        <div className="zeile zeile--zwischen" style={{ marginBottom: 16 }}>
          <strong>Menü</strong>
          <button type="button" className="icon-knopf" style={{ color: 'var(--ink)' }} aria-label="Menü schließen" onClick={() => setMenueOffen(false)}>
            <Icon name="schliessen" />
          </button>
        </div>
        {navListe}
        {fussInfo}
      </dialog>

      <div className="rahmen">
        <aside className="seitenleiste">
          {navListe}
          {fussInfo}
        </aside>
        <main className="haupt" id="inhalt">
          {inhalt}
        </main>
      </div>

      <div className="toasts" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.art}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
