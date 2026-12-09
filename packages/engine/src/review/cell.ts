import type { BlockId } from "../model/blocks";
import type { AmountError, AmountWarning } from "../normalize/parseAmount";
import type { DateError, DateWarning } from "../normalize/parseDate";

/** Códigos de advertencia de los normalizadores (montos y fechas). */
export type WarningCode = AmountWarning | DateWarning;
export type InvalidReason = AmountError | DateError;

/** Montos como número; fechas y textos como cadena. */
export type CellValue = string | number;

export interface CellLocation {
  block: BlockId;
  /** Número de fila del archivo original (cabecera = 1). */
  rowNumber: number;
  /** Identificador del campo del modelo (por ejemplo, "baseSalary"). */
  field: string;
}

/** Lo que el motor entendió de un valor. No cambia nunca. */
export type Interpretation =
  | { kind: "clean"; value: CellValue }
  | { kind: "warning"; suggested: CellValue; warning: WarningCode }
  | { kind: "invalid"; reason: InvalidReason };

/** Decisión de la persona revisora sobre una celda. */
export type Resolution = { kind: "applied" } | { kind: "manual"; value: CellValue };

export interface Cell {
  location: CellLocation;
  /** Valor tal como llegó del archivo. Nunca se modifica. */
  original: string;
  interpretation: Interpretation;
  /** Ausente mientras nadie haya decidido. Revertir es quitar este campo. */
  resolution?: Resolution;
}

export type CellState = "clean" | "suggested" | "confirmed" | "corrected" | "invalid";

/** Nombres para la interfaz y el historial (sección 13 de la especificación). */
export const CELL_STATE_LABELS: Record<CellState, string> = {
  clean: "Sin observaciones",
  suggested: "Sugerido",
  confirmed: "Confirmado",
  corrected: "Corregido a mano",
  invalid: "Con error",
};

export function cellId({ block, rowNumber, field }: CellLocation): string {
  return `${block}:${rowNumber}:${field}`;
}

export function cellState(cell: Cell): CellState {
  if (cell.resolution?.kind === "manual") return "corrected";
  switch (cell.interpretation.kind) {
    case "clean":
      return "clean";
    case "invalid":
      return "invalid";
    case "warning":
      return cell.resolution?.kind === "applied" ? "confirmed" : "suggested";
  }
}

/**
 * Valor que entra a la salida: solo lo inequívoco o lo ya aceptado por la
 * persona revisora. Una sugerencia pendiente no cuenta.
 */
export function effectiveValue(cell: Cell): CellValue | undefined {
  if (cell.resolution?.kind === "manual") return cell.resolution.value;
  const { interpretation } = cell;
  if (interpretation.kind === "clean") return interpretation.value;
  if (interpretation.kind === "warning" && cell.resolution?.kind === "applied") {
    return interpretation.suggested;
  }
  return undefined;
}

/**
 * Valor con el que se validan las reglas de negocio (rangos, cruces): incluye
 * la sugerencia pendiente, para que los errores aparezcan sin esperar la
 * confirmación y los conteos de filas válidas sean honestos.
 */
export function validationValue(cell: Cell): CellValue | undefined {
  const effective = effectiveValue(cell);
  if (effective !== undefined) return effective;
  return cell.interpretation.kind === "warning" ? cell.interpretation.suggested : undefined;
}

export function countByState(cells: readonly Cell[]): Record<CellState, number> {
  const counts: Record<CellState, number> = { clean: 0, suggested: 0, confirmed: 0, corrected: 0, invalid: 0 };
  for (const cell of cells) counts[cellState(cell)] += 1;
  return counts;
}
