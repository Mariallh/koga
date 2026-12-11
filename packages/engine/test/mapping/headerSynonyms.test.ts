import { describe, expect, it } from "vitest";
import { BLOCKS, BLOCK_IDS } from "../../src/model/blocks";
import { buildSynonymIndex } from "../../src/mapping/synonymIndex";
import { headerSynonyms } from "../../src/mapping/headerSynonyms";

describe("headerSynonyms: validez del diccionario", () => {
  // Un test por bloque: si profitSharingHistory tiene un error, el reporte
  // dice exactamente cuál y los otros cuatro bloques siguen corriendo.
  it.each(BLOCK_IDS)("el diccionario de %s es válido", (block) => {
    expect(() =>
      buildSynonymIndex(block, headerSynonyms[block]),
    ).not.toThrow();
  });
});

describe("headerSynonyms: completitud", () => {
  // Validez y completitud son propiedades distintas. buildSynonymIndex permite
  // diccionarios parciales (para tests), pero el de producción debe cubrir todos
  // los campos: un campo sin alias nunca se reconoce por nombre.
  it.each(BLOCK_IDS)("todo campo de %s tiene al menos un alias", (block) => {
    for (const field of BLOCKS[block].fields) {
      const aliases = headerSynonyms[block][field.id];

      expect(aliases?.length, `${block}.${field.id} debe tener al menos un alias`).toBeGreaterThan(0);
    }
  });
});

describe("headerSynonyms: alias comunes", () => {
  // Fija los 11 alias sin sufijo. Si alguien los quita, el test falla y dice
  // cuál. Con ellos, los encabezados de los archivos de ejemplo que coinciden
  // exacto pasan de 20 a 30 de 33.
  it.each([
    ["employees", "nombre", "firstName"],
    ["employees", "apellido", "lastName"],
    ["employees", "sueldo", "baseSalary"],
    ["employees", "f ingreso", "hireDate"],
    ["bonuses", "monto", "amount"],
    ["bonuses", "frecuencia", "frequency"],
    ["bonuses", "concepto", "concept"],
    ["payrollHistory", "periodo", "period"],
    ["payrollHistory", "bruto", "grossPay"],
    ["payrollHistory", "neto", "netPay"],
    ["profitSharingHistory", "monto", "amount"],
  ] as const)("%s.%s → %s", (block, alias, expected) => {
    const index = buildSynonymIndex(block, headerSynonyms[block]);

    expect(index.get(alias)).toBe(expected);
  });
});