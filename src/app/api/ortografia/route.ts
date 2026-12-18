import { FinishReason, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { NextResponse } from "next/server";
import { MAX_CARTA_LENGTH } from "@/lib/cartas";
import { registrarMetrica, tipoDispositivo, type ResultadoOrtografia } from "@/lib/metricas";
import {
  ESQUEMA_ORTOGRAFIA,
  INSTRUCCIONES_ORTOGRAFIA,
  mensajeOrtografia,
  validarRevision,
} from "@/lib/ortografia";
import { obtenerIpCliente, verificarLimiteCompartido } from "@/lib/rateLimit";
import { MAX_REVISIONES_ORTOGRAFIA_POR_DIA, reservarLlamadaGemini } from "@/lib/topeGemini";

/** Modelo de Gemini que revisa la ortografía. */
const MODELO_ORTOGRAFIA = "gemini-3.8-flash";
const PROYECTO_GCP = "carta-santa-026";
const UBICACION_VERTEX = "global";
/** Gemini suele tardar 3–5 s, pero a veces más de 15 s; el navegador espera hasta 30 s. */
const TIEMPO_MAXIMO_MS = 25_000;

/** Revisiones por IP dentro de la ventana de tiempo. */
const MAX_REVISIONES_POR_VENTANA = 10;
const VENTANA_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 4 * 1024;

const NO_DISPONIBLE =
  "La revisión de ortografía no está disponible en este momento. Puedes enviar tu carta así; ¡a Santa le encantará!";

let cliente: GoogleGenAI | null = null;

function obtenerCliente(): GoogleGenAI {
  cliente ??= new GoogleGenAI({ vertexai: true, project: PROYECTO_GCP, location: UBICACION_VERTEX });
  return cliente;
}

export async function POST(request: Request) {
  const dispositivo = tipoDispositivo(request.headers.get("user-agent"));
  const registrar = (resultado: ResultadoOrtografia) =>
    registrarMetrica({ metrica: "ortografia_revisada", resultado, dispositivo });

  const limite = await verificarLimiteCompartido(
    `ortografia:${obtenerIpCliente(request)}`,
    MAX_REVISIONES_POR_VENTANA,
    VENTANA_MS
  );
  if (!limite.permitido) {
    registrar("limite");
    return NextResponse.json(
      { error: "Ya revisaste varias veces tu carta. Intenta de nuevo en unos minutos." },
      { status: 429, headers: { "Retry-After": String(limite.reintentarEn) } }
    );
  }

  let carta: string;
  try {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw new Error("grande");
    const cuerpo = await request.text();
    if (cuerpo.length > MAX_BODY_BYTES) throw new Error("grande");
    const datos = JSON.parse(cuerpo) as { carta?: unknown };
    carta = typeof datos?.carta === "string" ? datos.carta.trim() : "";
  } catch {
    return NextResponse.json({ error: "Datos inválidos en la solicitud." }, { status: 400 });
  }
  if (!carta || carta.length > MAX_CARTA_LENGTH) {
    return NextResponse.json(
      { error: `Escribe tu carta (máximo ${MAX_CARTA_LENGTH} caracteres) antes de revisarla.` },
      { status: 400 }
    );
  }

  if (!(await reservarLlamadaGemini(new Date(), MAX_REVISIONES_ORTOGRAFIA_POR_DIA, "ortografia"))) {
    registrar("tope_diario");
    return NextResponse.json({ error: NO_DISPONIBLE }, { status: 503 });
  }

  try {
    const resultado = await obtenerCliente().models.generateContent({
      model: MODELO_ORTOGRAFIA,
      contents: mensajeOrtografia(carta),
      config: {
        systemInstruction: INSTRUCCIONES_ORTOGRAFIA,
        temperature: 0,
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: ESQUEMA_ORTOGRAFIA,
        abortSignal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      },
    });

    const revision =
      resultado.candidates?.[0]?.finishReason === FinishReason.STOP
        ? validarRevision(resultado.text, carta)
        : null;
    if (!revision) {
      console.warn("La revisión de ortografía de Gemini no es válida; se descarta.");
      registrar("invalida");
      return NextResponse.json({ error: NO_DISPONIBLE }, { status: 503 });
    }

    registrar(
      !revision.espanol ? "no_espanol" : revision.corregida === carta ? "sin_cambios" : "con_cambios"
    );
    return NextResponse.json(revision);
  } catch (err) {
    // No se registra el texto de la carta, solo el error.
    console.error(
      "Error al revisar la ortografía con Gemini:",
      err instanceof Error ? err.message : err
    );
    registrar("error");
    return NextResponse.json({ error: NO_DISPONIBLE }, { status: 503 });
  }
}
