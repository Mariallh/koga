import { describe, expect, it } from "vitest";
import {
  applySuggestions,
  cellId,
  cellState,
  describeSuggestion,
  effectiveValue,
  groupPendingSuggestions,
  interpretDate,
  type CellLocation,
} from "../src";

const location: CellLocation = { block: "employees", rowNumber: 2, field: "hireDate" };
const ctx = { reviewer: "María", at: "2026-12-07T10:00:00Z" };

describe("interpretDate", () => {
  it("fecha inequívoca: celda limpia con la fecha ISO", () => {
    expect(interpretDate("15/01/2020", location)).toEqual({
      location,
      original: "15/01/2020",
      interpretation: { kind: "clean", value: "2020-01-15" },
    });
  });

  it("fecha ambigua: sugiere la lectura día/mes por omisión y no aplica nada", () => {
    const cell = interpretDate("03/05/2021", location);
    expect(cell.interpretation).toEqual({ kind: "warning", suggested: "2021-05-03", warning: "ambiguous_date" });
    expect(cell.original).toBe("03/05/2021");
    expect(cell.resolution).toBeUndefined();
    expect(effectiveValue(cell)).toBeUndefined();
  });

  it("respeta la lectura mes/día cuando se indica", () => {
    const cell = interpretDate("03/05/2021", location, { ambiguousDateReading: "monthFirst" });
    expect(cell.interpretation).toEqual({ kind: "warning", suggested: "2021-03-05", warning: "ambiguous_date" });
  });

  it("indicar día/mes equivale a la lectura por omisión", () => {
    expect(interpretDate("03/05/2021", location, { ambiguousDateReading: "dayFirst" })).toEqual(
      interpretDate("03/05/2021", location),
    );
  });

  it("la lectura elegida no cambia las fechas inequívocas", () => {
    expect(interpretDate("15/01/2020", location, { ambiguousDateReading: "monthFirst" }).interpretation).toEqual({
      kind: "clean",
      value: "2020-01-15",
    });
  });

  it("fecha inexistente o con otra forma: celda inválida con el motivo", () => {
    expect(interpretDate("31/02/2021", location).interpretation).toEqual({ kind: "invalid", reason: "nonexistent_date" });
    expect(interpretDate("hola", location).interpretation).toEqual({ kind: "invalid", reason: "invalid_format" });
    expect(interpretDate("", location).interpretation).toEqual({ kind: "invalid", reason: "empty" });
  });

  it("conserva el original exactamente como llegó", () => {
    expect(interpretDate(" 03/05/2021 ", location).original).toBe(" 03/05/2021 ");
  });
});

describe("interpretDate: revisión de la sugerencia", () => {
  it("muestra el valor sugerido y pide confirmación", () => {
    expect(describeSuggestion(interpretDate("03/05/2021", location))).toBe(
      "La fecha puede leerse como día/mes o como mes/día. Se sugiere 2021-05-03. ¿Aplicar?",
    );
  });

  it("no se preselecciona en la vista previa en lote, porque es ambigua", () => {
    const cell = interpretDate("03/05/2021", location);
    expect(groupPendingSuggestions([cell])).toEqual([
      {
        block: "employees",
        field: "hireDate",
        warning: "ambiguous_date",
        cellIds: [cellId(location)],
        count: 1,
        preselected: false,
      },
    ]);
  });

  it("se confirma con el mismo flujo que los montos y el original no cambia", () => {
    const cell = interpretDate("03/05/2021", location);
    const result = applySuggestions([cell], [cellId(location)], ctx);
    expect(cellState(result.cells[0]!)).toBe("confirmed");
    expect(effectiveValue(result.cells[0]!)).toBe("2021-05-03");
    expect(result.cells[0]!.original).toBe("03/05/2021");
    expect(result.history).toMatchObject([{ action: "confirmed", rule: "ambiguous_date", value: "2021-05-03" }]);
  });
});