import { describe, expect, it } from "vitest";
import { buildSynonymIndex } from "../../src/mapping/synonymIndex";

describe("buildSynonymIndex", () => {
  it("indexa cada alias normalizado hacia su campo", () => {
    const index = buildSynonymIndex("employees", {
      document: ["Cédula", "documento"],
      position: ["Puesto de trabajo"],
    });

    expect(index.get("cedula")).toBe("document");
    expect(index.get("documento")).toBe("document");
    expect(index.get("puesto trabajo")).toBe("position");
    expect(index.size).toBe(3);
  });

  it("acepta el mismo alias repetido dentro de un mismo campo", () => {
    const index = buildSynonymIndex("employees", { document: ["Cédula", "cedula"] });

    expect(index.size).toBe(1);
  });

  it("acepta un diccionario parcial: no exige todos los campos", () => {
    expect(buildSynonymIndex("employees", {}).size).toBe(0);
  });

  it("rechaza un campo que no existe en el bloque", () => {
    expect(() => buildSynonymIndex("bonuses", { salary: ["sueldo"] })).toThrow(
      'El campo "salary" del bloque "bonuses" no existe en BLOCKS.',
    );
  });

  it("rechaza un campo de otro bloque como si fuera inexistente", () => {
    expect(() => buildSynonymIndex("employees", { period: ["periodo"] })).toThrow(
      /"period" del bloque "employees"/,
    );
  });

  it("rechaza un alias que queda vacío al normalizarlo", () => {
    expect(() => buildSynonymIndex("employees", { document: ["de la"] })).toThrow(
      /el alias "de la" de "document" queda vacío/,
    );
  });

  it("rechaza un alias compartido por dos campos del mismo bloque", () => {
    expect(() =>
      buildSynonymIndex("payrollHistory", { grossPay: ["Salario"], netPay: ["salario"] }),
    ).toThrow(/el alias "salario" está en "grossPay" y en "netPay"/);
  });

  it("detecta la colisión aunque los alias solo coincidan al normalizarse", () => {
    expect(() =>
      buildSynonymIndex("vacationHistory", { entitledDays: ["Días"], takenDays: ["dias"] }),
    ).toThrow(/el alias "dias" está en "entitledDays" y en "takenDays"/);
  });
});