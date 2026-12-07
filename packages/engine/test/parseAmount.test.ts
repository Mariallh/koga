import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseAmount, readCsv } from "../src";

describe("parseAmount: formatos válidos (sin advertencia)", () => {
  it.each([
    ["6300", 6300],
    ["850", 850],
    ["50.00", 50],
    ["850,5", 850.5],
    ["980,00", 980],
    ["0,50", 0.5],
    ["1.250,50", 1250.5],
    ["1,250.50", 1250.5],
    ["2.100,00", 2100],
    ["1.250.000", 1250000],
    ["1,250,000", 1250000],
    ["-100", -100],
  ])("%s -> %d", (input, value) => {
    expect(parseAmount(input)).toEqual({ status: "valid", value, original: input });
  });

  it("recorta espacios pero conserva el original tal como llegó", () => {
    expect(parseAmount(" 1.250,50 ")).toEqual({ status: "valid", value: 1250.5, original: " 1.250,50 " });
  });
});

describe("parseAmount: formatos atípicos (advertencia con el original)", () => {
  it.each([
    ["1.130.20", 1130.2, "repeated_separator"],
    ["3.751.50", 3751.5, "repeated_separator"],
    ["1.250", 1250, "ambiguous_separator"],
    ["1,250", 1250, "ambiguous_separator"],
    ["0,125", 0.125, "extra_decimals"],
    ["1234.567", 1234.567, "extra_decimals"],
    ["3.14159", 3.14159, "extra_decimals"],
    ["1.250,500", 1250.5, "extra_decimals"],
  ] as const)("%s -> %d (%s)", (input, value, warning) => {
    expect(parseAmount(input)).toEqual({ status: "warning", value, original: input, warning });
  });
});

describe("parseAmount: inválidos", () => {
  it.each(["", "   "])("vacío %j", (input) => {
    expect(parseAmount(input)).toEqual({ status: "invalid", original: input, reason: "empty" });
  });

  it.each(["abc", "12a", "$100", "1 250,50", "--5", "12-", "1..2", "1.", ".5", "1.25.000", "1.2500.000", "1,250,50.20"])(
    "no numérico o mal agrupado: %j",
    (input) => {
      expect(parseAmount(input)).toEqual({ status: "invalid", original: input, reason: "invalid_format" });
    },
  );
});

describe("parseAmount: archivos de ejemplo", () => {
  function column(client: string, file: string, header: string): string[] {
    const text = readFileSync(new URL(`../../../samples/${client}/${file}`, import.meta.url), "utf8");
    return readCsv(text).rows.map((row) => row.values[header] ?? "");
  }

  it.each([
    ["clienteA", "clienteA_empleados.csv", "salario_base"],
    ["clienteA", "clienteA_bonos.csv", "monto"],
    ["clienteB", "clienteB_nomina_personal.csv", "Sueldo"],
    ["clienteB", "clienteB_historico_nomina.csv", "Bruto"],
    ["clienteB", "clienteB_historico_nomina.csv", "Neto"],
    ["clienteB", "clienteB_utilidades.csv", "Monto Utilidades"],
  ])("%s/%s, columna %s: todos los montos son válidos y sin advertencia", (client, file, header) => {
    const values = column(client, file, header);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(parseAmount(value).status).toBe("valid");
    }
  });
});