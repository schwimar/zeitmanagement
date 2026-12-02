import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { Ampel as AmpelT } from '../domain/konto';
import { AMPEL_TEXT } from '../domain/konto';

// ---------- Linien-Icons (Kontur, keine Füllung – FI-SP-Ikonografie) ----------
const PFADE: Record<string, ReactNode> = {
  start: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>,
  uhr: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  sonne: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  kalender: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  haken: <><path d="M20 6L9 17l-5-5" /></>,
  stapel: <><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></>,
  diagramm: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  warnung: <><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18v.5" /></>,
  zahnrad: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  glocke: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  menue: <><path d="M3 6h18M3 12h18M3 18h18" /></>,
  schliessen: <><path d="M6 6l12 12M18 6L6 18" /></>,
  mond: <><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></>,
  personen: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.5a5 5 0 0 1 5.5 5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  links: <><path d="M15 18l-6-6 6-6" /></>,
  rechts: <><path d="M9 18l6-6-6-6" /></>,
  download: <><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></>,
  drucken: <><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></>,
  zuruecksetzen: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></>,
};

export function Icon({ name, titel }: { name: keyof typeof PFADE | string; titel?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden={titel ? undefined : true} role={titel ? 'img' : undefined} aria-label={titel}>
      {PFADE[name]}
    </svg>
  );
}

/** Ampel: Farbe, Form und Text – Status nie nur über Farbe (WCAG 1.4.1). */
export function Ampel({ wert, text }: { wert: AmpelT; text?: string }) {
  const form =
    wert === 'gruen' ? (
      <><circle cx="10" cy="10" r="8" fill="currentColor" /><path d="M6 10.5l2.5 2.5L14 7.5" stroke="#fff" strokeWidth="2" fill="none" /></>
    ) : wert === 'gelb' ? (
      <><path d="M10 2l8.5 15h-17z" fill="currentColor" /><path d="M10 8v4M10 14.5v.5" stroke="#fff" strokeWidth="2" /></>
    ) : (
      <><path d="M6.5 2h7L18 6.5v7L13.5 18h-7L2 13.5v-7z" fill="currentColor" /><path d="M7 7l6 6M13 7l-6 6" stroke="#fff" strokeWidth="2" /></>
    );
  return (
    <span className={`ampel ampel--${wert}`}>
      <svg viewBox="0 0 20 20" aria-hidden="true">{form}</svg>
      {text ?? AMPEL_TEXT[wert]}
    </span>
  );
}

export function Seitenkopf({ titel, untertitel, children }: { titel: string; untertitel?: ReactNode; children?: ReactNode }) {
  return (
    <div className="seitenkopf">
      <div>
        <h1 id="seitentitel" tabIndex={-1}>{titel}</h1>
        {untertitel && <p>{untertitel}</p>}
      </div>
      {children && <div className="seitenkopf__aktionen">{children}</div>}
    </div>
  );
}

export function Karte({ titel, aktion, children, className = '', id }: { titel?: ReactNode; aktion?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  const hid = useId();
  return (
    <section className={`fisp-card karte ${className}`} aria-labelledby={titel ? hid : undefined} id={id}>
      {(titel || aktion) && (
        <div className="karte__kopf">
          {titel && <h2 id={hid}>{titel}</h2>}
          {aktion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kennzahl({ wert, label }: { wert: ReactNode; label: ReactNode }) {
  return (
    <div>
      <div className="kennzahl__wert">{wert}</div>
      <div className="kennzahl__label">{label}</div>
    </div>
  );
}

type BadgeArt = 'info' | 'success' | 'warning' | 'danger' | 'neutral';
export function Badge({ art = 'neutral', children }: { art?: BadgeArt; children: ReactNode }) {
  return <span className={`fisp-badge ${art === 'neutral' ? '' : `fisp-badge--${art}`}`}>{children}</span>;
}

export function Meldung({ art = 'info', titel, children }: { art?: 'info' | 'success' | 'warning' | 'danger'; titel?: string; children?: ReactNode }) {
  return (
    <div className={`fisp-alert fisp-alert--${art}`} role={art === 'danger' ? 'alert' : undefined}>
      {titel && <strong>{titel}</strong>}
      {children}
    </div>
  );
}

export function Tabelle({ titel, children, versteckterTitel = false }: { titel: string; children: ReactNode; versteckterTitel?: boolean }) {
  return (
    <div className="fisp-tablewrap" role="region" aria-label={titel} tabIndex={0}>
      <table className="fisp-table">
        <caption className={versteckterTitel ? 'sr-only' : undefined}>{titel}</caption>
        {children}
      </table>
    </div>
  );
}

export function Feld({
  label,
  hinweis,
  fehler,
  pflicht,
  children,
}: {
  label: string;
  hinweis?: string;
  fehler?: string;
  pflicht?: boolean;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; required?: boolean }) => ReactNode;
}) {
  const id = useId();
  const hid = `${id}-h`;
  const fid = `${id}-f`;
  const beschr = [hinweis ? hid : '', fehler ? fid : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="fisp-field">
      <label className="fisp-field__label" htmlFor={id}>
        {label}
        {pflicht && <span className="pflicht" aria-hidden="true"> *</span>}
      </label>
      {children({ id, 'aria-describedby': beschr, 'aria-invalid': fehler ? true : undefined, required: pflicht })}
      {hinweis && <div className="fisp-field__hint" id={hid}>{hinweis}</div>}
      {fehler && <div className="fisp-field__error" id={fid}>{fehler}</div>}
    </div>
  );
}

/** Modaler Dialog auf Basis von <dialog>: Fokusfalle, Escape und Rückgabe des Fokus übernimmt der Browser. */
export function Dialog({ offen, titel, onSchliessen, children, fuss, breit }: { offen: boolean; titel: string; onSchliessen: () => void; children: ReactNode; fuss?: ReactNode; breit?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const hid = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (offen && !d.open) d.showModal();
    if (!offen && d.open) d.close();
  }, [offen]);
  return (
    <dialog ref={ref} className={`dialog ${breit ? 'dialog--breit' : ''}`} aria-labelledby={hid} onClose={onSchliessen} onCancel={onSchliessen}>
      {offen && (
        <>
          <div className="dialog__kopf">
            <h2 id={hid}>{titel}</h2>
            <button type="button" className="icon-knopf" onClick={onSchliessen} aria-label="Dialog schließen">
              <Icon name="schliessen" />
            </button>
          </div>
          <div className="dialog__inhalt">{children}</div>
          {fuss && <div className="dialog__fuss">{fuss}</div>}
        </>
      )}
    </dialog>
  );
}

export function Segmente<T extends string>({ label, werte, wert, onWahl }: { label: string; werte: { id: T; text: string }[]; wert: T; onWahl: (w: T) => void }) {
  return (
    <div className="segmente" role="group" aria-label={label}>
      {werte.map((w) => (
        <button key={w.id} type="button" aria-pressed={w.id === wert} onClick={() => onWahl(w.id)}>
          {w.text}
        </button>
      ))}
    </div>
  );
}

export function Leer({ children }: { children: ReactNode }) {
  return <p className="leer">{children}</p>;
}

/** CSV-Export mit Semikolon (Excel, deutsches Gebietsschema). */
export function csvHerunterladen(dateiname: string, kopf: string[], zeilen: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = '﻿' + [kopf, ...zeilen].map((z) => z.map(esc).join(';')).join('\r\n');
  // Als claude.ai-Artifact darf die Seite Dateien nur über die Download-Schnittstelle anbieten.
  const claude = (window as unknown as { claude?: { use?: (n: string) => Promise<{ save: (r: { filename: string; data: string }) => Promise<unknown> } | null> } }).claude;
  if (claude?.use) {
    void claude
      .use('downloads')
      .then((dl) => (dl ? dl.save({ filename: dateiname, data: text }) : blobDownload(dateiname, text)))
      .catch(() => undefined); // abgelehnt oder nicht verfügbar: nichts weiter tun
    return;
  }
  blobDownload(dateiname, text);
}

function blobDownload(dateiname: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
