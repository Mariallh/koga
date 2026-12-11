import { evaluateColumn } from "./evaluateColumn";
import type { ContentDetectionResult, DetectorOptions } from "./types";
import { parseAmount } from "../../normalize/parseAmount";

export function detectAmount(
  values: string[],
  options: DetectorOptions = {},
): ContentDetectionResult {
  return evaluateColumn(values, (value) => {
    const result = parseAmount(value);
    // Coincide si es válido o si tiene una advertencia interpretable.
    // No coincide si es un error de formato.
    return result.status !== "invalid"; 
  }, options);
}