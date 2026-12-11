import { describe, expect, it } from "vitest";
import { detectCurrency } from "../../../src/mapping/contentDetectors/currency";

describe("detectCurrency", () => {
  it.each(["USD", "usd", "VES", "$", "\u20AC", "\u00A3", "Bs", "Bs."])(
    "reconoce %s",
    (value) => {
      expect(detectCurrency([value]).detected).toBe(true);
    },
  );

  it.each([
    "Analista",
    "12345678",
    "1.250,50",
    "1.250,00 USD",
    "$100",
    "Bob",
  ])("rechaza %s", (value) => {
    expect(detectCurrency([value]).detected).toBe(false);
  });
});
