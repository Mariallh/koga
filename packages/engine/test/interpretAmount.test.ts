import { describe, expect, it } from "vitest";
import { interpretAmount, type CellLocation } from "../src";

const location: CellLocation = { block: "payrollHistory", rowNumber: 2, field: "grossPay" };

describe("interpretAmount", () => {
  it("monto inequívoco: celda limpia con su valor", () => {
    expect(interpretAmount("1.250,50", location)).toEqual({
      location,
      original: "1.250,50",
      interpretation: { kind: "clean", value: 1250.5 },
    });
  });

  it("monto atípico: guarda la sugerencia y el código, sin aplicar nada", () => {
    const cell = interpretAmount("1.130.20", location);
    expect(cell.interpretation).toEqual({ kind: "warning", suggested: 1130.2, warning: "repeated_separator" });
    expect(cell.resolution).toBeUndefined();
  });

  it("monto no interpretable: celda inválida con el motivo", () => {
    expect(interpretAmount("abc", location).interpretation).toEqual({ kind: "invalid", reason: "invalid_format" });
    expect(interpretAmount("", location).interpretation).toEqual({ kind: "invalid", reason: "empty" });
  });

  it("conserva el original exactamente como llegó", () => {
    expect(interpretAmount(" 1.130.20 ", location).original).toBe(" 1.130.20 ");
  });
});