/**
 * Limitador de solicitudes por clave (normalmente la IP del cliente), con
 * ventana fija: cada clave puede hacer `max` solicitudes cada `windowMs`.
 *
 * `verificarLimiteCompartido` cuenta en Firestore (vale para todas las
 * instancias de Cloud Run); `verificarLimite` cuenta en la memoria de la
 * instancia y se usa si Firestore falla o para eventos sin importancia.
 */

import "server-only";
import { idPorClave, incrementarContador } from "@/lib/contadores";

interface Ventana {
  count: number;
  resetAt: number;
}

interface GlobalWithRateLimit {
  __santaRateLimit?: Map<string, Ventana>;
}

const MAX_CLAVES = 10_000;

const globalForRate = globalThis as unknown as GlobalWithRateLimit;

function getMapa(): Map<string, Ventana> {
  if (!globalForRate.__santaRateLimit) {
    globalForRate.__santaRateLimit = new Map();
  }
  return globalForRate.__santaRateLimit;
}

function limpiarVencidas(mapa: Map<string, Ventana>, ahora: number) {
  for (const [clave, ventana] of mapa) {
    if (ventana.resetAt <= ahora) mapa.delete(clave);
  }
}

export interface ResultadoLimite {
  permitido: boolean;
  /** Segundos que faltan para que se reinicie la ventana. */
  reintentarEn: number;
}

export function verificarLimite(
  clave: string,
  max: number,
  windowMs: number
): ResultadoLimite {
  const ahora = Date.now();
  const mapa = getMapa();

  if (mapa.size >= MAX_CLAVES) {
    limpiarVencidas(mapa, ahora);
    // Si aún está lleno (ataque con muchas IPs), se descarta la más antigua.
    if (mapa.size >= MAX_CLAVES) {
      const primera = mapa.keys().next().value;
      if (primera !== undefined) mapa.delete(primera);
    }
  }

  const actual = mapa.get(clave);
  if (!actual || actual.resetAt <= ahora) {
    mapa.set(clave, { count: 1, resetAt: ahora + windowMs });
    return { permitido: true, reintentarEn: 0 };
  }

  actual.count += 1;
  const reintentarEn = Math.max(1, Math.ceil((actual.resetAt - ahora) / 1000));
  return { permitido: actual.count <= max, reintentarEn };
}

/** Límite compartido entre instancias, en Firestore. Si Firestore falla, cuenta en memoria. */
export async function verificarLimiteCompartido(
  clave: string,
  max: number,
  windowMs: number,
  ahora: number = Date.now()
): Promise<ResultadoLimite> {
  const ventana = Math.floor(ahora / windowMs);
  const finVentana = (ventana + 1) * windowMs;
  try {
    // El contador se borra una hora después de cerrar su ventana (política TTL).
    const valor = await incrementarContador(
      idPorClave("limite", clave, ventana),
      new Date(finVentana + 60 * 60 * 1000)
    );
    return {
      permitido: valor <= max,
      reintentarEn: Math.max(1, Math.ceil((finVentana - ahora) / 1000)),
    };
  } catch (err) {
    console.error(
      "No se pudo usar el límite compartido en Firestore; se usa el de la instancia:",
      err instanceof Error ? err.message : err
    );
    return verificarLimite(clave, max, windowMs);
  }
}

/**
 * Obtiene la IP del cliente. En Cloud Run el balanceador agrega la IP real
 * como primer valor de `x-forwarded-for`.
 */
export function obtenerIpCliente(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const primera = forwarded.split(",")[0]?.trim();
    if (primera) return primera;
  }
  return request.headers.get("x-real-ip")?.trim() || "desconocida";
}
