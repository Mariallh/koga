
import { describe, expect, it } from "vitest";
import { matchHeader } from "../../src/mapping/matchHeader";
import { BLOCK_IDS } from "../../src/model/blocks";

describe("matchHeader: coincidencias exactas", () => {
  it.each([
    ["employees", "Documento", "document"],
    ["employees", "Correo electrónico", "email"],
    ["employees", "Puesto", "position"],
    ["employees", "Departamento", "department"],
    ["employees", "Fecha de contratación", "hireDate"],
    ["employees", "Sueldo base", "baseSalary"],
    ["employees", "Divisa", "currency"],
    ["employees", "Frecuencia de pago", "payFrequency"],
    ["employees", "Cédula", "document"],
    ["employees", "F. Ingreso", "hireDate"],
    ["employees", "F ingreso", "hireDate"],

    ["bonuses", "Tipo de bono", "type"],
    ["bonuses", "Importe bono", "amount"],
    ["bonuses", "Frecuencia del bono", "frequency"],
    ["bonuses", "Descripción bono", "concept"],
    ["bonuses", "Monto", "amount"],

    ["payrollHistory", "Período nómina", "period"],
    ["payrollHistory", "Período de pago", "period"],
    ["payrollHistory", "Salario bruto", "grossPay"],
    ["payrollHistory", "Salario neto", "netPay"],

    ["vacationHistory", "Ejercicio", "year"],
    ["vacationHistory", "Días correspondientes", "entitledDays"],
    ["vacationHistory", "Días tomados", "takenDays"],
    ["vacationHistory", "anio", "year"],
    ["vacationHistory", "Año", "year"],

    ["profitSharingHistory", "Monto de utilidades", "amount"],
    ["profitSharingHistory", "Monto Utilidades", "amount"],
    ["profitSharingHistory", "Monto", "amount"],
  ] as const)(
    "%s reconoce %j como %s",
    (block, header, expectedField) => {
      expect(matchHeader(header, block)).toMatchObject({
        status: "exact",
        field: expectedField,
      });
    },
  );
});

describe("matchHeader: coincidencias aproximadas", () => {
  it.each([
    ["employees", "Fecha de ingresoo", "hireDate"],
    ["employees", "Frecuensia de pago", "payFrequency"],
    ["bonuses", "Monto del bonoo", "amount"],
    ["payrollHistory", "Salario brutoo", "grossPay"],
  ] as const)(
    "%s reconoce una variación de %j",
    (block, header, expectedField) => {
      const result = matchHeader(header, block);

      expect(result.status).toBe("approximate");

      if (result.status === "approximate") {
        expect(result.field).toBe(expectedField);
      }
    },
  );
});

describe("matchHeader: discriminación entre campos", () => {
  it.each([
    ["payrollHistory", "Período de pago", "period"],
    ["employees", "Frecuencia de pago", "payFrequency"],
    ["bonuses", "Monto del bono", "amount"],
    ["bonuses", "Frecuencia del bono", "frequency"],
    ["payrollHistory", "Salario bruto", "grossPay"],
    ["payrollHistory", "Salario neto", "netPay"],
  ] as const)(
    "%s distingue correctamente %j",
    (block, header, expectedField) => {
      expect(matchHeader(header, block)).toMatchObject({
        status: "exact",
        field: expectedField,
      });
    },
  );
});

describe("matchHeader: encabezados genéricos", () => {
  it.each(
    BLOCK_IDS.flatMap((block) =>
      ["Fecha", "Pago", "Bono", "Salario", "Tipo", "Nombre completo"].map(
        (header) => [header, block] as const,
      ),
    ),
  )("%s no asigna automáticamente %j", (header, block) => {
    expect(matchHeader(header, block)).toEqual({
      status: "unmatched",
    });
  });

  it("no asigna automáticamente una columna compuesta", () => {
    expect(matchHeader("Nombre completo", "employees").status).toBe(
      "unmatched",
    );
  });
});

describe("matchHeader: ambigüedad", () => {
  it("no selecciona arbitrariamente entre candidatos similares", () => {
    const result = matchHeader("salario", "payrollHistory", {
      threshold: 0.5,
      minMargin: 0.5,
    });

    expect(result.status).toBe("ambiguous");

    if (result.status === "ambiguous") {
      const fields = result.candidates.map((candidate) => candidate.field);

      expect(fields).toContain("grossPay");
      expect(fields).toContain("netPay");
    }
  });
});

describe("matchHeader: entradas límite y configuración", () => {
  it("devuelve unmatched para encabezados desconocidos", () => {
    expect(
      matchHeader("informacion adicional", "employees").status,
    ).toBe("unmatched");
  });

  it("permite configurar el umbral de similitud", () => {
    expect(
      matchHeader("Fecha de ingresoo", "employees", {
        threshold: 0.99,
      }).status,
    ).toBe("unmatched");
  });

  it("devuelve unmatched para encabezados vacíos", () => {
    expect(matchHeader("   ", "employees")).toEqual({
      status: "unmatched",
    });
  });

  it("no confunde palabras que solo comparten algunas letras", () => {
    expect(matchHeader("Resigno", "employees").status).toBe("unmatched");
    expect(matchHeader("Egreso", "employees").status).toBe("unmatched");
  });
});
