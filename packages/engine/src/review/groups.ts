import type { BlockId } from "../model/blocks";
import { cellId, cellState, type Cell, type WarningCode } from "./cell";
import { WARNING_CATALOG } from "./warnings";

export interface SuggestionGroup {
  block: BlockId;
  field: string;
  warning: WarningCode;
  cellIds: string[];
  count: number;
  /** Los grupos deterministas vienen marcados en la vista previa; los ambiguos, no. */
  preselected: boolean;
}

/**
 * Agrupa las sugerencias pendientes por (bloque, campo, código de advertencia),
 * que es la unidad sobre la que la persona revisora decide una sola vez.
 * Respeta el orden de primera aparición.
 */
export function groupPendingSuggestions(cells: readonly Cell[]): SuggestionGroup[] {
  const groups = new Map<string, SuggestionGroup>();

  for (const cell of cells) {
    if (cellState(cell) !== "suggested" || cell.interpretation.kind !== "warning") continue;

    const { block, field } = cell.location;
    const { warning } = cell.interpretation;
    const key = `${block}|${field}|${warning}`;

    let group = groups.get(key);
    if (group === undefined) {
      group = { block, field, warning, cellIds: [], count: 0, preselected: !WARNING_CATALOG[warning].ambiguous };
      groups.set(key, group);
    }
    group.cellIds.push(cellId(cell.location));
    group.count += 1;
  }

  return [...groups.values()];
}
