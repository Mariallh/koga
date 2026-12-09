import type { Cell, CellLocation } from "../review/cell";
import { parseDate, type DateFormat } from "./parseDate";

export type AmbiguousDateReading = "dayFirst" | "monthFirst";

export interface DateOptions {
  /**
   * Lectura de las fechas ambiguas: día/mes (por omisión) o mes/día.
   * Más adelante la fijará el formato elegido para la columna (sección 9).
   */
  ambiguousDateReading?: AmbiguousDateReading;
}

/** Convierte el resultado de parseDate en una celda con su ubicación y su original. */
export function interpretDate(original: string, location: CellLocation, options: DateOptions = {}): Cell {
  const result = parseDate(original);
  switch (result.status) {
    case "unambiguous":
      return { location, original, interpretation: { kind: "clean", value: result.value } };
    case "ambiguous": {
      const reading = options.ambiguousDateReading ?? "dayFirst";
      const preferred = reading === "dayFirst" ? "DD/MM/YYYY" : "MM/DD/YYYY";
      const [first] = result.candidates;
      const chosen = result.candidates.find((c) => c.format === preferred) ?? first;
      return {
        location,
        original,
        interpretation: { kind: "warning", suggested: chosen.value, warning: "ambiguous_date" },
      };
    }
    case "invalid":
      return { location, original, interpretation: { kind: "invalid", reason: result.reason } };
  }
}