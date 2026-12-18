/**
 * Métricas anónimas del buzón (solo servidor).
 *
 * Cada evento se escribe como una línea JSON en la salida estándar. Cloud Run
 * la guarda en Cloud Logging como `jsonPayload`, donde se puede consultar con
 * `npm run metricas` (ver scripts/metricas.mjs) o desde la consola de Google Cloud.
 *
 * Privacidad: nunca se registran nombre, ciudad, texto de la carta ni IP.
 * Solo temas, estilo, tipo de dispositivo y rangos de longitud.
 */

import type { MotivoModeracion } from "@/lib/moderacion";
import type { TemaId } from "@/lib/cartas";
import type { EventoCliente } from "@/lib/eventos";

export type Dispositivo = "movil" | "tableta" | "escritorio" | "bot" | "desconocido";

export type RangoLongitud = "corta" | "media" | "larga";

/** Por qué se usó la plantilla en lugar de Gemini. */
export type MotivoRespaldo = "tope_diario" | "tiempo" | "error" | "corte" | "bloqueo" | "vacio";

/** Resultado de una revisión de ortografía (POST /api/ortografia). */
export type ResultadoOrtografia =
  | "con_cambios"
  | "sin_cambios"
  | "no_espanol"
  | "invalida"
  | "error"
  | "tope_diario"
  | "limite";

export type MotivoRechazo = "limite" | "tamano" | "json" | "validacion" | "error";

export type Metrica =
  | {
      metrica: "carta_enviada";
      temas: TemaId[];
      tema_principal: TemaId | "ninguno";
      santa: string;
      estilo: number;
      /** "ia" si la escribió Gemini, "plantilla" si se usó la respuesta de respaldo. */
      origen: "ia" | "plantilla";
      /** Solo cuando origen es "plantilla". */
      respaldo?: MotivoRespaldo;
      longitud: RangoLongitud;
      /** Si la moderación permitió mostrarla en "Cartas recientes", y por qué. */
      publicable: boolean;
      moderacion: MotivoModeracion | "error" | "tope_diario";
      dispositivo: Dispositivo;
    }
  | { metrica: "carta_rechazada"; motivo: MotivoRechazo; dispositivo: Dispositivo }
  | { metrica: "ortografia_revisada"; resultado: ResultadoOrtografia; dispositivo: Dispositivo }
  /** Santa respondió, pero la carta no se pudo guardar en Firestore. */
  | { metrica: "carta_no_guardada"; dispositivo: Dispositivo }
  | { metrica: EventoCliente; dispositivo: Dispositivo; sugerencia?: string };

/** Clasifica el navegador a partir del User-Agent, sin guardarlo. */
export function tipoDispositivo(userAgent: string | null | undefined): Dispositivo {
  const ua = userAgent?.trim() ?? "";
  if (!ua) return "desconocido";
  if (/bot|crawl|spider|slurp|headless|lighthouse/i.test(ua)) return "bot";
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    return "tableta";
  }
  if (/mobi|iphone|ipod|android|windows phone/i.test(ua)) return "movil";
  return "escritorio";
}

/** Rango de longitud de la carta: así no se registra el texto ni su tamaño exacto. */
export function rangoLongitud(caracteres: number): RangoLongitud {
  if (caracteres < 100) return "corta";
  if (caracteres < 300) return "media";
  return "larga";
}

/** Escribe la métrica como JSON estructurado para Cloud Logging. */
export function registrarMetrica(datos: Metrica): void {
  try {
    console.log(
      JSON.stringify({ severity: "INFO", message: `metrica ${datos.metrica}`, ...datos })
    );
  } catch {
    // Las métricas nunca deben romper una solicitud.
  }
}
