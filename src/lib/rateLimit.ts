/**
 * Limitador de solicitudes en memoria por clave (normalmente la IP del cliente).
 * Usa una ventana fija: cada clave puede hacer `max` solicitudes cada `windowMs`.
 *
 * Nota: vive en la memoria de cada instancia. Con varias instancias de Cloud Run
 * el límite efectivo se multiplica por el número de instancias; para un límite
 * global habría que moverlo a un almacén compartido (Redis, Firestore, etc.).
 */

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
