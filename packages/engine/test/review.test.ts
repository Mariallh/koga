import { describe, expect, it } from "vitest";
import {
  applySuggestions,
  cellId,
  cellIdsOfBatch,
  cellState,
  correctManually,
  countByState,
  describeSuggestion,
  effectiveValue,
  formatSuggested,
  groupPendingSuggestions,
  interpretAmount,
  revertCells,
  validationValue,
  type Cell,
  type ReviewContext,
} from "../src";

const ctx: ReviewContext = { reviewer: "María", at: "2026-12-05T10:00:00Z" };

function payrollCell(original: string, rowNumber: number): Cell {
  return interpretAmount(original, { block: "payrollHistory", rowNumber, field: "grossPay" });
}

/** Seis celdas: dos con dos puntos, una ambigua, una limpia, una inválida y una en otro bloque. */
function sampleCells(): Cell[] {
  return [
    payrollCell("1.130.20", 2), // 0: sugerida (determinista)
    payrollCell("3.751.50", 3), // 1: sugerida (determinista)
    payrollCell("1.250", 4), //     2: sugerida (ambigua)
    payrollCell("1.250,50", 5), //  3: limpia
    payrollCell("abc", 6), //       4: inválida
    interpretAmount("3.751.50", { block: "profitSharingHistory", rowNumber: 2, field: "amount" }), // 5
  ];
}

const id = (cell: Cell | undefined) => cellId((cell as Cell).location);

describe("estado y valores de una celda", () => {
  it("deriva el estado a partir de la interpretación y la decisión", () => {
    const [warning, , , clean, invalid] = sampleCells() as [Cell, Cell, Cell, Cell, Cell, Cell];
    expect(cellState(clean)).toBe("clean");
    expect(cellState(invalid)).toBe("invalid");
    expect(cellState(warning)).toBe("suggested");
    expect(cellState({ ...warning, resolution: { kind: "applied" } })).toBe("confirmed");
    expect(cellState({ ...warning, resolution: { kind: "manual", value: 1130 } })).toBe("corrected");
  });

  it("la salida no incluye sugerencias pendientes, pero la validación sí", () => {
    const [warning, , , clean, invalid] = sampleCells() as [Cell, Cell, Cell, Cell, Cell, Cell];
    expect(effectiveValue(warning)).toBeUndefined();
    expect(validationValue(warning)).toBe(1130.2);
    expect(effectiveValue(clean)).toBe(1250.5);
    expect(validationValue(clean)).toBe(1250.5);
    expect(effectiveValue(invalid)).toBeUndefined();
    expect(validationValue(invalid)).toBeUndefined();
  });

  it("una sugerencia confirmada entra a la salida", () => {
    const [warning] = sampleCells() as [Cell];
    expect(effectiveValue({ ...warning, resolution: { kind: "applied" } })).toBe(1130.2);
  });

  it("cuenta las celdas por estado (para el aviso al generar la salida)", () => {
    expect(countByState(sampleCells())).toEqual({ clean: 1, suggested: 4, confirmed: 0, corrected: 0, invalid: 1 });
  });
});

describe("mensaje de la celda", () => {
  it("indica el valor sugerido con el formato canónico y pide confirmación", () => {
    const [first, , ambiguous] = sampleCells() as [Cell, Cell, Cell];
    expect(describeSuggestion(first)).toBe(
      "Usa el mismo separador para miles y decimales. Se sugiere 1130.20. ¿Aplicar?",
    );
    expect(describeSuggestion(ambiguous)).toBe(
      "El separador puede ser de miles o decimal. Se sugiere 1250.00, leído como miles. ¿Aplicar?",
    );
  });

  it("no hay mensaje si la celda está limpia, inválida o ya confirmada", () => {
    const [warning, , , clean, invalid] = sampleCells() as [Cell, Cell, Cell, Cell, Cell, Cell];
    expect(describeSuggestion(clean)).toBeUndefined();
    expect(describeSuggestion(invalid)).toBeUndefined();
    expect(describeSuggestion({ ...warning, resolution: { kind: "applied" } })).toBeUndefined();
  });

  it("formatea con al menos dos decimales y conserva los adicionales", () => {
    expect(formatSuggested(1130.2)).toBe("1130.20");
    expect(formatSuggested(1250)).toBe("1250.00");
    expect(formatSuggested(0.125)).toBe("0.125");
    expect(formatSuggested("2021-05-03")).toBe("2021-05-03");
  });
});

describe("agrupación de sugerencias pendientes", () => {
  it("agrupa por bloque, campo y código; preselecciona solo las deterministas", () => {
    const cells = sampleCells();
    expect(groupPendingSuggestions(cells)).toEqual([
      {
        block: "payrollHistory",
        field: "grossPay",
        warning: "repeated_separator",
        cellIds: [id(cells[0]), id(cells[1])],
        count: 2,
        preselected: true,
      },
      {
        block: "payrollHistory",
        field: "grossPay",
        warning: "ambiguous_separator",
        cellIds: [id(cells[2])],
        count: 1,
        preselected: false,
      },
      {
        block: "profitSharingHistory",
        field: "amount",
        warning: "repeated_separator",
        cellIds: [id(cells[5])],
        count: 1,
        preselected: true,
      },
    ]);
  });

  it("ignora las celdas que ya no están pendientes", () => {
    const cells = sampleCells();
    const { cells: after } = applySuggestions(cells, [id(cells[0]), id(cells[1])], ctx);
    expect(groupPendingSuggestions(after).map((group) => group.warning)).toEqual([
      "ambiguous_separator",
      "repeated_separator",
    ]);
  });
});

describe("aplicar sugerencias", () => {
  it("aplica un grupo completo, deja rastro por celda y no toca el original", () => {
    const cells = sampleCells();
    const snapshot = JSON.stringify(cells);
    const group = groupPendingSuggestions(cells)[0]!;

    const result = applySuggestions(cells, group.cellIds, { ...ctx, batchId: "lote-1" });

    expect(JSON.stringify(cells)).toBe(snapshot); // no muta la entrada
    expect(result.skipped).toEqual([]);
    expect(result.cells.map(cellState)).toEqual(["confirmed", "confirmed", "suggested", "clean", "invalid", "suggested"]);
    expect(result.cells.map((cell) => cell.original)).toEqual(cells.map((cell) => cell.original));
    expect(effectiveValue(result.cells[0]!)).toBe(1130.2);
    expect(effectiveValue(result.cells[1]!)).toBe(3751.5);

    expect(result.history).toEqual([
      {
        batchId: "lote-1",
        location: cells[0]!.location,
        original: "1.130.20",
        value: 1130.2,
        rule: "repeated_separator",
        action: "confirmed",
        reviewer: "María",
        at: "2026-12-05T10:00:00Z",
      },
      {
        batchId: "lote-1",
        location: cells[1]!.location,
        original: "3.751.50",
        value: 3751.5,
        rule: "repeated_separator",
        action: "confirmed",
        reviewer: "María",
        at: "2026-12-05T10:00:00Z",
      },
    ]);
  });

  it("permite aplicar solo una selección dentro de un grupo", () => {
    const cells = sampleCells();
    const result = applySuggestions(cells, [id(cells[1])], ctx);
    expect(result.cells.map(cellState).slice(0, 2)).toEqual(["suggested", "confirmed"]);
    expect(result.history).toHaveLength(1);
    expect(result.history[0]!.batchId).toBeNull();
  });

  it("incluye el comentario cuando se indica", () => {
    const cells = sampleCells();
    const result = applySuggestions(cells, [id(cells[0])], { ...ctx, comment: "Formato del cliente" });
    expect(result.history[0]!.comment).toBe("Formato del cliente");
  });

  it("omite lo que no aplica: celdas limpias, inválidas, ya confirmadas o inexistentes", () => {
    const cells = sampleCells();
    const confirmed = applySuggestions(cells, [id(cells[0])], ctx).cells;
    const result = applySuggestions(confirmed, [id(cells[0]), id(cells[3]), id(cells[4]), "payrollHistory:99:grossPay"], ctx);

    expect(result.history).toEqual([]);
    expect(result.skipped).toEqual([id(cells[0]), id(cells[3]), id(cells[4]), "payrollHistory:99:grossPay"]);
  });

  it("\"todos\" es aplicar los ids de todos los grupos", () => {
    const cells = sampleCells();
    const all = groupPendingSuggestions(cells).flatMap((group) => group.cellIds);
    const result = applySuggestions(cells, all, ctx);
    expect(countByState(result.cells)).toEqual({ clean: 1, suggested: 0, confirmed: 4, corrected: 0, invalid: 1 });
  });
});

describe("corrección manual", () => {
  it("corrige una celda inválida", () => {
    const cells = sampleCells();
    const result = correctManually(cells, id(cells[4]), 2100, ctx);
    expect(cellState(result.cells[4]!)).toBe("corrected");
    expect(effectiveValue(result.cells[4]!)).toBe(2100);
    expect(result.cells[4]!.original).toBe("abc");
    expect(result.history).toMatchObject([{ action: "corrected", rule: "manual", value: 2100, original: "abc" }]);
  });

  it("corrige una sugerencia: conserva el código de la advertencia como regla", () => {
    const cells = sampleCells();
    const result = correctManually(cells, id(cells[2]), 125, ctx);
    expect(cellState(result.cells[2]!)).toBe("corrected");
    expect(result.history).toMatchObject([{ action: "corrected", rule: "ambiguous_separator", value: 125 }]);
  });

  it("informa si la celda no existe", () => {
    const result = correctManually(sampleCells(), "payrollHistory:99:grossPay", 1, ctx);
    expect(result.skipped).toEqual(["payrollHistory:99:grossPay"]);
    expect(result.history).toEqual([]);
  });
});

describe("revertir", () => {
  it("devuelve la celda a su estado original y lo registra", () => {
    const cells = sampleCells();
    const applied = applySuggestions(cells, [id(cells[0])], ctx).cells;
    const result = revertCells(applied, [id(cells[0])], { ...ctx, at: "2026-12-05T11:00:00Z" });

    expect(cellState(result.cells[0]!)).toBe("suggested");
    expect(result.cells[0]).toEqual(cells[0]);
    expect(result.history).toMatchObject([{ action: "reverted", value: null, original: "1.130.20" }]);
  });

  it("omite las celdas que no tienen ninguna decisión", () => {
    const cells = sampleCells();
    const result = revertCells(cells, [id(cells[0])], ctx);
    expect(result.skipped).toEqual([id(cells[0])]);
    expect(result.history).toEqual([]);
  });

  it("revertir un lote no deshace una corrección posterior sobre una de sus celdas", () => {
    const cells = sampleCells();
    const batch = applySuggestions(cells, [id(cells[0]), id(cells[1])], { ...ctx, batchId: "lote-1" });
    const corrected = correctManually(batch.cells, id(cells[1]), 3751, ctx);
    const history = [...batch.history, ...corrected.history];

    const ids = cellIdsOfBatch(history, "lote-1");
    expect(ids).toEqual([id(cells[0])]);

    const reverted = revertCells(corrected.cells, ids, ctx);
    expect(reverted.cells.map(cellState).slice(0, 2)).toEqual(["suggested", "corrected"]);
  });

  it("revertir quita todas las decisiones de la celda y no recupera la anterior", () => {
    const cells = sampleCells();
    const confirmed = applySuggestions(cells, [id(cells[0])], ctx);
    const corrected = correctManually(confirmed.cells, id(cells[0]), 1130, { ...ctx, at: "2026-12-05T10:30:00Z" });
    expect(cellState(corrected.cells[0]!)).toBe("corrected");

    const reverted = revertCells(corrected.cells, [id(cells[0])], { ...ctx, at: "2026-12-05T11:00:00Z" });

    expect(cellState(reverted.cells[0]!)).toBe("suggested"); // no vuelve a "confirmed"
    expect(reverted.cells[0]).toEqual(cells[0]);
    const history = [...confirmed.history, ...corrected.history, ...reverted.history];
    expect(history.map((entry) => entry.action)).toEqual(["confirmed", "corrected", "reverted"]);
  });

  it("una celda revertida se puede volver a aplicar", () => {
    const cells = sampleCells();
    const corrected = correctManually(cells, id(cells[0]), 1130, ctx);
    const reverted = revertCells(corrected.cells, [id(cells[0])], ctx);
    const reapplied = applySuggestions(reverted.cells, [id(cells[0])], ctx);
    expect(cellState(reapplied.cells[0]!)).toBe("confirmed");
    expect(effectiveValue(reapplied.cells[0]!)).toBe(1130.2);
  });

  it("un lote ya no incluye las celdas que se revirtieron una a una", () => {
    const cells = sampleCells();
    const batch = applySuggestions(cells, [id(cells[0]), id(cells[1])], { ...ctx, batchId: "lote-1" });
    const reverted = revertCells(batch.cells, [id(cells[0])], ctx);
    expect(cellIdsOfBatch([...batch.history, ...reverted.history], "lote-1")).toEqual([id(cells[1])]);
  });
});
