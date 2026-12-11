import { describe, expect, it } from "vitest";
import { detectDocument } from "../../../src/mapping/contentDetectors/document";

describe("detectDocument", () => {
  it.each([
    "12345678",
    "123456",
    "V-12345678",
    "V12345678",
    "v 12345678",
    "E-1234567",
    "12.345.678",
    "V-12.345.678",
    "j-1234567",
    "123.456", // 6 dígitos agrupados
  ])("acepta %s", (value) => {
    expect(detectDocument([value]).detected).toBe(true);
  });

  it.each([
    "2024-03-15", // fecha ISO
    "15-03-2023", // fecha con guiones
    "15.03.2023", // fecha con puntos
    "2024-03", // período
    "1.250,50", // monto con decimales
    "1.250", // 4 dígitos agrupados
    "12.345", // 5 dígitos agrupados
    "12345", // 5 dígitos
    "12345678901", // 11 dígitos
    "ABC12345678",
    "J-12345678-9", // dígito verificador (fuera del alcance actual)
  ])("rechaza %s", (value) => {
    expect(detectDocument([value]).detected).toBe(false);
  });

  it("ignora vacíos y no detecta una columna sin valores", () => {
    expect(detectDocument(["", "  "])).toEqual({
      total: 0,
      matches: 0,
      ratio: 0,
      detected: false,
    });
  });

  it("aplica el umbral del 80 % y permite cambiarlo", () => {
    const values = ["12345678", "12345678", "12345678", "12345678", "abc"];
    expect(detectDocument(values)).toEqual({
      total: 5,
      matches: 4,
      ratio: 0.8,
      detected: true,
    });
    expect(detectDocument(values, { threshold: 0.9 }).detected).toBe(false);
  });
});
