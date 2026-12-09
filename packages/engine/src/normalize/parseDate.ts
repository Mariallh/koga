/**
 * Análisis de fechas por valor (sección 9, punto 1 de la especificación).
 *
 * Cada valor se interpreta contra los formatos conocidos y se clasifica:
 *  - inequívoco: solo una fecha posible (aunque varios formatos coincidan);
 *  - ambiguo: dos formatos lo leen como fechas reales distintas (03/05/2021);
 *  - inválido: ningún formato lo acepta como fecha real (31/02/2021).
 *
 * Reglas adicionales del analizador (no están en la especificación; cada una
 * tiene su prueba en test/parseDate.test.ts):
 *  - Día y mes admiten 1 o 2 dígitos en todos los formatos, también en
 *    YYYY-MM-DD (`2021-5-3` se acepta); el año exige 4 (un año de dos dígitos
 *    no se interpreta).
 *  - Los meses abreviados se reconocen en español e inglés, sin distinguir
 *    mayúsculas.
 *  - Una fecha debe existir en el calendario (se respetan los años bisiestos).
 *  - Se distingue un valor con forma de fecha pero imposible (`nonexistent_date`)
 *    de uno que no tiene forma de fecha (`invalid_format`).
 *
 * Este módulo no decide la lectura preferida de una fecha ambigua ni conoce los
 * tipos de incidencia: eso es tarea de interpretDate y del validador. Devuelve
 * fechas como texto ISO (YYYY-MM-DD).
 */

export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD", "DD-MM-YYYY", "DD-mmm-YYYY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export type DateWarning = "ambiguous_date";

export type DateError =
  | "empty"
  | "invalid_format" // no tiene forma de fecha en ningún formato conocido
  | "nonexistent_date"; // tiene forma de fecha, pero no existe en el calendario

export interface DateCandidate {
  format: DateFormat;
  /** Fecha ISO (YYYY-MM-DD). */
  value: string;
}
/**
 * `formats` de un resultado inequívoco son los formatos que leen el valor como
 * esa misma fecha. Si hay más de uno (`10/10/2022`), el valor es inequívoco
 * como fecha pero no distingue entre formatos: la inferencia de formato por
 * columna (sección 9, punto 2) solo debe contarlo como evidencia cuando
 * `formats` tenga un único elemento.
 */
export type DateResult =
  | { status: "unambiguous"; value: string; original: string; formats: DateFormat[] }
  | { status: "ambiguous"; original: string; candidates: [DateCandidate, ...DateCandidate[]] }
  | { status: "invalid"; original: string; reason: DateError };

const MONTHS: Readonly<Record<string, number>> = {
  ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6,
  jul: 7, ago: 8, aug: 8, sep: 9, oct: 10, nov: 11, dic: 12, dec: 12,
};

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

interface Reading {
  format: DateFormat;
  year: number;
  month: number;
  day: number;
}

/** Todas las lecturas con la forma de algún formato, existan o no en el calendario. */
function readings(text: string): Reading[] {
  const found: Reading[] = [];

  const slashes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (slashes) {
    const first = Number(slashes[1]);
    const second = Number(slashes[2]);
    const year = Number(slashes[3]);
    found.push({ format: "DD/MM/YYYY", day: first, month: second, year });
    found.push({ format: "MM/DD/YYYY", month: first, day: second, year });
  }

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) {
    found.push({ format: "YYYY-MM-DD", year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) });
  }

  const dashes = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(text);
  if (dashes) {
    found.push({ format: "DD-MM-YYYY", day: Number(dashes[1]), month: Number(dashes[2]), year: Number(dashes[3]) });
  }

  const named = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(text);
  if (named) {
    const month = MONTHS[(named[2] ?? "").toLowerCase()];
    if (month !== undefined) {
      found.push({ format: "DD-mmm-YYYY", day: Number(named[1]), month, year: Number(named[3]) });
    }
  }

  return found;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function existsInCalendar({ year, month, day }: Reading): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = month === 2 && isLeapYear(year) ? 29 : (DAYS_IN_MONTH[month - 1] ?? 0);
  return day <= daysInMonth;
}

function toIso({ year, month, day }: Reading): string {
  const pad = (value: number, length: number) => String(value).padStart(length, "0");
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

export function parseDate(input: string): DateResult {
  const original = input;
  const text = input.trim();

  const invalid = (reason: DateError): DateResult => ({ status: "invalid", original, reason });

  if (text === "") return invalid("empty");

  const shaped = readings(text);
  if (shaped.length === 0) return invalid("invalid_format");

  const candidates = shaped
    .filter(existsInCalendar)
    .map((reading): DateCandidate => ({ format: reading.format, value: toIso(reading) }));

  const [first, ...rest] = candidates;
  if (first === undefined) return invalid("nonexistent_date");

  if (new Set(candidates.map((candidate) => candidate.value)).size === 1) {
    return { status: "unambiguous", value: first.value, original, formats: candidates.map((c) => c.format) };
  }
  return { status: "ambiguous", original, candidates: [first, ...rest] };
}