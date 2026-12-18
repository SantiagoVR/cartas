/**
 * Cartas guardadas en Firestore (colección `cartas` de la base de datos `cartas`).
 * Solo para el servidor: lo usan src/app/api/carta/route.ts y src/app/api/cartas/route.ts.
 * Se autentica con ADC (cuenta de servicio de Cloud Run, o gcloud en local); sin llaves.
 */
import { FieldValue, Firestore, Timestamp } from "@google-cloud/firestore";
import {
  MAX_CARTAS_RECIENTES,
  NUM_ESTILOS_POSTAL,
  type CartaInput,
  type CartaPublica,
  type TemaId,
} from "@/lib/cartas";
import type { RespuestaSanta } from "@/lib/santa";

export const PROYECTO_FIRESTORE = "carta-santa-026";
export const BASE_DE_DATOS_FIRESTORE = "cartas";
export const COLECCION_CARTAS = "cartas";
/** Si Firestore no contesta en este tiempo, la operación se da por fallida. */
export const TIEMPO_MAXIMO_FIRESTORE_MS = 5_000;

let cliente: Firestore | null = null;

function obtenerFirestore(): Firestore {
  cliente ??= new Firestore({
    projectId: PROYECTO_FIRESTORE,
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

async function conTiempoMaximo<T>(promesa: Promise<T>, operacion: string): Promise<T> {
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

/** Guarda la carta con su respuesta; `createdAt` lo pone el servidor de Firestore. */
export async function guardarCartaFirestore(
  id: string,
  datos: CartaInput,
  respuesta: RespuestaSanta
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
      createdAt: FieldValue.serverTimestamp(),
    }),
    "guardar"
  );
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

/** Convierte un documento en lo que ve el navegador; nunca incluye el texto de la carta. */
export function aCartaPublica(id: string, datos: Record<string, unknown>): CartaPublica {
  const estilo = datos.estilo;
  const createdAt = datos.createdAt;
  return {
    id,
    nombre: texto(datos.nombre),
    ciudad: texto(datos.ciudad),
    respuesta: texto(datos.respuesta),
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

/** Las cartas más recientes, de la más nueva a la más antigua. */
export async function obtenerCartasRecientes(
  limite = MAX_CARTAS_RECIENTES
): Promise<CartaPublica[]> {
  const consulta = obtenerFirestore()
    .collection(COLECCION_CARTAS)
    .orderBy("createdAt", "desc")
    .limit(limite)
    .select("nombre", "ciudad", "respuesta", "createdAt", "temas", "estilo");
  const resultado = await conTiempoMaximo(consulta.get(), "leer");
  return resultado.docs.map((doc) => aCartaPublica(doc.id, doc.data()));
}
