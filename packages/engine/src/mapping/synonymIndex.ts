import { BLOCKS, type BlockId } from "../model/blocks";
import { normalizeHeader } from "./normalizeHeader";

/**
 * Identificador de un campo dentro de su bloque (`BLOCKS[block].fields[].id`).
 * Es `string` mientras `blocks.ts` no exponga ids literales; por eso
 * `buildSynonymIndex` comprueba en ejecución que el campo exista en el bloque.
 */
export type FieldId = string;

/** Alias de un bloque, por campo, tal como se escriben en el diccionario. */
export type BlockSynonyms = Readonly<Record<FieldId, readonly string[]>>;

/**
 * Construye el índice "alias normalizado → campo" de un bloque y, al hacerlo,
 * valida el diccionario. Falla con un mensaje que nombra el bloque y el alias si:
 *  - un campo no existe en `BLOCKS[block]`;
 *  - un alias queda vacío al normalizarlo (por ejemplo, "de la"): sería un dato
 *    que nunca coincide y que no se notaría;
 *  - dos campos del mismo bloque comparten un alias normalizado.
 *
 * Es una función pura: recibe el diccionario como parámetro para poder probar
 * los errores con diccionarios inválidos.
 */
export function buildSynonymIndex(block: BlockId, synonyms: BlockSynonyms): Map<string, FieldId> {
  const validFieldIds = new Set(BLOCKS[block].fields.map((field) => field.id));
  const index = new Map<string, FieldId>();

  for (const [fieldId, aliases] of Object.entries(synonyms)) {
    if (!validFieldIds.has(fieldId)) {
      throw new Error(`El campo "${fieldId}" del bloque "${block}" no existe en BLOCKS.`);
    }

    for (const alias of aliases) {
      const normalized = normalizeHeader(alias);

      if (normalized === "") {
        throw new Error(`En "${block}", el alias "${alias}" de "${fieldId}" queda vacío al normalizarlo.`);
      }

      const existing = index.get(normalized);

      if (existing !== undefined && existing !== fieldId) {
        throw new Error(`En "${block}", el alias "${normalized}" está en "${existing}" y en "${fieldId}".`);
      }

      index.set(normalized, fieldId);
    }
  }

  return index;
}