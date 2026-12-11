import type { ContentDetectionResult, DetectorOptions } from "./types";

export const DEFAULT_CONTENT_THRESHOLD = 0.8;

/**
 * Mide qué proporción de los valores no vacíos de una columna cumple un criterio.
 * Es el esqueleto común de todos los detectores de contenido.
 */
export function evaluateColumn(
  values: string[],
  matchesValue: (value: string) => boolean,
  options: DetectorOptions = {},
): ContentDetectionResult {
  const threshold = options.threshold ?? DEFAULT_CONTENT_THRESHOLD;

  const nonEmptyValues = values
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  const total = nonEmptyValues.length;
  const matches = nonEmptyValues.filter((value) => matchesValue(value)).length;
  const ratio = total === 0 ? 0 : matches / total;

  return { total, matches, ratio, detected: total > 0 && ratio >= threshold };
}
