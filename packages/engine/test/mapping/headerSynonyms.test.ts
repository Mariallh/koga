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
  // Validez y completitud son propiedades distintas. buildSynonymIndex no
  // exige que todos los campos estén (permite diccionarios parciales para
  // tests), pero el diccionario de producción sí debe cubrirlos todos:
  // un campo sin alias nunca se reconoce por nombre.
  it("todo campo del modelo tiene al menos un alias", () => {
    for (const block of BLOCK_IDS) {
      for (const field of BLOCKS[block].fields) {
        const aliases = headerSynonyms[block][field.id];

        expect(
          aliases?.length,
          `${block}.${field.id} debe tener al menos un alias`,
        ).toBeGreaterThan(0);
      }
    }
  });
});

describe("headerSynonyms: alias comunes", () => {
  // Fija los 11 alias sin sufijo. Si alguien los quita, el test falla y
  // dice cuál. Es la decisión que convierte 20 de 33 encabezados en exact
  // y 30 de 33 cuando se combinan con los existentes.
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