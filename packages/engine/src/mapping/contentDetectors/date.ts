import { evaluateColumn } from "./evaluateColumn";
import type { ContentDetectionResult, DetectorOptions } from "./types";
import { parseDate } from "../../normalize/parseDate";

export function detectDate(
  values: string[],
  options: DetectorOptions = {},
): ContentDetectionResult {
  return evaluateColumn(values, (value) => {
    const result = parseDate(value);
    // Coincide si es inequívoco, ambiguo, o si es inválido PERO tiene forma de fecha.
    // El validador de negocio se encargará de reportar el error del valor.
    return result.status !== "invalid" || result.reason === "nonexistent_date";
  }, options);
}