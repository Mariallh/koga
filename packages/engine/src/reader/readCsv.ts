import Papa from "papaparse";

/** Delimitadores que el motor sabe detectar (sección 7 de la especificación). */
export const SUPPORTED_DELIMITERS = [",", ";", "\t"] as const;
export type Delimiter = (typeof SUPPORTED_DELIMITERS)[number];

export interface ReadCsvOptions {
  /** Si se indica, se usa en lugar de la detección automática. */
  delimiter?: Delimiter;
}

export interface CsvRow {
  /**
  * Línea del archivo original donde empieza el registro, con la cabecera como
  * línea 1 (sección 7). Coincide con la fila de una hoja de cálculo salvo que
  * un campo entrecomillado ocupe varias líneas. Las filas vacías ignoradas
  * conservan su numeración.
  */
  rowNumber: number;
  /** Valores en texto, indexados por el encabezado de la columna (ver `headers`). */
  values: Record<string, string>;
   /**
   * Valores más allá de la última columna con encabezado, en su posición original.
   * Ausente si ninguno tiene contenido (un delimitador final no cuenta).
   */
  extraValues?: string[];
}

 /**
 * Problema de estructura del archivo. El lector no juzga los datos (eso es
 * tarea de la validación): solo avisa cuando no pudo leer el archivo de forma
 * fiable, para que ningún dato se pierda o se pise en silencio.
 */
export type CsvIssue =
  /** Comilla sin cerrar: el resto del archivo quedó dentro de un solo campo. */
  | { kind: "unclosed_quote"; rowNumber: number | null }
  | { kind: "malformed_quote"; rowNumber: number | null }
  /** No se pudo detectar el delimitador; se usó la coma. */
  | { kind: "delimiter_not_detected" }
  /** Encabezado vacío: la columna recibió el nombre `key`. */
  | { kind: "empty_header"; column: number; key: string }
  /** Encabezado repetido: la columna recibió el nombre `key` para no pisar a la anterior. */
  | { kind: "duplicate_header"; column: number; header: string; key: string }
   /**
   * Fila con más valores que encabezados. `extraCount` es la cantidad de valores
   * sobrantes con contenido; los sobrantes (incluidos los vacíos, para conservar
   * su posición) están en `extraValues` de la fila.*/
  | { kind: "extra_fields"; rowNumber: number; extraCount: number }
  /** Cualquier otro error de PapaParse, para que ninguno quede oculto. */
  | { kind: "parse_error"; code: string; rowNumber: number | null };

export interface CsvReadResult {
  delimiter: Delimiter;
  /** Nombres únicos de columna: los originales, salvo los vacíos o repetidos (ver `issues`). */
  headers: string[];
  rows: CsvRow[];
  issues: CsvIssue[];
}

/** Saltos de línea dentro de un campo: CRLF, LF o CR, y cada uno cuenta una sola vez. */
function countLineBreaks(text: string): number {
  return (text.match(/\r\n|\r|\n/g) ?? []).length;
}

/** Línea de inicio de cada registro; los campos entrecomillados pueden ocupar varias líneas. */
function recordStartLines(records: readonly string[][]): number[] {
  const lines: number[] = [];
  let line = 1;
  for (const fields of records) {
    lines.push(line);
    line += 1 + fields.reduce((total, field) => total + countLineBreaks(field), 0);
  }
  return lines;
}

function issueFromParseError(error: Papa.ParseError, startLines: readonly number[]): CsvIssue {
  const rowNumber = error.row === undefined ? null : (startLines[error.row] ?? null);
  switch (error.code) {
    case "MissingQuotes":
      return { kind: "unclosed_quote", rowNumber };
    case "InvalidQuotes":
      return { kind: "malformed_quote", rowNumber };
    case "UndetectableDelimiter":
      return { kind: "delimiter_not_detected" };
    default:
      return { kind: "parse_error", code: error.code, rowNumber };
  }
}

/** Devuelve nombres de columna únicos y anota los cambios en `issues`. */
function uniqueHeaders(raw: readonly string[], issues: CsvIssue[]): string[] {
  const used = new Set<string>();
  const free = (base: string): string => {
    let key = base;
    for (let attempt = 2; used.has(key); attempt += 1) key = `${base} (${attempt})`;
    used.add(key);
    return key;
  };

  return raw.map((header, index) => {
    const column = index + 1;
    if (header.trim() === "") {
      const key = free(`Columna ${column}`);
      issues.push({ kind: "empty_header", column, key });
      return key;
    }
    if (!used.has(header)) {
      used.add(header);
      return header;
    }
    const key = free(header);
    issues.push({ kind: "duplicate_header", column, header, key });
    return key;
  });
}

 /**
 * Lee el contenido de un CSV ya cargado en memoria.
 * Recibe texto (no una ruta) para que el motor funcione igual desde la
 * línea de comandos, el servidor o el navegador.
 * No interpreta ni modifica valores: solo los separa en filas y columnas, y
 * avisa en `issues` de cualquier problema de estructura.
 */
export function readCsv(text: string, options: ReadCsvOptions = {}): CsvReadResult {
  const clean = text.replace(/^\uFEFF/, ""); // tolera la marca BOM

  const parsed = Papa.parse<string[]>(clean, {
    delimiter: options.delimiter ?? "", // "" activa la detección automática
    delimitersToGuess: [...SUPPORTED_DELIMITERS],
    skipEmptyLines: false, // se filtran después para conservar la numeración
  });

  const delimiter = parsed.meta.delimiter as Delimiter;
  const records = parsed.data;
  const startLines = recordStartLines(records);
  const issues: CsvIssue[] = parsed.errors.map((error) => issueFromParseError(error, startLines));

  const [headerFields, ...dataRecords] = records;
  if (headerFields === undefined) {
    return { delimiter, headers: [], rows: [], issues };
  }

  const headers = uniqueHeaders(headerFields, issues);

  const rows: CsvRow[] = [];
  dataRecords.forEach((fields, index) => {
    if (fields.every((field) => field.trim() === "")) return;

    const rowNumber = startLines[index + 1] ?? index + 2;
    const values: Record<string, string> = Object.fromEntries(
      headers.map((header, column) => [header, fields[column] ?? ""]),
    );

    const extra = fields.slice(headers.length);
    const extraWithContent = extra.filter((value) => value.trim() !== "").length;
    if (extraWithContent > 0) {
      rows.push({ rowNumber, values, extraValues: extra });
      issues.push({ kind: "extra_fields", rowNumber, extraCount: extraWithContent });
    } else {
      rows.push({ rowNumber, values });
    }
  });

  return { delimiter, headers, rows, issues };
}
