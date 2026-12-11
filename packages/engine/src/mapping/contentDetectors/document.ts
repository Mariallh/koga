import { evaluateColumn } from "./evaluateColumn";
import type { ContentDetectionResult, DetectorOptions } from "./types";

/**
 * Formato de un documento de identidad:
 * - Prefijo opcional V, E o J, con guion o espacios (V-12345678, V12345678).
 * - Cuerpo de 6 a 10 dígitos, continuos (12345678) o agrupados en miles con
 *   puntos (12.345.678).
 *
 * No se aceptan guiones entre grupos de dígitos: así se descartan fechas
 * (2024-03-15) y períodos (2024-03). No comprueba la autenticidad ni valida
 * un dígito verificador por el momento.
 */
const DOCUMENT_PATTERN =
  /^(?:[VEJ]\s*-?\s*)?(\d{6,10}|\d{1,3}(?:\.\d{3})+)$/i;

function isValidDocumentFormat(value: string): boolean {
  const match = DOCUMENT_PATTERN.exec(value);
  const body = match?.[1];
  if (body === undefined) return false;

  const digitCount = body.replace(/\./g, "").length;
  return digitCount >= 6 && digitCount <= 10;
}

export function detectDocument(
  values: string[],
  options: DetectorOptions = {},
): ContentDetectionResult {
  return evaluateColumn(values, isValidDocumentFormat, options);
}
