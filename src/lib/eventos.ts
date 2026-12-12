/**
 * Eventos anónimos que el navegador reporta a /api/evento (descargas,
 * compartidos y sugerencias usadas). Compartido entre cliente y servidor.
 */

import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";

export const EVENTOS_CLIENTE = [
  "postal_descargada",
  "postal_compartida",
  "sugerencia_usada",
] as const;

export type EventoCliente = (typeof EVENTOS_CLIENTE)[number];

export interface EventoValido {
  evento: EventoCliente;
  /** Etiqueta de la sugerencia usada (sin emoji), solo para "sugerencia_usada". */
  sugerencia?: string;
}

/** Etiqueta de la sugerencia sin el emoji inicial: "🦌 Preguntar por Rodolfo" → "Preguntar por Rodolfo". */
export function etiquetaSinEmoji(etiqueta: string): string {
  const espacio = etiqueta.indexOf(" ");
  return espacio === -1 ? etiqueta : etiqueta.slice(espacio + 1);
}

/** Acepta solo eventos conocidos; la sugerencia llega como índice de SUGERENCIAS_RAPIDAS. */
export function validarEvento(raw: unknown): EventoValido | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { evento, sugerencia } = raw as { evento?: unknown; sugerencia?: unknown };
  if (typeof evento !== "string" || !(EVENTOS_CLIENTE as readonly string[]).includes(evento)) {
    return null;
  }
  if (evento !== "sugerencia_usada") return { evento: evento as EventoCliente };

  if (
    typeof sugerencia !== "number" ||
    !Number.isInteger(sugerencia) ||
    sugerencia < 0 ||
    sugerencia >= SUGERENCIAS_RAPIDAS.length
  ) {
    return null;
  }
  return {
    evento: "sugerencia_usada",
    sugerencia: etiquetaSinEmoji(SUGERENCIAS_RAPIDAS[sugerencia].etiqueta),
  };
}

/** Envía el evento sin bloquear la página; si falla, se ignora. */
export function enviarEvento(evento: EventoCliente, sugerencia?: number): void {
  try {
    const cuerpo = JSON.stringify(sugerencia === undefined ? { evento } : { evento, sugerencia });
    const blob = new Blob([cuerpo], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/evento", blob)) return;
    void fetch("/api/evento", { method: "POST", body: blob, keepalive: true }).catch(() => {});
  } catch {
    // Las métricas nunca deben afectar a la experiencia.
  }
}
