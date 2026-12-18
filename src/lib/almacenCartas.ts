/**
 * Cartas guardadas en Firestore (colección `cartas` de la base de datos `cartas`).
 * Solo para el servidor: lo usan src/app/api/carta/route.ts y src/app/api/cartas/route.ts.
 *
 * - Cada carta se borra sola a los DIAS_RETENCION días (campo `expiraEn` con
 *   política TTL de Firestore; mientras tanto, la lectura ya las ignora).
 * - En "Cartas recientes" solo aparecen las que la moderación marcó como
 *   publicables, con el nombre de pila y sin apellidos en la respuesta.
 */

import "server-only";
import { FieldValue, Timestamp } from "@google-cloud/firestore";
import {
  DIAS_RETENCION,
  MAX_CARTAS_RECIENTES,
  NUM_ESTILOS_POSTAL,
  type CartaInput,
  type CartaPublica,
  type TemaId,
} from "@/lib/cartas";
import { conTiempoMaximo, obtenerFirestore } from "@/lib/firestore";
import { nombreDePila, quitarApellidos, type Moderacion } from "@/lib/moderacion";
import type { RespuestaSanta } from "@/lib/santa";

export const COLECCION_CARTAS = "cartas";
const RETENCION_MS = DIAS_RETENCION * 24 * 60 * 60 * 1000;
/**
 * Cartas recientes que se leen para elegir las publicables. Como muchas no se
 * publican, se leen más de las que se muestran.
 */
const CARTAS_A_REVISAR = 100;

/** Guarda la carta con su respuesta; `createdAt` lo pone el servidor de Firestore. */
export async function guardarCartaFirestore(
  id: string,
  datos: CartaInput,
  respuesta: RespuestaSanta,
  moderacion: Moderacion,
  ahora: Date = new Date()
): Promise<void> {
  const documento = obtenerFirestore().collection(COLECCION_CARTAS).doc(id);
  await conTiempoMaximo(
    documento.set({
      nombre: datos.nombre,
      ciudad: datos.ciudad,
      carta: datos.carta,
      respuesta: respuesta.texto,
      temas: respuesta.temas,
      estilo: respuesta.estilo,
      publicable: moderacion.publicable,
      moderacion: moderacion.motivo,
      createdAt: FieldValue.serverTimestamp(),
      expiraEn: Timestamp.fromDate(new Date(ahora.getTime() + RETENCION_MS)),
    }),
    "guardar"
  );
  // Si se publica, debe aparecer ya en "Cartas recientes" de esta instancia.
  if (moderacion.publicable) vaciarCacheCartas();
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

/**
 * Convierte un documento en lo que ve el público: nombre de pila, ciudad y
 * respuesta sin apellidos. Nunca incluye el texto de la carta.
 */
export function aCartaPublica(id: string, datos: Record<string, unknown>): CartaPublica {
  const estilo = datos.estilo;
  const createdAt = datos.createdAt;
  const nombre = texto(datos.nombre);
  return {
    id,
    nombre: nombreDePila(nombre),
    ciudad: texto(datos.ciudad),
    respuesta: quitarApellidos(texto(datos.respuesta), nombre),
    createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : "",
    temas: Array.isArray(datos.temas)
      ? (datos.temas.filter((t) => typeof t === "string") as TemaId[])
      : [],
    estilo:
      Number.isInteger(estilo) && (estilo as number) >= 0 && (estilo as number) < NUM_ESTILOS_POSTAL
        ? (estilo as number)
        : 0,
  };
}

/** Publicable y todavía dentro de los días de retención. */
export function esVisible(datos: Record<string, unknown>, ahora: Date = new Date()): boolean {
  if (datos.publicable !== true) return false;
  const limite = datos.expiraEn instanceof Timestamp
    ? datos.expiraEn.toMillis()
    : datos.createdAt instanceof Timestamp
      ? datos.createdAt.toMillis() + RETENCION_MS
      : 0;
  return limite > ahora.getTime();
}

/** Las cartas publicables más recientes, de la más nueva a la más antigua. */
export async function obtenerCartasRecientes(
  limite = MAX_CARTAS_RECIENTES,
  ahora: Date = new Date()
): Promise<CartaPublica[]> {
  const consulta = obtenerFirestore()
    .collection(COLECCION_CARTAS)
    .orderBy("createdAt", "desc")
    .limit(CARTAS_A_REVISAR)
    .select("nombre", "ciudad", "respuesta", "createdAt", "temas", "estilo", "publicable", "expiraEn");
  const resultado = await conTiempoMaximo(consulta.get(), "leer");
  return resultado.docs
    .filter((doc) => esVisible(doc.data(), ahora))
    .slice(0, limite)
    .map((doc) => aCartaPublica(doc.id, doc.data()));
}

/**
 * Cuánto tiempo se reutiliza la lista de "Cartas recientes" en cada instancia
 * antes de volver a consultar Firestore. La lista cambia poco (las cartas duran
 * 10 días) y así varias visitas seguidas cuestan una sola lectura.
 */
export const VIGENCIA_CACHE_CARTAS_MS = 30_000;

let cache: { cartas: CartaPublica[]; hasta: number } | null = null;
let consultaEnCurso: Promise<CartaPublica[]> | null = null;

/**
 * Las cartas recientes, desde la copia en memoria si tiene menos de
 * VIGENCIA_CACHE_CARTAS_MS. Si llegan varias peticiones a la vez, comparten
 * una sola consulta. Los errores no se guardan: la siguiente petición reintenta.
 */
export async function obtenerCartasRecientesEnCache(ahora: number = Date.now()): Promise<CartaPublica[]> {
  if (cache && ahora < cache.hasta) return cache.cartas;
  consultaEnCurso ??= obtenerCartasRecientes()
    .then((cartas) => {
      cache = { cartas, hasta: Date.now() + VIGENCIA_CACHE_CARTAS_MS };
      return cartas;
    })
    .finally(() => {
      consultaEnCurso = null;
    });
  return consultaEnCurso;
}

/** Descarta la copia en memoria (al publicar una carta, y en las pruebas). */
export function vaciarCacheCartas(): void {
  cache = null;
}
