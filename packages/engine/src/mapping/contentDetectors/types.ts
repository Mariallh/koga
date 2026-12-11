export interface ContentDetectionResult {
  total: number;
  matches: number;
  ratio: number;
  detected: boolean;
}

export interface DetectorOptions {
  /** Proporción mínima de coincidencias (0 a 1) para dar la columna por detectada. */
  threshold?: number;
}
