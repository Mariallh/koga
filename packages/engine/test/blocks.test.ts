import { describe, expect, it } from "vitest";
import { BLOCKS, BLOCK_IDS, BONUS_FREQUENCIES, PAY_FREQUENCIES, type FieldDefinition } from "../src";

const ids = (block: keyof typeof BLOCKS) => BLOCKS[block].fields.map((field) => field.id);

describe("modelo de bloques", () => {
  it("define los cinco bloques en el orden de la especificación", () => {
    expect(BLOCK_IDS).toEqual(["employees", "bonuses", "payrollHistory", "vacationHistory", "profitSharingHistory"]);
    for (const id of BLOCK_IDS) expect(BLOCKS[id].id).toBe(id);
  });

  it("solo Empleados es un bloque obligatorio", () => {
    expect(BLOCK_IDS.filter((id) => BLOCKS[id].required)).toEqual(["employees"]);
  });

  it("cada bloque tiene los campos de la sección 4", () => {
    expect(ids("employees")).toEqual([
      "document", "firstName", "lastName", "email", "position", "department",
      "hireDate", "baseSalary", "currency", "payFrequency",
    ]);
    expect(ids("bonuses")).toEqual(["document", "type", "amount", "frequency", "concept"]);
    expect(ids("payrollHistory")).toEqual(["document", "period", "grossPay", "netPay"]);
    expect(ids("vacationHistory")).toEqual(["document", "year", "entitledDays", "takenDays"]);
    expect(ids("profitSharingHistory")).toEqual(["document", "year", "amount"]);
  });

  it("los únicos campos opcionales son email, department y concept", () => {
    const optional = BLOCK_IDS.flatMap((id) => BLOCKS[id].fields.filter((f) => !f.required).map((f) => f.id));
    expect(optional).toEqual(["email", "department", "concept"]);
  });

  it("todos los bloques se cruzan por documento", () => {
    for (const id of BLOCK_IDS) expect(BLOCKS[id].fields[0]?.id).toBe("document");
  });

  it("los campos de frecuencia traen su catálogo", () => {
    expect(BLOCKS.employees.fields.find((f) => f.id === "payFrequency")?.allowedValues).toEqual(PAY_FREQUENCIES);
    expect(BLOCKS.bonuses.fields.find((f) => f.id === "frequency")?.allowedValues).toEqual(BONUS_FREQUENCIES);
  });

  it("no repite identificadores de campo dentro de un bloque", () => {
    for (const id of BLOCK_IDS) expect(new Set(ids(id)).size).toBe(ids(id).length);
  });

  it("todos los campos tienen identificador camelCase sin tildes y etiqueta no vacía", () => {
    for (const id of BLOCK_IDS) {
      for (const field of BLOCKS[id].fields) {
        expect(field.id).toMatch(/^[a-z][a-zA-Z0-9]*$/);
        expect(field.label.trim()).not.toBe("");
      }
    }
  });

  it("solo los campos de frecuencia traen catálogo, y no está vacío ni repite valores", () => {
    for (const id of BLOCK_IDS) {
      for (const field of BLOCKS[id].fields) {
        if (field.type === "frequency") {
          expect(field.allowedValues.length).toBeGreaterThan(0);
          expect(new Set(field.allowedValues).size).toBe(field.allowedValues.length);
        } else {
          expect(field.allowedValues).toBeUndefined();
        }
      }
    }
  });

  it("un campo que aparece en varios bloques tiene el mismo tipo en todos", () => {
    const typesById = new Map<string, Set<string>>();
    for (const id of BLOCK_IDS) {
      for (const field of BLOCKS[id].fields) {
        typesById.set(field.id, (typesById.get(field.id) ?? new Set<string>()).add(field.type));
      }
    }
    for (const [fieldId, types] of typesById) expect([...types], fieldId).toHaveLength(1);
  });

  it("el tipo rechaza combinaciones inválidas (se comprueba al compilar)", () => {
    // @ts-expect-error un campo de frecuencia exige su catálogo
    const withoutCatalog: FieldDefinition = { id: "f", label: "F", type: "frequency", required: true };
    // @ts-expect-error solo los campos de frecuencia admiten catálogo
    const extraCatalog: FieldDefinition = { id: "e", label: "E", type: "email", required: true, allowedValues: ["a"] };
    expect([withoutCatalog, extraCatalog]).toHaveLength(2);
  });
});