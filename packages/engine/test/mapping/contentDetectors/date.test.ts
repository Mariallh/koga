import { describe, expect, it } from "vitest";
import { detectDate } from "../../../src/mapping/contentDetectors/date";

describe("detectDate", () => {
  it.each([
    "2024-03-15",
    "15/01/2020",
    "03/05/2021", // ambigua
    "31/02/2021", // inválida, pero tiene forma de fecha
  ])("reconoce %s como fecha", (value) => {
    expect(detectDate([value]).detected).toBe(true);
  });

  it.each(["hola", "12345678", "1.250,50"])(
    "rechaza %s",
    (value) => {
      expect(detectDate([value]).detected).toBe(false);
    },
  );

  it("tolera una fecha inexistente dentro de una columna (decisión A)", () => {
    // Imita al cliente B: tres formatos y el 31/02/2021 de la fila 7.
    const column = [
      "15/01/2020",
      "03-ago-2021",
      "2018-05-20",
      "31/02/2021",
      "10/10/2022",
    ];
    expect(detectDate(column)).toMatchObject({
      total: 5,
      matches: 5,
      detected: true,
    });
  });

  it("no detecta una columna donde el texto domina", () => {
    const column = ["15/01/2020", "2018-05-20", "hola", "chao"];
    expect(detectDate(column).detected).toBe(false); // 2 de 4 = 0.5
  });
});
