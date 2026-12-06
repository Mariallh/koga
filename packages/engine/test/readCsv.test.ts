import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readCsv } from "../src/reader/readCsv";

function sample(cliente: "clienteA" | "clienteB", archivo: string): string {
  const url = new URL(`../../../samples/${cliente}/${archivo}`, import.meta.url);
  return readFileSync(url, "utf8");
}

describe("readCsv: archivos de ejemplo", () => {
  it.each([
    ["clienteA", "clienteA_empleados.csv", ",", 10, 4],
    ["clienteA", "clienteA_bonos.csv", ",", 5, 3],
    ["clienteA", "clienteA_historico_vacaciones.csv", ",", 4, 3],
    ["clienteB", "clienteB_nomina_personal.csv", ";", 7, 6],
    ["clienteB", "clienteB_historico_nomina.csv", ";", 4, 4],
    ["clienteB", "clienteB_utilidades.csv", ",", 3, 2],
  ] as const)(
    "%s/%s: delimitador %j, %i columnas, %i filas",
    (cliente, archivo, delimiter, columnas, filas) => {
      const result = readCsv(sample(cliente, archivo));
      expect(result.delimiter).toBe(delimiter);
      expect(result.headers).toHaveLength(columnas);
      expect(result.rows).toHaveLength(filas);
      expect(result.issues).toEqual([]);
    },
  );

  it("conserva el número de fila del archivo original", () => {
    const { rows } = readCsv(sample("clienteB", "clienteB_nomina_personal.csv"));
    expect(rows.map((row) => row.rowNumber)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it("no altera los valores: documento vacío y texto con punto y coma entre comillas", () => {
    const { rows } = readCsv(sample("clienteB", "clienteB_nomina_personal.csv"));
    expect(rows[4]?.values["Documento"]).toBe("");
    expect(rows[2]?.values["Bonos"]).toBe("Antigüedad 150 anual; Transporte 30 mensual");
    expect(rows[0]?.values["Nombre completo"]).toBe("RAMÍREZ, Carlos");
  });

  it("deja vacío un campo final sin valor (días tomados)", () => {
    const { rows } = readCsv(sample("clienteA", "clienteA_historico_vacaciones.csv"));
    expect(rows[2]?.values["dias_tomados"]).toBe("");
  });
});

describe("readCsv: casos límite", () => {
  it("detecta el delimitador en un archivo de una sola fila de datos", () => {
    const result = readCsv("documento;periodo\n123;2025-09");
    expect(result.delimiter).toBe(";");
    expect(result.rows).toHaveLength(1);
  });

  it("detecta la tabulación", () => {
    const result = readCsv("a\tb\n1\t2");
    expect(result.delimiter).toBe("\t");
    expect(result.rows[0]?.values).toEqual({ a: "1", b: "2" });
  });

  it("respeta el delimitador forzado por la persona", () => {
    const result = readCsv("a,b;c\n1,2;3", { delimiter: ";" });
    expect(result.headers).toEqual(["a,b", "c"]);
    expect(result.rows[0]?.values).toEqual({ "a,b": "1,2", c: "3" });
  });

  it("ignora la marca BOM", () => {
    const result = readCsv("\uFEFFa;b\n1;2");
    expect(result.headers).toEqual(["a", "b"]);
  });

  it("ignora filas vacías sin perder la numeración", () => {
    const result = readCsv("a;b\n1;2\n\n3;4\n");
    expect(result.rows.map((row) => row.rowNumber)).toEqual([2, 4]);
  });

  it("completa con vacío las filas con menos campos que la cabecera", () => {
    const result = readCsv("a;b;c\n1;2");
    expect(result.rows[0]?.values).toEqual({ a: "1", b: "2", c: "" });
  });

  it("numera por línea física cuando un campo entrecomillado ocupa varias líneas", () => {
    const result = readCsv("documento,nombre\n123,\"María\nHernández\"\n456,Ana\n", { delimiter: "," });
    expect(result.rows.map((row) => [row.rowNumber, row.values["documento"]])).toEqual([
      [2, "123"],
      [4, "456"],
    ]);
    expect(result.rows[0]?.values["nombre"]).toBe("María\nHernández");
  });

  describe.each([
    ["LF", "\n"],
    ["CRLF", "\r\n"],
    ["CR", "\r"],
  ])("numeración física con saltos %s", (_nombre, eol) => {
    const filas = (text: string) =>
      readCsv(text.replace(/\n/g, eol), { delimiter: "," }).rows.map((row) => [row.rowNumber, row.values["a"]]);

    it("un campo entrecomillado multilínea", () => {
      expect(filas('a,b\n1,"x\ny"\n2,z\n')).toEqual([
        [2, "1"],
        [4, "2"],
      ]);
    });

    it("varios registros multilínea seguidos, con campos de tres líneas", () => {
      expect(filas('a,b\n1,"x\ny\nz"\n2,"p\nq"\n3,r\n')).toEqual([
        [2, "1"],
        [5, "2"],
        [7, "3"],
      ]);
    });

    it("filas vacías antes y después de un registro multilínea", () => {
      expect(filas('a,b\n\n1,"x\ny"\n\n2,z\n')).toEqual([
        [3, "1"],
        [6, "2"],
      ]);
    });

    it("varias filas vacías seguidas", () => {
      expect(filas("a,b\n\n\n1,x\n\n\n\n2,y\n")).toEqual([
        [4, "1"],
        [8, "2"],
      ]);
    });
  });

  it("el salto dentro del campo puede ser distinto al que separa los registros", () => {
    const text = 'a,b\r\n1,"x\ny"\r\n2,"p\rq"\r\n3,z\r\n';
    const result = readCsv(text, { delimiter: "," });
    expect(result.rows.map((row) => row.rowNumber)).toEqual([2, 4, 6]);
  });

  it("conserva encabezados con nombres especiales de JavaScript", () => {
    const result = readCsv("__proto__;constructor\nvalor;otro", { delimiter: ";" });
    const values = result.rows[0]?.values;
    expect(values?.["__proto__"]).toBe("valor");
    expect(values?.["constructor"]).toBe("otro");
    expect(Object.keys(values ?? {})).toEqual(["__proto__", "constructor"]);
  });

  it("devuelve resultado vacío si el texto está vacío", () => {
    expect(readCsv("")).toMatchObject({ headers: [], rows: [] });
  });
});

describe("readCsv: problemas de estructura (issues)", () => {
  it("avisa de una comilla sin cerrar en lugar de devolver datos parciales sin decir nada", () => {
    const result = readCsv("a;b\n1;\"abc\n2;3\n4;5");
    expect(result.issues).toContainEqual({ kind: "unclosed_quote", rowNumber: 2 });
    expect(result.rows).toHaveLength(1); // el resto del archivo quedó dentro del campo
  });

  it("avisa de una comilla mal formada", () => {
    const result = readCsv("a;b\n1;\"x\"y;2\n3;4");
    expect(result.issues.map((issue) => issue.kind)).toContain("malformed_quote");
  });

  it("avisa cuando no puede detectar el delimitador y usa la coma", () => {
    const result = readCsv("documento\n123\n456");
    expect(result.delimiter).toBe(",");
    expect(result.issues).toEqual([{ kind: "delimiter_not_detected" }]);
  });

  it("no avisa si la persona fuerza el delimitador", () => {
    expect(readCsv("documento\n123\n456", { delimiter: "," }).issues).toEqual([]);
  });

  it("no pisa columnas con encabezado repetido: renombra y avisa", () => {
    const result = readCsv("Documento;Documento;x\n1;2;3");
    expect(result.headers).toEqual(["Documento", "Documento (2)", "x"]);
    expect(result.rows[0]?.values).toEqual({ Documento: "1", "Documento (2)": "2", x: "3" });
    expect(result.issues).toEqual([{ kind: "duplicate_header", column: 2, header: "Documento", key: "Documento (2)" }]);
  });

  it("da nombre a las columnas con encabezado vacío y avisa", () => {
    const result = readCsv("a;;c\n1;2;3");
    expect(result.headers).toEqual(["a", "Columna 2", "c"]);
    expect(result.rows[0]?.values["Columna 2"]).toBe("2");
    expect(result.issues).toEqual([{ kind: "empty_header", column: 2, key: "Columna 2" }]);
  });

  it("no choca con un encabezado que ya se llama como el nombre generado", () => {
    const result = readCsv("Columna 2;;x\n1;2;3");
    expect(new Set(result.headers).size).toBe(3);
  });

  it("conserva los valores sobrantes de una fila y avisa", () => {
    const result = readCsv("a;b\n1;2;3\n4;5");
    expect(result.rows[0]).toEqual({ rowNumber: 2, values: { a: "1", b: "2" }, extraValues: ["3"] });
    expect(result.rows[1]).toEqual({ rowNumber: 3, values: { a: "4", b: "5" } });
    expect(result.issues).toEqual([{ kind: "extra_fields", rowNumber: 2, extraCount: 1 }]);
  });

  it("extraCount cuenta solo los valores sobrantes con contenido", () => {
    const result = readCsv("a;b\n1;2;3;\n4;5;6;7");
    expect(result.rows[0]).toEqual({ rowNumber: 2, values: { a: "1", b: "2" }, extraValues: ["3", ""] });
    expect(result.issues).toEqual([
      { kind: "extra_fields", rowNumber: 2, extraCount: 1 },
      { kind: "extra_fields", rowNumber: 3, extraCount: 2 },
    ]);
  });

  it("un delimitador final sin valor no cuenta como campo sobrante", () => {
    const result = readCsv("a;b\n1;2;");
    expect(result.rows[0]).toEqual({ rowNumber: 2, values: { a: "1", b: "2" } });
    expect(result.issues).toEqual([]);
  });
});