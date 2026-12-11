import { describe, expect, it } from "vitest";
import { detectAmount } from "../../../src/mapping/contentDetectors/amount";

describe("detectAmount", () => {
  it.each([
    "1.250,50",
    "50.00",
    "1.250",
    "1.130.20", // atípico con advertencia, pero interpretable
  ])("reconoce %s como monto", (value) => {
    expect(detectAmount([value]).detected).toBe(true);
  });

  it.each(["ABC", "$100", "1.25.000"])(
    "rechaza %s por error de formato",
    (value) => {
      expect(detectAmount([value]).detected).toBe(false);
    },
  );

  it("tolera un monto atípico dentro de una columna", () => {
    const column = ["1.250,50", "890,10", "1.130,20", "1.130.20", "6300"];
    expect(detectAmount(column)).toMatchObject({
      total: 5,
      matches: 5,
      detected: true,
    });
  });
});
