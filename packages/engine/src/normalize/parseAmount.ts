/**
 * Interpretación de montos (sección 10 de la especificación).
 *
 * Regla de la especificación: el último separador (punto o coma) con 1 o 2
 * dígitos a su derecha es el decimal; los demás son de miles.
 *
 * Reglas adicionales del parser (no están en la especificación; cada una
 * tiene su prueba en test/parseAmount.test.ts):
 *  - Un solo separador seguido de exactamente 3 dígitos (1.250) es ambiguo:
 *    se lee como miles solo si lo anterior es un grupo válido (1 a 3 dígitos,
 *    sin cero inicial); en caso contrario (0,125) se lee como decimal.
 *  - Un solo separador seguido de más de 3 dígitos (3.14159) se lee como
 *    decimal, con advertencia.
 *  - Se acepta un signo negativo inicial: decidir si el monto es aceptable
 *    (por ejemplo, salario mayor que cero) es tarea del validador.
 *  - Se rechazan símbolos monetarios, espacios internos y fracciones sin
 *    parte entera (.5); la moneda se gestiona en su propio campo.
 *
 * Ningún formato atípico se rechaza si es interpretable: se devuelve el valor
 * con una advertencia (código, no texto) y se conserva el original para que
 * la persona revisora lo confirme. Este módulo no conoce los tipos de
 * incidencia del modelo ni los mensajes: eso es tarea del validador y del
 * catálogo de src/review/warnings.ts.
 */

export type AmountWarning =
  | "ambiguous_separator" // 1.250: ¿miles o decimal?
  | "repeated_separator" // 1.130.20: mismo separador para miles y decimal
  | "extra_decimals"; // más de dos decimales

export type AmountError =
  | "empty"
  | "invalid_format"; // no numérico o con agrupación imposible

export type AmountResult =
  | { status: "valid"; value: number; original: string }
  | { status: "warning"; value: number; original: string; warning: AmountWarning }
  | { status: "invalid"; original: string; reason: AmountError };

/** ¿`part` es un número con grupos de miles bien formados? (1.250 · 12.345 · 1) */
function isThousandsGroups(part: string, separator: string): boolean {
  const [first, ...rest] = part.split(separator);
  return (
    first !== undefined &&
    /^[1-9]\d{0,2}$/.test(first) &&
    rest.every((group) => /^\d{3}$/.test(group))
  );
}

export function parseAmount(input: string): AmountResult {
  const original = input;
  const text = input.trim();

  const invalid = (reason: AmountError): AmountResult => ({ status: "invalid", original, reason });

  if (text === "") return invalid("empty");

  // Solo dígitos y separadores, empezando y terminando en dígito.
  const match = /^(-?)(\d(?:[\d.,]*\d)?)$/.exec(text);
  const sign = match?.[1] ?? "";
  const body = match?.[2];
  if (body === undefined || /[.,]{2}/.test(body)) return invalid("invalid_format");

  const build = (integerDigits: string, decimalDigits: string, warning?: AmountWarning): AmountResult => {
    const value = Number(`${sign}${integerDigits}${decimalDigits ? `.${decimalDigits}` : ""}`);
    return warning === undefined
      ? { status: "valid", value, original }
      : { status: "warning", value, original, warning };
  };

  const lastSeparator = Math.max(body.lastIndexOf("."), body.lastIndexOf(","));
  if (lastSeparator === -1) return build(body, ""); // entero: 6300

  const decimalChar = body.charAt(lastSeparator);
  const otherChar = decimalChar === "." ? "," : ".";
  const before = body.slice(0, lastSeparator);
  const after = body.slice(lastSeparator + 1);

  // Separadores distintos (1.250,50 · 1,250.50): el último es el decimal.
  if (body.includes(otherChar)) {
    if (!isThousandsGroups(before, otherChar)) return invalid("invalid_format");
    return build(before.replaceAll(otherChar, ""), after, after.length > 2 ? "extra_decimals" : undefined);
  }

  // Un solo separador (50.00 · 850,5 · 1.250).
  if (!before.includes(decimalChar)) {
    if (after.length <= 2) return build(before, after);
    if (after.length === 3 && isThousandsGroups(before, decimalChar)) {
      return build(before + after, "", "ambiguous_separator");
    }
    return build(before, after, "extra_decimals");
  }

  // El mismo separador repetido (1.250.000 · 1.130.20).
  if (!isThousandsGroups(before, decimalChar)) return invalid("invalid_format");
  const integerDigits = before.replaceAll(decimalChar, "");
  if (after.length === 3) return build(integerDigits + after, ""); // miles puros
  if (after.length <= 2) return build(integerDigits, after, "repeated_separator");
  return invalid("invalid_format");
}