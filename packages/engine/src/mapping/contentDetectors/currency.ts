import { evaluateColumn } from "./evaluateColumn";
import type { ContentDetectionResult, DetectorOptions } from "./types";

// Un valor es de moneda solo si TODO él es un símbolo o un código (anclas ^ y $).
// Símbolos en escapes Unicode, para no depender de la codificación del archivo:
// $ (dólar), \u20AC euro, \u00A3 libra, \u00A5 yen o yuan, \u20B9 rupia.
// Códigos ISO 4217 habituales en los datos, más "Bs" con punto opcional.
const CURRENCY_PATTERN =
  /^(?:[$\u20AC\u00A3\u00A5\u20B9]|USD|VES|EUR|GBP|CAD|AUD|MXN|COP|ARS|BRL|CLP|PEN|JPY|CNY|CHF|Bs\.?)$/i;

export function detectCurrency(
  values: string[],
  options: DetectorOptions = {},
): ContentDetectionResult {
  return evaluateColumn(values, (value) => CURRENCY_PATTERN.test(value), options);
}
