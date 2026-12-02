import type { ISODate, Minute } from './types';

// Datumsrechnung ausschließlich in UTC, damit Zeitzonen keine Tage verschieben.

export function parse(d: ISODate): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

export function iso(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function heute(): ISODate {
  const n = new Date();
  return iso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
}

export function jetztMinute(): Minute {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

export function addTage(d: ISODate, n: number): ISODate {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}

export function diffTage(a: ISODate, b: ISODate): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
}

/** 1 = Montag … 7 = Sonntag */
export function wochentag(d: ISODate): number {
  const w = parse(d).getUTCDay();
  return w === 0 ? 7 : w;
}

export function montag(d: ISODate): ISODate {
  return addTage(d, 1 - wochentag(d));
}

export function tageZwischen(von: ISODate, bis: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = von; d <= bis; d = addTage(d, 1)) out.push(d);
  return out;
}

export function monatsanfang(d: ISODate): ISODate {
  return d.slice(0, 8) + '01';
}

export function monatsende(d: ISODate): ISODate {
  const x = parse(monatsanfang(d));
  x.setUTCMonth(x.getUTCMonth() + 1);
  x.setUTCDate(0);
  return iso(x);
}

export function addMonate(d: ISODate, n: number): ISODate {
  const x = parse(monatsanfang(d));
  x.setUTCMonth(x.getUTCMonth() + n);
  return iso(x);
}

/** ISO-Kalenderwoche */
export function kw(d: ISODate): number {
  const x = parse(d);
  const day = wochentag(d);
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const jan1 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  return Math.ceil(((x.getTime() - jan1.getTime()) / 86400000 + 1) / 7);
}

export function fmtMin(m: Minute | null | undefined): string {
  if (m === null || m === undefined) return '–';
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function parseMin(s: string): Minute | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

/** Dauer in Stunden:Minuten mit Vorzeichen, z. B. „+12:30 h“. */
export function fmtDauer(min: number, vorzeichen = false): string {
  const s = min < 0 ? '–' : vorzeichen && min > 0 ? '+' : '';
  const a = Math.abs(Math.round(min));
  return `${s}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')} h`;
}

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONATE_KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const TAGE_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

export function fmtDatum(d: ISODate): string {
  return `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
}
export function fmtDatumKurz(d: ISODate): string {
  return `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
}
export function fmtMonat(d: ISODate): string {
  return `${MONATE[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}
export function monatKurz(d: ISODate): string {
  return `${MONATE_KURZ[Number(d.slice(5, 7)) - 1]} ${d.slice(2, 4)}`;
}
export function tagKurz(d: ISODate): string {
  return TAGE[wochentag(d) - 1];
}
export function tagLang(d: ISODate): string {
  return TAGE_LANG[wochentag(d) - 1];
}
export function fmtZeitstempel(s: string): string {
  const d = new Date(s);
  return `${fmtDatum(iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
