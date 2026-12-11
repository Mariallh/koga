import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { matchHeader } from "../../src/mapping/matchHeader";
import type { BlockId } from "../../src/model/blocks";
import { readCsv } from "../../src/reader/readCsv";

/** Campo esperado por encabezado; null = sin mapear por diseño (§8.3 y §8.7). */
type Expected = readonly (readonly [header: string, field: string | null])[];

const SAMPLES: readonly (readonly [client: string, file: string, block: BlockId, expected: Expected])[] = [
  ["clienteA", "clienteA_empleados.csv", "employees", [
    ["cedula", "document"], ["nombre", "firstName"], ["apellido", "lastName"], ["email", "email"],
    ["cargo", "position"], ["departamento", "department"], ["fecha_ingreso", "hireDate"],
    ["salario_base", "baseSalary"], ["moneda", "currency"], ["frecuencia_pago", "payFrequency"],
  ]],
  ["clienteA", "clienteA_bonos.csv", "bonuses", [
    ["cedula", "document"], ["tipo_bono", "type"], ["monto", "amount"],
    ["frecuencia", "frequency"], ["concepto", "concept"],
  ]],
  ["clienteA", "clienteA_historico_vacaciones.csv", "vacationHistory", [
    ["cedula", "document"], ["anio", "year"], ["dias_correspondientes", "entitledDays"],
    ["dias_tomados", "takenDays"],
  ]],
  ["clienteB", "clienteB_nomina_personal.csv", "employees", [
    ["Nombre completo", null], ["Documento", "document"], ["F. Ingreso", "hireDate"],
    ["Puesto", "position"], ["Sueldo", "baseSalary"], ["Pago", null], ["Bonos", null],
  ]],
  ["clienteB", "clienteB_historico_nomina.csv", "payrollHistory", [
    ["Documento", "document"], ["Periodo", "period"], ["Bruto", "grossPay"], ["Neto", "netPay"],
  ]],
  ["clienteB", "clienteB_utilidades.csv", "profitSharingHistory", [
    ["Documento", "document"], ["Año", "year"], ["Monto Utilidades", "amount"],
  ]],
];

describe("matchHeader: encabezados de los archivos de ejemplo", () => {
  it.each(SAMPLES)("%s/%s", (client, file, block, expected) => {
    const text = readFileSync(new URL(`../../../../samples/${client}/${file}`, import.meta.url), "utf8");
    const { headers } = readCsv(text);

    // Si el archivo cambia, este test lo avisa antes de comparar resultados.
    expect(headers).toEqual(expected.map(([header]) => header));

    for (const [header, field] of expected) {
      const result = matchHeader(header, block);

      if (field === null) {
        expect(result, header).toEqual({ status: "unmatched" });
      } else {
        expect(result, header).toMatchObject({ status: "exact", field });
      }
    }
  });
});