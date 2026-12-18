/**
 * Tope diario de llamadas a Gemini para acotar el costo.
 *
 * Al llegar al tope, Santa responde con las plantillas hasta el día siguiente
 * (hora del centro de México). El contador vive en Firestore (src/lib/contadores.ts),
 * así que es global entre instancias y sobrevive a los despliegues. Si Firestore
 * falla, se usa un contador en memoria de la instancia. La alerta de presupuesto
 * en Google Cloud es la segunda red de seguridad.
 */

import "server-only";
import { incrementarContador } from "@/lib/contadores";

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

/**
 * Revisiones de contenido antes de publicar una carta en "Cartas recientes";
 * una por carta. Cada una cuesta ≈ 0.1 centavos de dólar.
 */
export const MAX_MODERACIONES_POR_DIA = 300;

/** Cada uso de Gemini lleva su propio contador. */
export type UsoGemini = "cartas" | "ortografia" | "moderacion";

const ZONA_HORARIA = "America/Mexico_City";

interface Contador {
  dia: string;
  usadas: number;
}

interface GlobalConTope {
  __santaTopeGemini?: Contador;
  __santaTopeOrtografia?: Contador;
  __santaTopeModeracion?: Contador;
}

const CLAVE_GLOBAL = {
  cartas: "__santaTopeGemini",
  ortografia: "__santaTopeOrtografia",
  moderacion: "__santaTopeModeracion",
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

/** Id del contador del día en Firestore, por ejemplo `tope_cartas_2026-12-18`. */
export function idTopeDiario(uso: UsoGemini, ahora: Date = new Date()): string {
  return `tope_${uso}_${diaActual(ahora)}`;
}

/**
 * Reserva una llamada del día. Devuelve false si ya se alcanzó el tope.
 * Se reserva antes de llamar, así que también cuentan las llamadas que fallan
 * (también cuestan).
 */
export async function reservarLlamadaGemini(
  ahora: Date = new Date(),
  maximo: number = MAX_LLAMADAS_GEMINI_POR_DIA,
  uso: UsoGemini = "cartas"
): Promise<boolean> {
  try {
    // El contador se borra dos días después (política TTL de Firestore).
    const expira = new Date(ahora.getTime() + 2 * 24 * 60 * 60 * 1000);
    return (await incrementarContador(idTopeDiario(uso, ahora), expira)) <= maximo;
  } catch (err) {
    console.error(
      "No se pudo usar el tope diario en Firestore; se usa el de la instancia:",
      err instanceof Error ? err.message : err
    );
    return reservarEnMemoria(ahora, maximo, uso);
  }
}

/** Tope en memoria de la instancia: solo si Firestore no responde. */
export function reservarEnMemoria(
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

/** Llamadas usadas hoy según el contador en memoria (para pruebas y diagnóstico). */
export function llamadasGeminiHoy(ahora: Date = new Date(), uso: UsoGemini = "cartas"): number {
  const contador = globalConTope[CLAVE_GLOBAL[uso]];
  return contador && contador.dia === diaActual(ahora) ? contador.usadas : 0;
}
