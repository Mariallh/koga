import { describe, expect, it } from "vitest";
import { detectEmail } from "../../../src/mapping/contentDetectors/email";

describe("detectEmail", () => {
  it.each([
    "ana@example.com",
    "juan.perez@empresa.com.ve",
    "a+b@sub.example.org",
  ])("reconoce %s", (value) => {
    expect(detectEmail([value]).detected).toBe(true);
  });

  it.each(["ana", "ana@", "@example.com", "ana@example", "ana @example.com"])(
    "rechaza %s",
    (value) => {
      expect(detectEmail([value]).detected).toBe(false);
    },
  );

  it("no detecta una columna vacía", () => {
    expect(detectEmail(["", "  "]).detected).toBe(false);
  });
});
