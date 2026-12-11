/**
 * Similitud de texto para el reconocimiento aproximado de encabezados
 * (spec §8.1, punto 3). Es una función propia, sin librerías (spec §18).
 *
 * Asume entradas ya normalizadas con `normalizeHeader` (minúsculas, ASCII):
 * compara unidades de código UTF-16, no caracteres Unicode completos.
 */

/** Peso de la distancia de edición y de la subsecuencia común en la mezcla final. */
const EDIT_WEIGHT = 0.65;
const ORDER_WEIGHT = 0.35;

/**
 * Lee una posición de una fila de la matriz de programación dinámica.
 *
 * Con `noUncheckedIndexedAccess`, `row[index]` es `number | undefined`. Aquí el
 * algoritmo garantiza que el índice existe; si algún día no fuera así, falla
 * con un mensaje claro en lugar de propagar un `undefined` (que `!` ocultaría).
 */
export function readCell(row: readonly number[], index: number): number {
  const value = row[index];

  if (value === undefined) {
    throw new Error(`Índice inválido en la matriz de similitud: ${index}`);
  }

  return value;
}

/** Distancia de Levenshtein: mínimo de inserciones, eliminaciones y sustituciones. */
export function levenshteinDistance(a: string, b: string): number {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i++) {
    const current = [i];

    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      current[j] = Math.min(
        readCell(current, j - 1) + 1,
        readCell(previous, j) + 1,
        readCell(previous, j - 1) + cost,
      );
    }

    for (let j = 0; j <= b.length; j++) {
      previous[j] = readCell(current, j);
    }
  }

  return readCell(previous, b.length);
}

/**
 * Longitud de la mayor subsecuencia común (LCS): respeta el orden de los
 * caracteres, aunque no necesariamente su posición exacta.
 */
export function longestCommonSubsequenceLength(a: string, b: string): number {
  const previous = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    const current = new Array<number>(b.length + 1).fill(0);

    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        current[j] = readCell(previous, j - 1) + 1;
      } else {
        current[j] = Math.max(readCell(previous, j), readCell(current, j - 1));
      }
    }

    for (let j = 0; j <= b.length; j++) {
      previous[j] = readCell(current, j);
    }
  }

  return readCell(previous, b.length);
}

/**
 * Similitud entre 0 y 1: mezcla la distancia de edición y la coincidencia
 * ordenada. No es una probabilidad estadística.
 */
export function characterSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;

  const maxLength = Math.max(a.length, b.length);

  const editSimilarity = 1 - levenshteinDistance(a, b) / maxLength;
  const orderedSimilarity = longestCommonSubsequenceLength(a, b) / maxLength;

  return editSimilarity * EDIT_WEIGHT + orderedSimilarity * ORDER_WEIGHT;
}