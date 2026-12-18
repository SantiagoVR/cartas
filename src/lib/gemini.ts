/**
 * Cliente de Gemini (Vertex AI) compartido por las rutas del servidor, con
 * medición de latencia y un segundo intento en paralelo cuando una llamada tarda.
 *
 * Gemini suele responder en 3–12 s, pero a veces una llamada se queda atorada
 * 40 s o más. Repetir la misma petición casi siempre es más rápido que seguir
 * esperando, así que si la primera no termina a tiempo se lanza otra igual y se
 * usa la que llegue primero (la otra se cancela).
 */

import "server-only";

import {
  FinishReason,
  GoogleGenAI,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from "@google/genai";
import { registrarMetrica } from "@/lib/metricas";
import type { UsoGemini } from "@/lib/topeGemini";

/** Modelo de Gemini que usan todas las rutas. */
export const MODELO_GEMINI = "gemini-3.8-flash";
/** Proyecto de Vertex AI. */
export const PROYECTO_GCP = "carta-santa-026";
/**
 * Ubicación de Vertex AI. "global" reparte la carga entre regiones. Con la
 * variable GEMINI_UBICACION se puede probar otra sin cambiar el código y
 * comparar con la métrica gemini_llamada. Ojo: en diciembre de 2026
 * gemini-3.8-flash solo estaba en "global" (us-central1 respondía 404).
 */
export const UBICACION_VERTEX = process.env.GEMINI_UBICACION?.trim() || "global";

let cliente: GoogleGenAI | null = null;

/** Cliente de Vertex AI; usa la cuenta de servicio de Cloud Run (o las credenciales de gcloud en local). */
export function obtenerClienteGemini(): GoogleGenAI {
  cliente ??= new GoogleGenAI({ vertexai: true, project: PROYECTO_GCP, location: UBICACION_VERTEX });
  return cliente;
}

/** Cómo terminó una llamada a Gemini. */
export type EstadoLlamada =
  /** Terminó normalmente (finishReason STOP). */
  | "ok"
  /** Se cortó (por ejemplo, MAX_TOKENS) o no trajo candidatos. */
  | "corte"
  /** La bloquearon los filtros de seguridad. */
  | "bloqueo"
  /** Superó su tiempo máximo. */
  | "tiempo"
  /** Falló la red o Vertex AI. */
  | "error"
  /** Se canceló porque el otro intento llegó antes. */
  | "cancelada";

/** Motivos de corte que se deben a los filtros de seguridad de Gemini. */
const MOTIVOS_BLOQUEO = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
  FinishReason.RECITATION,
]);

export interface ResultadoLlamada {
  estado: EstadoLlamada;
  /** Solo cuando el estado es "ok". */
  respuesta?: GenerateContentResponse;
  ms: number;
}

/**
 * Llama a Gemini una vez, con su propio tiempo máximo, y registra la métrica
 * `gemini_llamada` (uso, intento, milisegundos, estado y ubicación). Nunca lanza.
 */
export async function llamarGemini({
  uso,
  intento = 1,
  contents,
  config,
  tiempoMaximoMs,
  cancelar,
}: {
  uso: UsoGemini;
  intento?: number;
  contents: string;
  config: Omit<GenerateContentConfig, "abortSignal">;
  tiempoMaximoMs: number;
  /** Para cancelar la llamada desde fuera (el otro intento ya llegó). */
  cancelar?: AbortSignal;
}): Promise<ResultadoLlamada> {
  const inicio = Date.now();
  const tiempo = AbortSignal.timeout(tiempoMaximoMs);
  const abortSignal = cancelar ? AbortSignal.any([tiempo, cancelar]) : tiempo;
  let estado: EstadoLlamada;
  let respuesta: GenerateContentResponse | undefined;

  try {
    const r = await obtenerClienteGemini().models.generateContent({
      model: MODELO_GEMINI,
      contents,
      config: { ...config, abortSignal },
    });
    const motivo = r.candidates?.[0]?.finishReason;
    if (motivo === FinishReason.STOP) {
      estado = "ok";
      respuesta = r;
    } else {
      estado = motivo && MOTIVOS_BLOQUEO.has(motivo) ? "bloqueo" : "corte";
      console.warn(`Gemini (${uso}) no terminó la respuesta: ${motivo ?? "sin candidatos"}.`);
    }
  } catch (err) {
    if (cancelar?.aborted) {
      estado = "cancelada";
    } else {
      // Al vencer abortSignal, el SDK lanza una DOMException "AbortError" o "TimeoutError".
      const nombre = (err as { name?: unknown } | null)?.name;
      estado = tiempo.aborted || nombre === "AbortError" || nombre === "TimeoutError" ? "tiempo" : "error";
      // No se registra el contenido de la carta, solo el error.
      console.error(`Error al llamar a Gemini (${uso}):`, err instanceof Error ? err.message : err);
    }
  }

  const ms = Date.now() - inicio;
  registrarMetrica({ metrica: "gemini_llamada", uso, intento, ms, estado, ubicacion: UBICACION_VERTEX });
  return { estado, respuesta, ms };
}

/**
 * Ejecuta `lanzar` y, si no hay un resultado útil a los `esperaSegundoMs` (o el
 * primer intento falla antes), lanza un segundo intento en paralelo. Devuelve el
 * primer resultado útil y cancela el otro intento. Si ninguno lo es, devuelve el
 * último que terminó (o rechaza, solo si `lanzar` lanzó en todos los intentos).
 *
 * `puedeReintentar` se consulta justo antes del segundo intento (por ejemplo,
 * para reservar otra llamada del tope diario).
 */
export function conSegundoIntento<T>({
  lanzar,
  esUtil,
  esperaSegundoMs,
  puedeReintentar = async () => true,
}: {
  lanzar: (intento: number, cancelar: AbortSignal) => Promise<T>;
  esUtil: (resultado: T) => boolean;
  esperaSegundoMs: number;
  puedeReintentar?: () => Promise<boolean>;
}): Promise<T> {
  // uno: solo corre el primero · decidiendo: se consulta puedeReintentar ·
  // dos: corren o corrieron los dos · solo: no se permitió el segundo.
  type Fase = "uno" | "decidiendo" | "dos" | "solo";

  return new Promise<T>((resolver, rechazar) => {
    const cancelaciones: AbortController[] = [];
    let fase: Fase = "uno";
    let pendientes = 0;
    let terminado = false;
    let ultimo: T | undefined;

    const terminar = (resultado: T) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      cancelaciones.forEach((c) => c.abort());
      resolver(resultado);
    };

    const alTerminarIntento = (resultado: T | undefined) => {
      pendientes -= 1;
      if (resultado !== undefined) ultimo = resultado;
      if (terminado) return;
      if (resultado !== undefined && esUtil(resultado)) return terminar(resultado);
      if (pendientes > 0) return;
      // Ningún intento sigue corriendo.
      if (fase === "uno") void segundo();
      else if (fase === "dos" || fase === "solo") terminarSinUtil();
    };

    /** Ya no queda nada corriendo: se devuelve el último resultado, o se rechaza si no hubo ninguno. */
    const terminarSinUtil = () => {
      if (ultimo !== undefined) return terminar(ultimo);
      terminado = true;
      clearTimeout(temporizador);
      rechazar(new Error("Ningún intento de Gemini devolvió un resultado."));
    };

    const intentar = (intento: number) => {
      const control = new AbortController();
      cancelaciones.push(control);
      pendientes += 1;
      // `lanzar` no debería lanzar; si lo hace, cuenta como intento sin resultado.
      lanzar(intento, control.signal).then(alTerminarIntento, () => alTerminarIntento(undefined));
    };

    const segundo = async () => {
      if (terminado || fase !== "uno") return;
      fase = "decidiendo";
      clearTimeout(temporizador);
      const permitido = await puedeReintentar().catch(() => false);
      if (terminado) return;
      if (permitido) {
        fase = "dos";
        intentar(2);
      } else {
        fase = "solo";
        if (pendientes === 0) terminarSinUtil();
      }
    };

    intentar(1);
    const temporizador = setTimeout(() => void segundo(), esperaSegundoMs);
  });
}
