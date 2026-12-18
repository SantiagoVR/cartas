/**
 * Contadores compartidos en Firestore (colección `contadores`): el límite de
 * envíos por IP y los topes diarios de Gemini. Al vivir en Firestore valen
 * para todas las instancias de Cloud Run y sobreviven a los despliegues.
 *
 * Cada documento lleva `expiraEn`; la política TTL de Firestore lo borra solo.
 * Si Firestore falla, se usa el contador en memoria de la instancia (el
 * comportamiento anterior), para que el sitio siga funcionando.
 */

import "server-only";
import { createHash } from "node:crypto";
import { Timestamp } from "@google-cloud/firestore";
import { conTiempoMaximo, obtenerFirestore } from "@/lib/firestore";

export const COLECCION_CONTADORES = "contadores";

/**
 * Suma 1 al contador `id` y devuelve el nuevo valor. Usa una transacción para
 * que dos peticiones simultáneas no cuenten lo mismo.
 */
export async function incrementarContador(id: string, expiraEn: Date): Promise<number> {
  const db = obtenerFirestore();
  const ref = db.collection(COLECCION_CONTADORES).doc(id);
  return conTiempoMaximo(
    db.runTransaction(async (tx) => {
      const actual = await tx.get(ref);
      const valor = Number(actual.data()?.valor ?? 0) + 1;
      tx.set(ref, { valor, expiraEn: Timestamp.fromDate(expiraEn) });
      return valor;
    }),
    "contador"
  );
}

/**
 * Identificador de un contador por IP: se guarda un resumen (hash) de la IP,
 * nunca la IP.
 */
export function idPorClave(prefijo: string, clave: string, ventana: number): string {
  const resumen = createHash("sha256").update(`buzon-de-santa:${clave}`).digest("hex").slice(0, 32);
  return `${prefijo}_${resumen}_${ventana}`;
}
