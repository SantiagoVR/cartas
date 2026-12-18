/**
 * Cliente de Firestore compartido (solo servidor). Proyecto y base de datos en
 * src/lib/configuracion.ts; se autentica con ADC (cuenta de servicio de Cloud
 * Run, o gcloud en local), sin llaves ni archivos de credenciales.
 */

import "server-only";
import { Firestore } from "@google-cloud/firestore";
import { BASE_DE_DATOS_FIRESTORE, PROYECTO_GCP } from "@/lib/configuracion";

/** Si Firestore no contesta en este tiempo, la operación se da por fallida. */
export const TIEMPO_MAXIMO_FIRESTORE_MS = 5_000;

let cliente: Firestore | null = null;

export function obtenerFirestore(): Firestore {
  cliente ??= new Firestore({
    projectId: PROYECTO_GCP,
    databaseId: BASE_DE_DATOS_FIRESTORE,
  });
  return cliente;
}

class TiempoAgotado extends Error {
  constructor(operacion: string) {
    super(`Firestore no respondió en ${TIEMPO_MAXIMO_FIRESTORE_MS} ms (${operacion}).`);
    this.name = "TiempoAgotado";
  }
}

export async function conTiempoMaximo<T>(promesa: Promise<T>, operacion: string): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new TiempoAgotado(operacion)), TIEMPO_MAXIMO_FIRESTORE_MS);
  });
  try {
    return await Promise.race([promesa, limite]);
  } finally {
    clearTimeout(temporizador);
  }
}
