/**
 * Modelo de datos del sistema (sección 4 de la especificación).
 * Es el esquema fijo al que se llevan los archivos de cada empresa:
 * el mapeo, la normalización y la validación se apoyan en estas definiciones.
 *
 * Los identificadores internos están en inglés (camelCase) y las etiquetas, en
 * español. Los valores de los catálogos se conservan tal como los define el
 * modelo de datos del reto. El nombre original de cada campo está en la
 * sección 4 de la especificación y será la base del adaptador de salida.
 */

export const PAY_FREQUENCIES = ["semanal", "quincenal", "mensual"] as const;
export const BONUS_FREQUENCIES = ["único", "mensual", "trimestral", "anual"] as const;

/** Tipo de contenido de un campo; coincide con los detectores de la sección 8.2. */
export type FieldType =
  | "text"
  | "document"
  | "email"
  | "date"
  | "amount"
  | "integer"
  | "year"
  | "period"
  | "frequency"
  | "currency";

interface FieldBase {
  readonly id: string;
  readonly label: string;
  readonly required: boolean;
}

/**
 * Los campos de frecuencia traen su catálogo de valores permitidos y los demás
 * no pueden tenerlo: TypeScript rechaza cualquier otra combinación.
 */
export type FieldDefinition =
  | (FieldBase & { readonly type: "frequency"; readonly allowedValues: readonly string[] })
  | (FieldBase & { readonly type: Exclude<FieldType, "frequency">; readonly allowedValues?: undefined });

export const BLOCK_IDS = ["employees", "bonuses", "payrollHistory", "vacationHistory", "profitSharingHistory"] as const;
export type BlockId = (typeof BLOCK_IDS)[number];

export interface BlockDefinition {
  readonly id: BlockId;
  readonly label: string;
  /** Solo Empleados es obligatorio: los demás bloques referencian su documento. */
  readonly required: boolean;
  readonly fields: readonly FieldDefinition[];
}

const documentField: FieldDefinition = { id: "document", label: "Documento", type: "document", required: true };

export const BLOCKS: Readonly<Record<BlockId, BlockDefinition>> = {
  employees: {
    id: "employees",
    label: "Empleados",
    required: true,
    fields: [
      documentField,
      { id: "firstName", label: "Nombre", type: "text", required: true },
      { id: "lastName", label: "Apellido", type: "text", required: true },
      { id: "email", label: "Correo electrónico", type: "email", required: false },
      { id: "position", label: "Cargo", type: "text", required: true },
      { id: "department", label: "Departamento", type: "text", required: false },
      { id: "hireDate", label: "Fecha de ingreso", type: "date", required: true },
      { id: "baseSalary", label: "Salario base", type: "amount", required: true },
      { id: "currency", label: "Moneda", type: "currency", required: true },
      {
        id: "payFrequency",
        label: "Frecuencia de pago",
        type: "frequency",
        required: true,
        allowedValues: PAY_FREQUENCIES,
      },
    ],
  },
  bonuses: {
    id: "bonuses",
    label: "Bonos",
    required: false,
    fields: [
      documentField,
      { id: "type", label: "Tipo de bono", type: "text", required: true },
      { id: "amount", label: "Monto", type: "amount", required: true },
      {
        id: "frequency",
        label: "Frecuencia",
        type: "frequency",
        required: true,
        allowedValues: BONUS_FREQUENCIES,
      },
      { id: "concept", label: "Concepto", type: "text", required: false },
    ],
  },
  payrollHistory: {
    id: "payrollHistory",
    label: "Histórico de nómina",
    required: false,
    fields: [
      documentField,
      { id: "period", label: "Período", type: "period", required: true },
      { id: "grossPay", label: "Bruto", type: "amount", required: true },
      { id: "netPay", label: "Neto", type: "amount", required: true },
    ],
  },
  vacationHistory: {
    id: "vacationHistory",
    label: "Histórico de vacaciones",
    required: false,
    fields: [
      documentField,
      { id: "year", label: "Año", type: "year", required: true },
      { id: "entitledDays", label: "Días correspondientes", type: "integer", required: true },
      { id: "takenDays", label: "Días tomados", type: "integer", required: true },
    ],
  },
  profitSharingHistory: {
    id: "profitSharingHistory",
    label: "Utilidades",
    required: false,
    fields: [
      documentField,
      { id: "year", label: "Año", type: "year", required: true },
      { id: "amount", label: "Monto", type: "amount", required: true },
    ],
  },
};