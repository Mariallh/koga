import { cellId, cellState, type Cell, type CellLocation, type CellValue, type WarningCode } from "./cell";

export interface ReviewContext {
  reviewer: string;
  /** Fecha y hora en ISO. La entrega quien llama, para que el motor sea determinista. */
  at: string;
  comment?: string;
  /** Agrupa las celdas resueltas con una misma acción en lote. */
  batchId?: string;
}

/** Entrada del historial de cambios (sección 13 de la especificación). */
export interface HistoryEntry {
  batchId: string | null;
  location: CellLocation;
  original: string;
  /** Valor normalizado resultante; null al revertir. */
  value: CellValue | null;
  /** Regla aplicada: el código de advertencia o "manual" si no había sugerencia. */
  rule: WarningCode | "manual";
  action: "confirmed" | "corrected" | "reverted";
  reviewer: string;
  at: string;
  comment?: string;
}

export interface ReviewResult {
  cells: Cell[];
  history: HistoryEntry[];
  /** Ids seleccionados que existen pero a los que la acción no aplica (o que no existen). */
  skipped: string[];
}

function ruleOf(cell: Cell): WarningCode | "manual" {
  return cell.interpretation.kind === "warning" ? cell.interpretation.warning : "manual";
}

function entryFor(
  cell: Cell,
  action: HistoryEntry["action"],
  value: CellValue | null,
  ctx: ReviewContext,
): HistoryEntry {
  return {
    batchId: ctx.batchId ?? null,
    location: cell.location,
    original: cell.original,
    value,
    rule: ruleOf(cell),
    action,
    reviewer: ctx.reviewer,
    at: ctx.at,
    ...(ctx.comment === undefined ? {} : { comment: ctx.comment }),
  };
}

/**
 * Aplica la sugerencia a las celdas seleccionadas. Solo actúa sobre las que
 * están en estado "sugerido"; el resto se devuelve intacto y se informa en
 * `skipped`. No modifica las celdas recibidas.
 */
export function applySuggestions(cells: readonly Cell[], ids: Iterable<string>, ctx: ReviewContext): ReviewResult {
  const selected = new Set(ids);
  const result: ReviewResult = { cells: [], history: [], skipped: [] };

  for (const cell of cells) {
    const id = cellId(cell.location);
    if (!selected.has(id)) {
      result.cells.push(cell);
      continue;
    }
    selected.delete(id);

    if (cellState(cell) !== "suggested" || cell.interpretation.kind !== "warning") {
      result.cells.push(cell);
      result.skipped.push(id);
      continue;
    }
    result.cells.push({ ...cell, resolution: { kind: "applied" } });
    result.history.push(entryFor(cell, "confirmed", cell.interpretation.suggested, ctx));
  }

  result.skipped.push(...selected); // ids que no existen entre las celdas
  return result;
}

/** Corrige a mano una celda (cualquier estado). */
export function correctManually(
  cells: readonly Cell[],
  id: string,
  value: CellValue,
  ctx: ReviewContext,
): ReviewResult {
  const result: ReviewResult = { cells: [], history: [], skipped: [] };
  let found = false;

  for (const cell of cells) {
    if (cellId(cell.location) !== id) {
      result.cells.push(cell);
      continue;
    }
    found = true;
    result.cells.push({ ...cell, resolution: { kind: "manual", value } });
    result.history.push(entryFor(cell, "corrected", value, ctx));
  }

  if (!found) result.skipped.push(id);
  return result;
}

/** Revierte las celdas seleccionadas que tengan una decisión: vuelven a su estado original. */
export function revertCells(cells: readonly Cell[], ids: Iterable<string>, ctx: ReviewContext): ReviewResult {
  const selected = new Set(ids);
  const result: ReviewResult = { cells: [], history: [], skipped: [] };

  for (const cell of cells) {
    const id = cellId(cell.location);
    if (!selected.has(id)) {
      result.cells.push(cell);
      continue;
    }
    selected.delete(id);

    if (cell.resolution === undefined) {
      result.cells.push(cell);
      result.skipped.push(id);
      continue;
    }
    result.cells.push({ location: cell.location, original: cell.original, interpretation: cell.interpretation });
    result.history.push(entryFor(cell, "reverted", null, ctx));
  }

  result.skipped.push(...selected);
  return result;
}

/**
 * Ids de las celdas cuya última decisión pertenece a este lote y siguen
 * vigentes. Sirve para revertir un lote completo sin deshacer una corrección
 * posterior hecha sobre alguna de sus celdas.
 */
export function cellIdsOfBatch(history: readonly HistoryEntry[], batchId: string): string[] {
  const lastEntry = new Map<string, HistoryEntry>();
  for (const entry of history) lastEntry.set(cellId(entry.location), entry);

  return [...lastEntry.entries()]
    .filter(([, entry]) => entry.batchId === batchId && entry.action !== "reverted")
    .map(([id]) => id);
}
