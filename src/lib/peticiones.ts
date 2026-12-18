/**
 * Llamadas del navegador a la API del buzón (sin estado de React): enviar una
 * carta y leer las cartas recientes. Las usan FormularioCarta, la página y
 * useCartasRecientes.
 */

import {
  MAX_CARTAS_RECIENTES,
  type CartaFieldErrors,
  type CartaInput,
  type CartaPublica,
} from "@/lib/cartas";

/** Tiempo máximo para leer las cartas recientes. */
export const TIEMPO_MAXIMO_RECIENTES_MS = 30_000;
/**
 * Tiempo máximo para enviar la carta. El servidor tarda como mucho ~35 s con
 * Gemini (dos intentos) más el guardado, y entonces responde con una
 * plantilla: hay que esperar más que eso para recibirla siempre.
 */
export const TIEMPO_MAXIMO_ENVIO_MS = 50_000;

async function leerJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** fetch con tiempo máximo; al vencer lanza una DOMException "AbortError". */
async function pedir(url: string, init: RequestInit, tiempoMaximoMs: number): Promise<Response> {
  const control = new AbortController();
  const temporizador = window.setTimeout(() => control.abort(), tiempoMaximoMs);
  try {
    return await fetch(url, { ...init, signal: control.signal });
  } finally {
    window.clearTimeout(temporizador);
  }
}

const esTiempoAgotado = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

export type ResultadoEnvio =
  | { ok: true; carta: CartaPublica }
  | { ok: false; error: string; fieldErrors?: CartaFieldErrors };

/** Envía la carta a POST /api/carta. Nunca lanza: los errores vienen con un mensaje para mostrar. */
export async function enviarCarta(datos: CartaInput): Promise<ResultadoEnvio> {
  try {
    const res = await pedir(
      "/api/carta",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) },
      TIEMPO_MAXIMO_ENVIO_MS
    );
    const data = await leerJson<{
      error?: string;
      fieldErrors?: CartaFieldErrors;
      respuesta?: string;
      carta?: CartaPublica;
    }>(res);

    if (!res.ok || !data?.carta || !data.respuesta) {
      const porDefecto =
        res.status >= 500
          ? "El taller del Polo Norte está saturado en este momento. Intenta de nuevo en unos segundos."
          : "Hubo un contratiempo al validar tu carta. Revisa los datos e intenta de nuevo.";
      return { ok: false, error: data?.error || porDefecto, fieldErrors: data?.fieldErrors };
    }
    // La postal muestra el campo «respuesta» que escribió Santa (Gemini o plantilla).
    return { ok: true, carta: { ...data.carta, respuesta: data.respuesta } };
  } catch (err) {
    return {
      ok: false,
      error: esTiempoAgotado(err)
        ? "El trineo tardó demasiado en responder. Tu carta sigue intacta; intenta enviarla de nuevo."
        : "No pudimos conectar con el Polo Norte. Verifica tu conexión e inténtalo nuevamente.",
    };
  }
}

export type ResultadoRecientes = { ok: true; cartas: CartaPublica[] } | { ok: false; error: string };

/** Lee GET /api/cartas. Nunca lanza. */
export async function leerCartasRecientes(): Promise<ResultadoRecientes> {
  try {
    const res = await pedir("/api/cartas", { cache: "no-store" }, TIEMPO_MAXIMO_RECIENTES_MS);
    const data = await leerJson<{ cartas?: CartaPublica[]; error?: string }>(res);
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error || "No pudimos abrir el archivo de cartas recientes. Intenta de nuevo.",
      };
    }
    return { ok: true, cartas: Array.isArray(data?.cartas) ? data.cartas : [] };
  } catch (err) {
    return {
      ok: false,
      error: esTiempoAgotado(err)
        ? "La consulta al buzón tardó demasiado. Intenta recargar."
        : "Sin conexión con el Polo Norte al consultar las cartas recientes.",
    };
  }
}

/** Une dos listas de cartas sin duplicados, de la más reciente a la más antigua. */
export function combinarCartas(a: CartaPublica[], b: CartaPublica[]): CartaPublica[] {
  const porId = new Map<string, CartaPublica>();
  for (const carta of [...a, ...b]) {
    if (!porId.has(carta.id)) porId.set(carta.id, carta);
  }
  return [...porId.values()]
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    .slice(0, MAX_CARTAS_RECIENTES);
}
