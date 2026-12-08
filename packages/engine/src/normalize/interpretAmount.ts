import type { Cell, CellLocation } from "../review/cell";
import { parseAmount } from "./parseAmount";

/** Convierte el resultado de parseAmount en una celda con su ubicación y su original. */
export function interpretAmount(original: string, location: CellLocation): Cell {
  const result = parseAmount(original);

  switch (result.status) {
    case "valid":
      return { location, original, interpretation: { kind: "clean", value: result.value } };
    case "warning":
      return {
        location,
        original,
        interpretation: { kind: "warning", suggested: result.value, warning: result.warning },
      };
    case "invalid":
      return { location, original, interpretation: { kind: "invalid", reason: result.reason } };
  }
}
