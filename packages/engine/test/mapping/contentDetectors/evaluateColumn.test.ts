import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT_THRESHOLD, evaluateColumn } from "../../../src/mapping/contentDetectors/evaluateColumn";
import { makeColumn } from "./testUtils";

describe("evaluateColumn", () => {
  it("expone el umbral por defecto en 0.8", () => {
    expect(DEFAULT_CONTENT_THRESHOLD).toBe(0.8);
  });

  it("ignora valores vacíos o solo espacios", () => {
    expect(evaluateColumn(["", "  ", "x"], () => true)).toEqual({
      total: 1,
      matches: 1,
      ratio: 1,
      detected: true,
    });
  });

  it("no detecta una columna sin valores", () => {
    expect(evaluateColumn([], () => true)).toEqual({
      total: 0,
      matches: 0,
      ratio: 0,
      detected: false,
    });
  });

  it("recorta el valor una sola vez antes de llamar al predicado", () => {
    const seen: string[] = [];
    evaluateColumn(["  a  ", "b"], (value) => {
      seen.push(value);
      return true;
    });
    expect(seen).toEqual(["a", "b"]);
  });

  it("aplica el umbral por defecto con una columna de 50 filas", () => {
    // 40 de 50 = 0.8 exacto: justo en el borde, detecta.
    const atThreshold = makeColumn(50, (index) => (index < 40 ? "ok" : "no"));
    expect(evaluateColumn(atThreshold, (value) => value === "ok")).toEqual({
      total: 50,
      matches: 40,
      ratio: 0.8,
      detected: true,
    });

    // 39 de 50 = 0.78: por debajo, no detecta.
    const belowThreshold = makeColumn(50, (index) => (index < 39 ? "ok" : "no"));
    expect(
      evaluateColumn(belowThreshold, (value) => value === "ok").detected,
    ).toBe(false);
  });

  it("permite cambiar el umbral", () => {
    const values = makeColumn(50, (index) => (index < 45 ? "ok" : "no"));
    expect(evaluateColumn(values, (v) => v === "ok").detected).toBe(true);
    expect(
      evaluateColumn(values, (v) => v === "ok", { threshold: 0.95 }).detected,
    ).toBe(false);
  });
});
