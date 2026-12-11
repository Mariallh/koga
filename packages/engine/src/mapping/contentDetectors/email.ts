import { evaluateColumn } from "./evaluateColumn";
import type { ContentDetectionResult, DetectorOptions } from "./types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function detectEmail(
  values: string[],
  options: DetectorOptions = {},
): ContentDetectionResult {
  return evaluateColumn(values, (value) => EMAIL_PATTERN.test(value), options);
}
