/**
 * Tope diario de llamadas a Gemini para acotar el costo.
 *
 * Al llegar al tope, Santa responde con las plantillas hasta el día siguiente
 * (hora del centro de México). El contador vive en memoria: con
 * `--max-instances 1` es un tope global, pero se reinicia si la instancia se
 * reinicia o se vuelve a desplegar. La alerta de presupuesto en Google Cloud
 * es la segunda red de seguridad.
 */

/**
 * Llamadas a Gemini permitidas por día. Cada carta cuesta aproximadamente
 * medio centavo de dólar (≈ 600 tokens de entrada y ≈ 1 500 de salida,
 * incluido el razonamiento), así que 100 al día son unos USD 0.50.
 */
export const MAX_LLAMADAS_GEMINI_POR_DIA = 100;

/**
 * Revisiones de ortografía permitidas por día, con su propio contador para no
 * gastar las respuestas de Santa. Cada una cuesta ≈ 0.2 centavos de dólar.
 */
export const MAX_REVISIONES_ORTOGRAFIA_POR_DIA = 200;

/** Cada uso de Gemini lleva su propio contador. */
export type UsoGemini = "cartas" | "ortografia";

const ZONA_HORARIA = "America/Mexico_City";

interface Contador {
  dia: string;
  usadas: number;
}

interface GlobalConTope {
  __santaTopeGemini?: Contador;
  __santaTopeOrtografia?: Contador;
}

const CLAVE_GLOBAL = {
  cartas: "__santaTopeGemini",
  ortografia: "__santaTopeOrtografia",
} as const satisfies Record<UsoGemini, keyof GlobalConTope>;

const globalConTope = globalThis as unknown as GlobalConTope;

const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Fecha AAAA-MM-DD en la hora del centro de México. */
export function diaActual(ahora: Date = new Date()): string {
  return formatoDia.format(ahora);
}

/**
 * Reserva una llamada del día. Devuelve false si ya se alcanzó el tope.
 * Se reserva antes de llamar, así que también cuentan las llamadas que fallan
 * (también cuestan).
 */
export function reservarLlamadaGemini(
  ahora: Date = new Date(),
  maximo: number = MAX_LLAMADAS_GEMINI_POR_DIA,
  uso: UsoGemini = "cartas"
): boolean {
  const dia = diaActual(ahora);
  const clave = CLAVE_GLOBAL[uso];
  const contador = globalConTope[clave];
  if (!contador || contador.dia !== dia) {
    globalConTope[clave] = { dia, usadas: 1 };
    return maximo >= 1;
  }
  if (contador.usadas >= maximo) return false;
  contador.usadas += 1;
  return true;
}

/** Llamadas usadas hoy (para pruebas y diagnóstico). */
export function llamadasGeminiHoy(ahora: Date = new Date(), uso: UsoGemini = "cartas"): number {
  const contador = globalConTope[CLAVE_GLOBAL[uso]];
  return contador && contador.dia === diaActual(ahora) ? contador.usadas : 0;
}
