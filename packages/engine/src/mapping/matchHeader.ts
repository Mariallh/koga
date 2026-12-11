import type { BlockId } from "../model/blocks";
import { normalizeHeader } from "./normalizeHeader";
import { characterSimilarity, readCell } from "./textSimilarity";
import { headerSynonyms } from "./headerSynonyms";
import { buildSynonymIndex, type FieldId } from "./synonymIndex";

export interface HeaderCandidate {
  field: FieldId;
  matchedAlias: string;
  similarity: number;
}

export type HeaderMatchResult =
  | { status: "exact"; field: FieldId; matchedAlias: string; similarity: 1 }
  | { status: "approximate"; field: FieldId; matchedAlias: string; similarity: number }
  | { status: "ambiguous"; candidates: HeaderCandidate[] }
  | { status: "unmatched" };

export interface MatchHeaderOptions {
  threshold?: number;
  minMargin?: number;
}

/** Calibrados contra los 33 encabezados reales de los CSV de ejemplo. */
export const DEFAULT_THRESHOLD = 0.82;
export const DEFAULT_MIN_MARGIN = 0.08;

const synonymIndexByBlock = new Map<BlockId, Map<string, FieldId>>();

/**
 * Construye el índice del bloque en el primer uso y lo reutiliza.
 *
 * La validación del diccionario (campos existentes, alias no vacíos, sin
 * colisiones) ocurre aquí, en el primer uso de cada bloque, no al importar
 * el módulo: un diccionario malo en un bloque no debe romper el import para
 * quien usa otros. `headerSynonyms.test.ts` recorre los cinco bloques en CI,
 * así que un error se detecta en los tests, no en producción.
 */
function getIndex(block: BlockId): Map<string, FieldId> {
  const cached = synonymIndexByBlock.get(block);
  if (cached) return cached;

  const index = buildSynonymIndex(block, headerSynonyms[block]);
  synonymIndexByBlock.set(block, index);
  return index;
}

// `normalizeHeader` ya omitió conectores: aquí solo se separan tokens.
function tokenize(value: string): string[] {
  return value.split(" ").filter(Boolean);
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  // Una inicial puede abreviar una palabra: "f" frente a "fecha".
  if (a.length === 1 && b.startsWith(a)) return 0.85;
  if (b.length === 1 && a.startsWith(b)) return 0.85;
  return characterSimilarity(a, b);
}

/**
 * Compara dos secuencias de tokens respetando su orden, con programación
 * dinámica de dos filas (O(n·m) tiempo, O(m) memoria). Usa `tokenSimilarity`
 * para comparar pares de tokens, así que tolera erratas en cada palabra.
 */
function orderedTokenSimilarity(a: string, b: string): number {
  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  if (!tokensA.length || !tokensB.length) return 0;

  let previous = new Array<number>(tokensB.length + 1).fill(0);

  for (const tokenA of tokensA) {
    const current = new Array<number>(tokensB.length + 1).fill(0);

    for (const [j, tokenB] of tokensB.entries()) {
      current[j + 1] = Math.max(
        readCell(previous, j + 1),
        readCell(current, j),
        readCell(previous, j) + tokenSimilarity(tokenA, tokenB),
      );
    }
    previous = current;
  }
  return readCell(previous, tokensB.length) / Math.max(tokensA.length, tokensB.length);
}

/**
 * Devuelve un candidato por campo: el alias más parecido al encabezado.
 * Se recorre el índice (ya normalizado) en lugar de los alias crudos, así
 * no se renormaliza en cada llamada.
 */
function findCandidates(header: string, block: BlockId): HeaderCandidate[] {
  const bestByField = new Map<FieldId, HeaderCandidate>();

  for (const [normalizedAlias, fieldId] of getIndex(block)) {
    const similarity = orderedTokenSimilarity(header, normalizedAlias);

    const existing = bestByField.get(fieldId);
    if (!existing || similarity > existing.similarity) {
      bestByField.set(fieldId, { field: fieldId, matchedAlias: normalizedAlias, similarity });
    }
  }

  return [...bestByField.values()].sort((a, b) => b.similarity - a.similarity);
}

/**
 * Devuelve la mejor coincidencia de un encabezado dentro de un bloque, sin
 * aplicarla: la confirmación es humana (principio 3).
 *
 * 1. Exacta: el encabezado normalizado está en el índice del bloque.
 * 2. Aproximada: algún candidato supera `threshold` y le saca al segundo más
 *    de `minMargin`; si no, `ambiguous`.
 */
export function matchHeader(
  header: string,
  block: BlockId,
  options: MatchHeaderOptions = {},
): HeaderMatchResult {
  const normalizedHeader = normalizeHeader(header);
  if (!normalizedHeader) return { status: "unmatched" };

  const exactField = getIndex(block).get(normalizedHeader);
  if (exactField) {
    return {
      status: "exact",
      field: exactField,
      matchedAlias: normalizedHeader,
      similarity: 1,
    };
  }

  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const minMargin = options.minMargin ?? DEFAULT_MIN_MARGIN;

  const candidates = findCandidates(normalizedHeader, block).filter(
    (c) => c.similarity >= threshold,
  );

  const [best, second] = candidates;
  if (!best) return { status: "unmatched" };

  if (second && best.similarity - second.similarity < minMargin) {
    return { status: "ambiguous", candidates };
  }

  return {
    status: "approximate",
    field: best.field,
    matchedAlias: best.matchedAlias,
    similarity: best.similarity,
  };
}