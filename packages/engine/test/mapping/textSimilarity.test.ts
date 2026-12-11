import { describe, expect, it } from "vitest";
import {
  characterSimilarity,
  levenshteinDistance,
  longestCommonSubsequenceLength,
} from "../../src/mapping/textSimilarity";

describe("levenshteinDistance", () => {
  it.each([
    ["", "", 0],
    ["abc", "", 3],
    ["", "abc", 3],
    ["abc", "abc", 0],
    ["abc", "abd", 1], // una sustitución
    ["ingreso", "ingresoo", 1], // una inserción
    ["pago", "pag", 1], // una eliminación
    ["kitten", "sitting", 3], // caso clásico de la literatura
  ])("%j -> %j = %d", (a, b, expected) => {
    expect(levenshteinDistance(a, b)).toBe(expected);
  });

  it("es simétrica", () => {
    expect(levenshteinDistance("fecha", "f")).toBe(levenshteinDistance("f", "fecha"));
  });
});

describe("longestCommonSubsequenceLength", () => {
  it.each([
    ["", "", 0],
    ["abc", "", 0],
    ["abc", "abc", 3],
    ["abc", "def", 0],
    ["abcde", "ace", 3], // respeta el orden aunque haya huecos
    ["abc", "cba", 1], // el orden importa
  ])("%j y %j -> %d", (a, b, expected) => {
    expect(longestCommonSubsequenceLength(a, b)).toBe(expected);
  });
});

describe("characterSimilarity", () => {
  it("cadenas idénticas valen 1, incluso vacías", () => {
    expect(characterSimilarity("cargo", "cargo")).toBe(1);
    expect(characterSimilarity("", "")).toBe(1);
  });

  it("una cadena vacía frente a una no vacía vale 0", () => {
    expect(characterSimilarity("", "cargo")).toBe(0);
    expect(characterSimilarity("cargo", "")).toBe(0);
  });

  it("cadenas sin ningún carácter en común valen 0", () => {
    expect(characterSimilarity("abc", "xyz")).toBe(0);
  });

  it.each([
    ["nombre", "nombres"],
    ["f ingreso", "fecha ingreso"],
    ["pago", "cargo"],
    ["resigno", "cargo"],
  ])("es simétrica y está entre 0 y 1: %j y %j", (a, b) => {
    const forward = characterSimilarity(a, b);

    expect(forward).toBe(characterSimilarity(b, a));
    expect(forward).toBeGreaterThanOrEqual(0);
    expect(forward).toBeLessThanOrEqual(1);
  });

  // Valores con encabezados reales de los archivos de ejemplo. Anclan el
  // comportamiento sobre el que se calibra el umbral de matchHeader.
  it.each([
    ["nombre", "nombres", 0.857],
    ["apellido", "apellidos", 0.889],
    ["frecuensia pago", "frecuencia pago", 0.933],
    ["fecha ingresoo", "fecha ingreso", 0.929],
    ["f ingreso", "fecha ingreso", 0.692],
    ["pago", "cargo", 0.6],
  ])("%j frente a %j ≈ %d", (a, b, expected) => {
    expect(characterSimilarity(a, b)).toBeCloseTo(expected, 3);
  });

  it("una errata puntual puntúa más que una palabra parecida pero distinta", () => {
    expect(characterSimilarity("ingresoo", "ingreso")).toBeGreaterThan(
      characterSimilarity("egreso", "ingreso"),
    );
  });
});