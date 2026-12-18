/**
 * Tipos, límites y validación de las cartas, compartidos entre el navegador
 * (src/app/page.tsx) y el servidor (src/app/api/carta/route.ts).
 * No debe importar nada exclusivo del servidor.
 */

export const MAX_CARTA_LENGTH = 500;
export const MAX_NOMBRE_CIUDAD_LENGTH = 100;
/** Cartas que devuelve GET /api/cartas y que muestra la pestaña "Cartas recientes". */
export const MAX_CARTAS_RECIENTES = 20;
/** Días que se guarda cada carta en Firestore antes de borrarse. */
export const DIAS_RETENCION = 10;

export interface CartaInput {
  nombre: string;
  ciudad: string;
  carta: string;
}

/** Temas que Santa reconoce en una carta (ver TEMAS_CARTA en src/lib/santa.ts). */
export type TemaId =
  | "salud"
  | "recuerdo"
  | "familia"
  | "mascotas"
  | "escuela"
  | "juguetes"
  | "polo-norte"
  | "comida"
  | "bondad"
  | "generosidad";

/** Número de estilos de postal (uno por plantilla de respuesta). */
export const NUM_ESTILOS_POSTAL = 5;

/**
 * Carta respondida tal como la recibe el navegador (POST /api/carta y GET /api/cartas).
 * No incluye el texto de la carta: solo se guarda en Firestore.
 */
export interface CartaPublica {
  id: string;
  nombre: string;
  ciudad: string;
  respuesta: string;
  /** Fecha ISO en que se guardó la carta. */
  createdAt: string;
  /** Temas detectados en la carta, en orden de prioridad; definen el Santa y el sello. */
  temas: TemaId[];
  /** Índice de la plantilla usada (0 a NUM_ESTILOS_POSTAL - 1); define el estilo de la postal. */
  estilo: number;
}

export interface CartaFieldErrors {
  nombre?: string;
  ciudad?: string;
  carta?: string;
}

export type ResultadoValidacion =
  | { ok: true; datos: CartaInput }
  | { ok: false; errores: CartaFieldErrors };

function limpiar(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/** Recorta espacios y valida nombre, ciudad y carta con los mismos mensajes en cliente y servidor. */
export function validarCarta(raw: {
  nombre?: unknown;
  ciudad?: unknown;
  carta?: unknown;
}): ResultadoValidacion {
  const nombre = limpiar(raw.nombre);
  const ciudad = limpiar(raw.ciudad);
  const carta = limpiar(raw.carta);
  const errores: CartaFieldErrors = {};

  if (!nombre) {
    errores.nombre = "Escribe tu nombre.";
  } else if (nombre.length > MAX_NOMBRE_CIUDAD_LENGTH) {
    errores.nombre = `Máximo ${MAX_NOMBRE_CIUDAD_LENGTH} caracteres.`;
  }

  if (!ciudad) {
    errores.ciudad = "Escribe tu ciudad.";
  } else if (ciudad.length > MAX_NOMBRE_CIUDAD_LENGTH) {
    errores.ciudad = `Máximo ${MAX_NOMBRE_CIUDAD_LENGTH} caracteres.`;
  }

  if (!carta) {
    errores.carta = "Escribe tu carta para Santa.";
  } else if (carta.length > MAX_CARTA_LENGTH) {
    errores.carta = `Máximo ${MAX_CARTA_LENGTH} caracteres (actual: ${carta.length}).`;
  }

  if (Object.keys(errores).length > 0) {
    return { ok: false, errores };
  }
  return { ok: true, datos: { nombre, ciudad, carta } };
}
