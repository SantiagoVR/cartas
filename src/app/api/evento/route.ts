import { validarEvento } from "@/lib/eventos";
import { registrarMetrica, tipoDispositivo } from "@/lib/metricas";
import { obtenerIpCliente, verificarLimite } from "@/lib/rateLimit";

/** Un evento es un JSON diminuto; cualquier cosa mayor se descarta. */
const MAX_BODY_BYTES = 512;
const MAX_EVENTOS_POR_VENTANA = 60;
const VENTANA_MS = 10 * 60 * 1000;

/**
 * Recibe eventos anónimos del navegador. Responde 204 siempre que el evento sea
 * válido, sin devolver datos; los inválidos o excesivos se ignoran.
 */
export async function POST(request: Request) {
  // Los eventos son anónimos y no cuestan: su límite basta en la memoria de cada instancia.
  const limite = verificarLimite(
    `evento:${obtenerIpCliente(request)}`,
    MAX_EVENTOS_POR_VENTANA,
    VENTANA_MS
  );
  if (!limite.permitido) return new Response(null, { status: 429 });

  const declarado = Number(request.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  let raw: unknown;
  try {
    const texto = await request.text();
    if (texto.length > MAX_BODY_BYTES) return new Response(null, { status: 413 });
    raw = JSON.parse(texto);
  } catch {
    return new Response(null, { status: 400 });
  }

  const evento = validarEvento(raw);
  if (!evento) return new Response(null, { status: 400 });

  registrarMetrica({
    metrica: evento.evento,
    dispositivo: tipoDispositivo(request.headers.get("user-agent")),
    ...(evento.sugerencia ? { sugerencia: evento.sugerencia } : {}),
  });
  return new Response(null, { status: 204 });
}
