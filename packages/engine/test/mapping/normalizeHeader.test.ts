import { describe, expect, it } from "vitest";
import { normalizeHeader } from "../../src/mapping/normalizeHeader";

describe("normalizeHeader", () => {
  it.each([
    ["Cédula", "cedula"],
    [" CÉDULA ", "cedula"],
    ["F. Ingreso", "f ingreso"],
    ["AÑO", "ano"],
    ["Año", "ano"],
    ["Nombre-Apellido", "nombre apellido"],
    ["tipo_bono", "tipo bono"],
    ["dias_correspondientes", "dias correspondientes"],
    ["E-mail", "e mail"],
    ["Período   nómina", "periodo nomina"],
    ["", ""],
    ["   ", ""],
  ])("normaliza %j", (input, expected) => {
    expect(normalizeHeader(input)).toBe(expected);
  });
});

describe("normalizeHeader: conectores ignorados", () => {
  const connectors = [
    "de", "del", "la", "las", "el", "los", "un", "una", "unos", "unas", "que", "y", "the", "of",
  ];

  it.each(connectors)("ignora el conector %j", (connector) => {
    expect(normalizeHeader(`Fecha ${connector} Ingreso`)).toBe("fecha ingreso");
  });

  it.each([
    ["Fecha de Ingreso", "fecha ingreso"],
    ["Frecuencia del bono", "frecuencia bono"],
    ["Nombre y Apellido", "nombre apellido"],
    ["Date of Birth", "date birth"],
  ])("normaliza %j", (input, expected) => {
    expect(normalizeHeader(input)).toBe(expected);
  });

  it.each([
    ["Delta", "delta"],
    ["Oferta", "oferta"],
    ["Theta", "theta"],
    ["Yate", "yate"],
    ["Unidad", "unidad"],
  ])("solo ignora palabras completas: %j", (input, expected) => {
    expect(normalizeHeader(input)).toBe(expected);
  });

  it.each(["De la", "The", "Y"])("un encabezado de solo conectores queda vacío: %j", (input) => {
    expect(normalizeHeader(input)).toBe("");
  });
});

describe("normalizeHeader: idempotencia", () => {
  it.each([
    "Fecha de Ingreso",
    "F. Ingreso",
    "Nombre y Apellido",
    "Período   nómina",
    "dias_correspondientes",
    "De la",
    "",
  ])("normalizar dos veces da lo mismo que una: %j", (input) => {
    const once = normalizeHeader(input);

    expect(normalizeHeader(once)).toBe(once);
  });
});