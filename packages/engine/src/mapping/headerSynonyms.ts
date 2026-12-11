import type { BlockId } from "../model/blocks";
import type { BlockSynonyms } from "./synonymIndex";

// Alias compartidos por todos los bloques que tengan ese campo.
const DOCUMENT_ALIASES = ["documento", "cedula", "ci", "id", "dni", "rif", "numero documento", "identificacion", "employee id"] as const;
const YEAR_ALIASES = ["año", "anio", "ejercicio", "year"] as const;

/**
 * Diccionario de encabezados alternativos organizado por bloque y campo.
 * Un mismo alias puede utilizarse en distintos bloques cuando representa
 * el mismo campo dentro de cada contexto. Por ejemplo, "monto" identifica
 * el campo `amount` tanto en `bonuses` como en `profitSharingHistory`.
 *
 * Los encabezados habituales deben reconocerse mediante coincidencias
 * exactas. La comparación aproximada se reserva para detectar posibles
 * errores de escritura.
 */
export const headerSynonyms: Readonly<Record<BlockId, BlockSynonyms>> = {
  employees: {
    document: DOCUMENT_ALIASES,
    firstName: ["nombre", "first name", "given name"],
    lastName: ["apellido", "surname", "last name"],
    email: ["correo electronico", "email", "e mail"],
    position: ["cargo", "puesto", "cargo empleado", "job title", "position"],
    department: ["departamento", "area", "department"],
    hireDate: ["f ingreso", "fecha ingreso", "fecha contratacion", "hire date", "start date"],
    baseSalary: ["sueldo", "salario base", "sueldo base", "base salary"],
    currency: ["moneda", "divisa", "currency"],
    payFrequency: ["frecuencia pago", "periodicidad pago", "pay frequency"],
  },
  bonuses: {
    document: DOCUMENT_ALIASES,
    type: ["tipo bono", "bonus type"],
    amount: ["monto", "monto bono", "importe bono", "bonus amount"],
    frequency: ["frecuencia", "frecuencia bono", "periodicidad bono", "bonus frequency"],
    concept: ["concepto", "concepto bono", "descripcion bono", "bonus concept"],
  },
  payrollHistory: {
    document: DOCUMENT_ALIASES,
    period: ["periodo", "periodo nomina", "periodo pago", "pay period"],
    grossPay: ["bruto", "salario bruto", "monto bruto", "gross pay"],
    netPay: ["neto", "salario neto", "monto neto", "net pay"],
  },
  vacationHistory: {
    document: DOCUMENT_ALIASES,
    year: YEAR_ALIASES,
    entitledDays: ["dias correspondientes", "dias corresponden", "dias asignados", "entitled days"],
    takenDays: ["dias tomados", "dias disfrutados", "vacaciones tomadas", "days taken"],
  },
  profitSharingHistory: {
    document: DOCUMENT_ALIASES,
    year: YEAR_ALIASES,
    amount: ["monto", "monto utilidades", "importe utilidades", "utility amount"],
  },
};