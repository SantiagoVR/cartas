import { ThinkingLevel, type GenerateContentConfig } from "@google/genai";
import { NextResponse } from "next/server";
import { guardarCartaFirestore } from "@/lib/almacenCartas";
import { validarCarta, type CartaInput, type CartaPublica } from "@/lib/cartas";
import { conSegundoIntento, llamarGemini, type ResultadoLlamada } from "@/lib/gemini";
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
import { CONFIG_SANTA, limpiarRespuestaIA, mensajeCarta } from "@/lib/santaIA";
import { MAX_MODERACIONES_POR_DIA, reservarLlamadaGemini } from "@/lib/topeGemini";

/**
 * Tiempos de la respuesta de Santa. Gemini suele tardar 3–12 s; si a los 10 s
 * no ha respondido (o falla antes), se lanza un segundo intento en paralelo y
 * se usa el primero que llegue. Cada intento tiene su propio tiempo máximo, así
 * que en el peor caso se esperan 10 + 25 = 35 s antes de usar una plantilla.
 * El navegador espera hasta 45 s (REQUEST_TIMEOUT_MS en page.tsx).
 */
const ESPERA_SEGUNDO_INTENTO_MS = 10_000;
const TIEMPO_MAXIMO_GEMINI_MS = 25_000;
/**
 * La moderación corre al mismo tiempo que la respuesta, con su propio segundo
 * intento. Nunca hace esperar a la persona más de GRACIA_MODERACION_MS después
 * de que Santa termina: si no llega a tiempo, la carta no se publica (la
 * persona igual recibe su postal).
 */
const ESPERA_SEGUNDA_MODERACION_MS = 8_000;
const TIEMPO_MAXIMO_MODERACION_MS = 20_000;
const GRACIA_MODERACION_MS = 4_000;

const CONFIG_MODERACION: Omit<GenerateContentConfig, "abortSignal"> = {
  systemInstruction: INSTRUCCIONES_MODERACION,
  temperature: 0,
  maxOutputTokens: 2048,
  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  responseMimeType: "application/json",
  responseSchema: ESQUEMA_MODERACION,
};

type ResultadoGemini = { texto: string } | { respaldo: MotivoRespaldo };

/** Convierte una llamada a Gemini en el texto de Santa o en el motivo para usar la plantilla. */
function aResultadoSanta({ estado, respuesta }: ResultadoLlamada): ResultadoGemini {
  if (estado === "ok") {
    const texto = limpiarRespuestaIA(respuesta?.text);
    return texto ? { texto } : { respaldo: "vacio" };
  }
  if (estado === "cancelada") return { respaldo: "error" };
  return { respaldo: estado };
}

/**
 * Pide a Gemini la respuesta de Santa, con un segundo intento si tarda o falla.
 * Si se alcanzó el tope diario, o ningún intento sirve, devuelve el motivo y se
 * usa una plantilla. Un bloqueo de los filtros de seguridad no se reintenta.
 */
async function escribirConGemini(datos: CartaInput, santa: SantaTematico): Promise<ResultadoGemini> {
  if (!(await reservarLlamadaGemini())) return { respaldo: "tope_diario" };
  const contents = mensajeCarta(datos, santa);

  return conSegundoIntento({
    lanzar: async (intento, cancelar) =>
      aResultadoSanta(
        await llamarGemini({
          uso: "cartas",
          intento,
          contents,
          config: CONFIG_SANTA,
          tiempoMaximoMs: TIEMPO_MAXIMO_GEMINI_MS,
          cancelar,
        })
      ),
    esUtil: (r) => "texto" in r || r.respaldo === "bloqueo",
    esperaSegundoMs: ESPERA_SEGUNDO_INTENTO_MS,
    puedeReintentar: () => reservarLlamadaGemini(),
  });
}

type ResultadoModeracion =
  | Moderacion
  | { publicable: false; motivo: "error" | "tope_diario" | "tiempo" };

/**
 * Pregunta a Gemini si la carta se puede publicar en "Cartas recientes", con un
 * segundo intento si tarda o falla. Ante cualquier falla, no se publica.
 */
async function moderarConGemini(datos: CartaInput, cancelar: AbortSignal): Promise<ResultadoModeracion> {
  const reservar = () => reservarLlamadaGemini(new Date(), MAX_MODERACIONES_POR_DIA, "moderacion");
  if (!(await reservar())) return { publicable: false, motivo: "tope_diario" };
  const contents = mensajeModeracion(datos);

  const resultado = await conSegundoIntento<Moderacion | null>({
    lanzar: async (intento, cancelarIntento) => {
      const { estado, respuesta } = await llamarGemini({
        uso: "moderacion",
        intento,
        contents,
        config: CONFIG_MODERACION,
        tiempoMaximoMs: TIEMPO_MAXIMO_MODERACION_MS,
        cancelar: AbortSignal.any([cancelar, cancelarIntento]),
      });
      // Si los filtros de Gemini cortan la respuesta, la carta tampoco se publica.
      return estado === "ok" ? validarModeracion(respuesta?.text) : null;
    },
    esUtil: (m) => m !== null,
    esperaSegundoMs: ESPERA_SEGUNDA_MODERACION_MS,
    puedeReintentar: async () => !cancelar.aborted && (await reservar()),
  }).catch(() => null);

  return resultado ?? { publicable: false, motivo: "error" };
}

/**
 * Espera la moderación como mucho `graciaMs` más; si no llega, la cancela y la
 * carta no se publica (motivo "tiempo").
 */
async function esperarModeracion(
  moderacion: Promise<ResultadoModeracion>,
  control: AbortController,
  graciaMs: number
): Promise<ResultadoModeracion> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<ResultadoModeracion>((resolver) => {
    temporizador = setTimeout(() => {
      control.abort();
      resolver({ publicable: false, motivo: "tiempo" });
    }, graciaMs);
  });
  try {
    return await Promise.race([moderacion, plazo]);
  } finally {
    clearTimeout(temporizador);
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
    const controlModeracion = new AbortController();
    const moderando = moderarConGemini(validacion.datos, controlModeracion.signal);
    const gemini = await escribirConGemini(validacion.datos, santaDe(plantilla));
    // Santa ya respondió: la moderación tiene unos segundos más, y si no, no se publica.
    const moderacion = await esperarModeracion(moderando, controlModeracion, GRACIA_MODERACION_MS);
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
        // "error", "tope_diario" y "tiempo" se guardan como "otro": la carta no se revisó.
        motivo: (moderacion.motivo === "error" ||
        moderacion.motivo === "tope_diario" ||
        moderacion.motivo === "tiempo"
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
