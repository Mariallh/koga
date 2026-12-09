import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDate, readCsv, type DateFormat } from "../src";

describe("parseDate: fechas inequívocas", () => {
  it.each([
    ["15/01/2020", "2020-01-15", ["DD/MM/YYYY"]],
    ["12/25/2021", "2021-12-25", ["MM/DD/YYYY"]],
    ["2018-05-20", "2018-05-20", ["YYYY-MM-DD"]],
    ["2021-5-3", "2021-05-03", ["YYYY-MM-DD"]],
    ["20-05-2018", "2018-05-20", ["DD-MM-YYYY"]],
    ["03-ago-2021", "2021-08-03", ["DD-mmm-YYYY"]],
    ["3-Aug-2021", "2021-08-03", ["DD-mmm-YYYY"]],
    ["03-AGO-2021", "2021-08-03", ["DD-mmm-YYYY"]],
    ["15-dic-2019", "2019-12-15", ["DD-mmm-YYYY"]],
    ["29/02/2020", "2020-02-29", ["DD/MM/YYYY"]],
  ] as const)("%s -> %s", (input, value, formats) => {
    expect(parseDate(input)).toEqual({ status: "unambiguous", value, original: input, formats });
  });

  it("es inequívoca si todas las lecturas dan la misma fecha", () => {
    expect(parseDate("10/10/2022")).toEqual({
      status: "unambiguous",
      value: "2022-10-10",
      original: "10/10/2022",
      formats: ["DD/MM/YYYY", "MM/DD/YYYY"],
    });
  });

  it("recorta espacios pero conserva el original tal como llegó", () => {
    expect(parseDate(" 15/01/2020 ")).toMatchObject({ status: "unambiguous", value: "2020-01-15", original: " 15/01/2020 " });
  });
});

describe("parseDate: día y mes de un dígito en todos los formatos", () => {
  it.each([
    ["2021-5-3", "2021-05-03", "YYYY-MM-DD"],
    ["3-5-2021", "2021-05-03", "DD-MM-YYYY"],
    ["3-ago-2021", "2021-08-03", "DD-mmm-YYYY"],
    ["25/1/2021", "2021-01-25", "DD/MM/YYYY"],
  ] as const)("%s -> %s (%s)", (input, value, format) => {
    expect(parseDate(input)).toEqual({ status: "unambiguous", value, original: input, formats: [format] });
  });
});

describe("parseDate: límites del calendario", () => {
  it.each([
    ["31/12/2021", "2021-12-31"], // último día de un mes de 31 días
    ["30/04/2021", "2021-04-30"], // último día de un mes de 30 días
    ["28/02/2021", "2021-02-28"], // último día de febrero en un año común
    ["01/01/2000", "2000-01-01"], // primer día del año
    ["31-12-9999", "9999-12-31"], // año de cuatro dígitos más alto
  ])("%s es una fecha válida (%s)", (input, value) => {
    expect(parseDate(input)).toMatchObject({ status: "unambiguous", value });
  });

  it.each(["31/04/2021", "30/02/2020", "00/01/2021", "01/00/2021"])("%s no existe", (input) => {
    expect(parseDate(input)).toEqual({ status: "invalid", original: input, reason: "nonexistent_date" });
  });
});

describe("parseDate: fechas ambiguas", () => {
  it.each([
    ["03/05/2021", "2021-05-03", "2021-03-05"],
    ["1/2/2021", "2021-02-01", "2021-01-02"],
    ["12/11/2020", "2020-11-12", "2020-12-11"],
  ])("%s se lee como día/mes (%s) o como mes/día (%s)", (input, dayFirst, monthFirst) => {
    expect(parseDate(input)).toEqual({
      status: "ambiguous",
      original: input,
      candidates: [
        { format: "DD/MM/YYYY", value: dayFirst },
        { format: "MM/DD/YYYY", value: monthFirst },
      ],
    });
  });
});

describe("parseDate: fechas inválidas", () => {
  it.each(["", "   "])("vacía %j", (input) => {
    expect(parseDate(input)).toEqual({ status: "invalid", original: input, reason: "empty" });
  });

  it.each([
    "31/02/2021",
    "29/02/2021",
    "31-04-2021",
    "2021-02-30",
    "2021-13-01",
    "32/01/2021",
    "0/1/2021",
    "01/01/0000",
  ])("tiene forma de fecha pero no existe: %j", (input) => {
    expect(parseDate(input)).toEqual({ status: "invalid", original: input, reason: "nonexistent_date" });
  });

  it.each([
    "hola",
    "2021/05/03",
    "15-01-20",
    "15/01/20",
    "03-xyz-2021",
    "2021-05-03 10:00",
    "03.05.2021",
    "3 de mayo de 2021",
    "20210503",
  ])("no tiene forma de fecha: %j", (input) => {
    expect(parseDate(input)).toEqual({ status: "invalid", original: input, reason: "invalid_format" });
  });

  it("respeta los años bisiestos", () => {
    expect(parseDate("29/02/2024").status).toBe("unambiguous");
    expect(parseDate("29/02/2100").status).toBe("invalid"); // 2100 no es bisiesto
    expect(parseDate("29/02/2000").status).toBe("unambiguous"); // 2000 sí lo es
  });
});

describe("parseDate: archivos de ejemplo", () => {
  function column(client: string, file: string, header: string): string[] {
    const text = readFileSync(new URL(`../../../samples/${client}/${file}`, import.meta.url), "utf8");
    return readCsv(text).rows.map((row) => row.values[header] ?? "");
  }

  it("Cliente A, fecha_ingreso: todas inequívocas en formato YYYY-MM-DD", () => {
    for (const value of column("clienteA", "clienteA_empleados.csv", "fecha_ingreso")) {
      const result = parseDate(value);
      expect(result.status).toBe("unambiguous");
      if (result.status === "unambiguous") expect(result.formats).toEqual(["YYYY-MM-DD" satisfies DateFormat]);
    }
  });

  it("Cliente B, F. Ingreso: cinco inequívocas y una fecha inexistente (31/02/2021)", () => {
    const results = column("clienteB", "clienteB_nomina_personal.csv", "F. Ingreso").map(parseDate);
    expect(results.map((result) => result.status)).toEqual([
      "unambiguous",
      "unambiguous",
      "unambiguous",
      "unambiguous",
      "unambiguous",
      "invalid",
    ]);
    expect(results[5]).toMatchObject({ reason: "nonexistent_date" });
  });
});