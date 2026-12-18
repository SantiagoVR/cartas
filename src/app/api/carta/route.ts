import { FinishReason, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { NextResponse } from "next/server";
import { guardarCartaFirestore } from "@/lib/almacenCartas";
import { validarCarta, type CartaInput, type CartaPublica } from "@/lib/cartas";
import { generarRespuesta } from "@/lib/santa";
import {
  rangoLongitud,
  registrarMetrica,
  tipoDispositivo,
  type MotivoRechazo,
  type MotivoRespaldo,
} from "@/lib/metricas";
import {
  ESQUEMA_MODERACION,
  INSTRUCCIONES_MODERACION,
  mensajeModeracion,
  validarModeracion,
  type Moderacion,
  type MotivoModeracion,
} from "@/lib/moderacion";
import { santaDe, type SantaTematico } from "@/lib/postal";
import { obtenerIpCliente, verificarLimiteCompartido } from "@/lib/rateLimit";
import { INSTRUCCIONES_SANTA, limpiarRespuestaIA, mensajeCarta } from "@/lib/santaIA";
import { MAX_MODERACIONES_POR_DIA, reservarLlamadaGemini } from "@/lib/topeGemini";

/** Modelo de Gemini que escribe las respuestas de Santa. */
const MODELO_GEMINI = "gemini-3.8-flash";
/** Proyecto y ubicación de Vertex AI. */
const PROYECTO_GCP = "carta-santa-026";
const UBICACION_VERTEX = "global";
/**
 * Si Gemini tarda más que esto, Santa responde con una plantilla. Suele tardar
 * entre 4 y 12 s; el navegador espera hasta 30 s (REQUEST_TIMEOUT_MS en page.tsx).
 */
const TIEMPO_MAXIMO_GEMINI_MS = 20_000;
/**
 * La moderación corre al mismo tiempo que la respuesta y puede tardar un poco
 * más; si se pasa, la carta no se publica (la persona igual recibe su postal).
 */
const TIEMPO_MAXIMO_MODERACION_MS = 25_000;

let clienteGemini: GoogleGenAI | null = null;

/** Cliente de Vertex AI; usa las credenciales de la cuenta de servicio de Cloud Run (o las de gcloud en local). */
function obtenerClienteGemini(): GoogleGenAI {
  clienteGemini ??= new GoogleGenAI({
    vertexai: true,
    project: PROYECTO_GCP,
    location: UBICACION_VERTEX,
  });
  return clienteGemini;
}

type ResultadoGemini = { texto: string } | { respaldo: MotivoRespaldo };

/** Motivos de corte que se deben a los filtros de seguridad de Gemini. */
const MOTIVOS_BLOQUEO = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
  FinishReason.RECITATION,
]);

/**
 * Pide a Gemini la respuesta de Santa. Si se alcanzó el tope diario, falla,
 * tarda demasiado, se corta o lo bloquean los filtros de seguridad, devuelve
 * el motivo y se usa una plantilla.
 */
async function escribirConGemini(datos: CartaInput, santa: SantaTematico): Promise<ResultadoGemini> {
  if (!(await reservarLlamadaGemini())) return { respaldo: "tope_diario" };

  try {
    const resultado = await obtenerClienteGemini().models.generateContent({
      model: MODELO_GEMINI,
      contents: mensajeCarta(datos, santa),
      config: {
        systemInstruction: INSTRUCCIONES_SANTA,
        temperature: 0.9,
        // Incluye el razonamiento interno del modelo (hasta ~1300 tokens) además del texto
        // (~300): con 1024 muchas respuestas se cortaban por MAX_TOKENS.
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(TIEMPO_MAXIMO_GEMINI_MS),
      },
    });

    const motivo = resultado.candidates?.[0]?.finishReason;
    if (motivo !== FinishReason.STOP) {
      console.warn(`Gemini no terminó la respuesta (${motivo ?? "sin candidatos"}); se usa una plantilla.`);
      return { respaldo: motivo && MOTIVOS_BLOQUEO.has(motivo) ? "bloqueo" : "corte" };
    }
    const texto = limpiarRespuestaIA(resultado.text);
    return texto ? { texto } : { respaldo: "vacio" };
  } catch (err) {
    // No se registra el contenido de la carta, solo el error.
    console.error(
      "Error al generar la respuesta con Gemini; se usa una plantilla:",
      err instanceof Error ? err.message : err
    );
    // Al vencer abortSignal, el SDK lanza una DOMException "AbortError".
    const nombre = (err as { name?: unknown } | null)?.name;
    const esTiempo = nombre === "AbortError" || nombre === "TimeoutError";
    return { respaldo: esTiempo ? "tiempo" : "error" };
  }
}

type ResultadoModeracion = Moderacion | { publicable: false; motivo: "error" | "tope_diario" };

/**
 * Pregunta a Gemini si la carta se puede publicar en "Cartas recientes". Corre
 * al mismo tiempo que la respuesta de Santa. Ante cualquier falla, no se publica.
 */
async function moderarConGemini(datos: CartaInput): Promise<ResultadoModeracion> {
  if (!(await reservarLlamadaGemini(new Date(), MAX_MODERACIONES_POR_DIA, "moderacion"))) {
    return { publicable: false, motivo: "tope_diario" };
  }
  try {
    const resultado = await obtenerClienteGemini().models.generateContent({
      model: MODELO_GEMINI,
      contents: mensajeModeracion(datos),
      config: {
        systemInstruction: INSTRUCCIONES_MODERACION,
        temperature: 0,
        maxOutputTokens: 2048,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: ESQUEMA_MODERACION,
        abortSignal: AbortSignal.timeout(TIEMPO_MAXIMO_MODERACION_MS),
      },
    });
    const moderacion =
      resultado.candidates?.[0]?.finishReason === FinishReason.STOP
        ? validarModeracion(resultado.text)
        : null;
    // Si los filtros de Gemini cortan la respuesta, la carta tampoco se publica.
    return moderacion ?? { publicable: false, motivo: "error" };
  } catch (err) {
    console.error(
      "Error al moderar la carta con Gemini; no se publicará:",
      err instanceof Error ? err.message : err
    );
    return { publicable: false, motivo: "error" };
  }
}

/** Tamaño máximo del cuerpo JSON aceptado (holgado para 500 + 100 + 100 caracteres). */
const MAX_BODY_BYTES = 8 * 1024;

/** Máximo de cartas por IP dentro de la ventana de tiempo. */
const MAX_CARTAS_POR_VENTANA = 5;
const VENTANA_MS = 10 * 60 * 1000;

class CuerpoDemasiadoGrande extends Error {}

/**
 * Lee el cuerpo como texto deteniéndose en cuanto supera `maxBytes`,
 * sin cargar en memoria envíos gigantes.
 */
async function leerCuerpoLimitado(request: Request, maxBytes: number): Promise<string> {
  const declarado = Number(request.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > maxBytes) {
    throw new CuerpoDemasiadoGrande();
  }

  if (!request.body) return "";

  const reader = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new CuerpoDemasiadoGrande();
    }
    partes.push(value);
  }

  const unido = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) {
    unido.set(parte, offset);
    offset += parte.byteLength;
  }
  return new TextDecoder().decode(unido);
}

export async function POST(request: Request) {
  const dispositivo = tipoDispositivo(request.headers.get("user-agent"));
  const rechazar = (motivo: MotivoRechazo) =>
    registrarMetrica({ metrica: "carta_rechazada", motivo, dispositivo });

  const limite = await verificarLimiteCompartido(
    `carta:${obtenerIpCliente(request)}`,
    MAX_CARTAS_POR_VENTANA,
    VENTANA_MS
  );
  if (!limite.permitido) {
    rechazar("limite");
    const minutos = Math.ceil(limite.reintentarEn / 60);
    return NextResponse.json(
      {
        error: `¡Jo, jo, jo! Los elfos necesitan un respiro. Ya enviaste varias cartas; intenta de nuevo en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`,
      },
      { status: 429, headers: { "Retry-After": String(limite.reintentarEn) } }
    );
  }

  let body: unknown;

  try {
    body = JSON.parse(await leerCuerpoLimitado(request, MAX_BODY_BYTES));
  } catch (err) {
    if (err instanceof CuerpoDemasiadoGrande) {
      rechazar("tamano");
      return NextResponse.json(
        { error: "La carta es demasiado grande para el buzón." },
        { status: 413 }
      );
    }
    rechazar("json");
    return NextResponse.json(
      { error: "El cuerpo de la solicitud debe ser JSON válido." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    rechazar("json");
    return NextResponse.json(
      { error: "Datos inválidos en la solicitud." },
      { status: 400 }
    );
  }

  const validacion = validarCarta(body as Record<string, unknown>);

  if (!validacion.ok) {
    rechazar("validacion");
    return NextResponse.json(
      {
        error: "Revisa los campos marcados antes de enviar tu carta.",
        fieldErrors: validacion.errores,
      },
      { status: 400 }
    );
  }

  try {
    // La plantilla aporta los temas (Santa ilustrado y sello), el estilo de la postal
    // y el texto de respaldo si Gemini no responde.
    const plantilla = generarRespuesta(validacion.datos);
    const [gemini, moderacion] = await Promise.all([
      escribirConGemini(validacion.datos, santaDe(plantilla)),
      moderarConGemini(validacion.datos),
    ]);
    const respuesta = "texto" in gemini ? { ...plantilla, texto: gemini.texto } : plantilla;
    const registro: CartaPublica = {
      id: crypto.randomUUID(),
      nombre: validacion.datos.nombre,
      ciudad: validacion.datos.ciudad,
      respuesta: respuesta.texto,
      createdAt: new Date().toISOString(),
      temas: respuesta.temas,
      estilo: respuesta.estilo,
    };

    // Si Firestore falla, Santa responde igual: el error solo queda en los logs.
    try {
      await guardarCartaFirestore(registro.id, validacion.datos, respuesta, {
        publicable: moderacion.publicable,
        // "error" y "tope_diario" se guardan como "otro": la carta no se revisó.
        motivo: (moderacion.motivo === "error" || moderacion.motivo === "tope_diario"
          ? "otro"
          : moderacion.motivo) as MotivoModeracion,
      });
    } catch (err) {
      console.error(
        "No se pudo guardar la carta en Firestore; la respuesta de Santa se entrega igual:",
        err instanceof Error ? err.message : err
      );
      registrarMetrica({ metrica: "carta_no_guardada", dispositivo });
    }

    registrarMetrica({
      metrica: "carta_enviada",
      temas: respuesta.temas,
      tema_principal: respuesta.temas[0] ?? "ninguno",
      santa: santaDe(respuesta).variante,
      estilo: respuesta.estilo,
      ...("texto" in gemini
        ? { origen: "ia" as const }
        : { origen: "plantilla" as const, respaldo: gemini.respaldo }),
      longitud: rangoLongitud(validacion.datos.carta.length),
      publicable: moderacion.publicable,
      moderacion: moderacion.motivo,
      dispositivo,
    });

    return NextResponse.json(
      {
        respuesta: respuesta.texto,
        carta: registro,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error al procesar la carta para Santa:", err);
    rechazar("error");
    return NextResponse.json(
      {
        error:
          "Los elfos tuvieron un problema técnico en el taller. Por favor intenta de nuevo en unos segundos.",
      },
      { status: 500 }
    );
  }
}
