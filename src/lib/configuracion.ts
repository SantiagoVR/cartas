/**
 * Configuración de Google Cloud en un solo lugar. Cada valor se puede cambiar
 * con una variable de entorno (por ejemplo, para usar otro proyecto al clonar
 * el repositorio); si no se define, se usa el del Buzón de Santa.
 */

import "server-only";

function variable(nombre: string, porDefecto: string): string {
  return process.env[nombre]?.trim() || porDefecto;
}

/** Proyecto de Google Cloud (Vertex AI y Firestore). Variable: GCP_PROYECTO. */
export const PROYECTO_GCP = variable("GCP_PROYECTO", "carta-santa-026");

/** Base de datos de Firestore (modo nativo). Variable: FIRESTORE_BASE_DE_DATOS. */
export const BASE_DE_DATOS_FIRESTORE = variable("FIRESTORE_BASE_DE_DATOS", "cartas");

/** Modelo de Gemini que usan todas las rutas. Variable: GEMINI_MODELO. */
export const MODELO_GEMINI = variable("GEMINI_MODELO", "gemini-3.8-flash");

/**
 * Ubicación de Vertex AI. "global" reparte la carga entre regiones. Con
 * GEMINI_UBICACION se puede probar otra y comparar con la métrica
 * gemini_llamada. Ojo: en diciembre de 2026 gemini-3.8-flash solo estaba en
 * "global" (us-central1 respondía 404).
 */
export const UBICACION_VERTEX = variable("GEMINI_UBICACION", "global");
