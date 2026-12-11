/**
 * Conectores sin valor para reconocer un encabezado ("Fecha de ingreso" y
 * "Fecha ingreso" son lo mismo). Es la única lista del motor: `matchHeader`
 * compara ya texto normalizado y no debe volver a filtrar.
 */
const IGNORED_TOKENS = new Set([
  "de",
  "del",
  "la",
  "las",
  "el",
  "los",
  "un",
  "una",
  "unos",
  "unas",
  "que",
  "y",
  "the",
  "of",
]);

/**
 * Lleva un encabezado a su forma comparable (spec §8.1, punto 1): minúsculas,
 * sin tildes, la puntuación como separador, sin espacios sobrantes y sin
 * conectores. Solo ignora palabras completas. Es idempotente.
 *
 * El resultado solo sirve para comparar; el encabezado original se conserva
 * aparte.
 */
export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter((token) => !IGNORED_TOKENS.has(token))
    .join(" ");
}