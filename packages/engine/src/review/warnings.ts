import { cellState, type Cell, type CellValue, type WarningCode } from "./cell";

export interface WarningInfo {
  /**
   * Una lectura ambigua no se preselecciona en la vista previa de aplicación
   * en lote: la persona revisora debe marcarla a conciencia.
   */
  ambiguous: boolean;
  /** Plantilla del mensaje de la celda; {suggested} lleva el valor sugerido. */
  message: string;
}

/** Catálogo único de advertencias: la interfaz, los reportes y Koga lo comparten. */
export const WARNING_CATALOG: Record<WarningCode, WarningInfo> = {
  repeated_separator: {
    ambiguous: false,
    message: "Usa el mismo separador para miles y decimales. Se sugiere {suggested}. ¿Aplicar?",
  },
  ambiguous_separator: {
    ambiguous: true,
    message: "El separador puede ser de miles o decimal. Se sugiere {suggested}, leído como miles. ¿Aplicar?",
  },
  extra_decimals: {
    ambiguous: false,
    message: "Tiene más de dos decimales. Se sugiere {suggested}. ¿Aplicar?",
  },
  ambiguous_date: {
    ambiguous: true,
    message: "La fecha puede leerse como día/mes o como mes/día. Se sugiere {suggested}. ¿Aplicar?",
  },
};

/**
 * Formato canónico de lo sugerido: los montos llevan punto decimal, sin
 * separador de miles y con al menos dos decimales (1130.20); los textos,
 * como vienen (las fechas ya serán YYYY-MM-DD).
 */
export function formatSuggested(value: CellValue): string {
  if (typeof value === "string") return value;
  const decimals = value.toString().split(".")[1]?.length ?? 0;
  return value.toFixed(Math.max(2, decimals));
}

/** Mensaje de una celda con sugerencia pendiente; undefined en cualquier otro estado. */
export function describeSuggestion(cell: Cell): string | undefined {
  if (cellState(cell) !== "suggested" || cell.interpretation.kind !== "warning") return undefined;
  const { warning, suggested } = cell.interpretation;
  return WARNING_CATALOG[warning].message.replace("{suggested}", formatSuggested(suggested));
}
