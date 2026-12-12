import { NextResponse } from "next/server";
import { validarCarta } from "@/lib/cartas";
import {
  generarRespuesta,
  guardarCarta,
  obtenerCartasRecientes,
} from "@/lib/santa";
import {
  rangoLongitud,
  registrarMetrica,
  tipoDispositivo,
  type MotivoRechazo,
} from "@/lib/metricas";
import { santaDe } from "@/lib/postal";
import { obtenerIpCliente, verificarLimite } from "@/lib/rateLimit";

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

export async function GET() {
  try {
    const cartas = obtenerCartasRecientes();
    return NextResponse.json({ cartas }, { status: 200 });
  } catch (err) {
    console.error("Error al obtener cartas recientes:", err);
    return NextResponse.json(
      { error: "No se pudieron cargar las cartas recientes en este momento." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const dispositivo = tipoDispositivo(request.headers.get("user-agent"));
  const rechazar = (motivo: MotivoRechazo) =>
    registrarMetrica({ metrica: "carta_rechazada", motivo, dispositivo });

  const limite = verificarLimite(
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
    const respuesta = generarRespuesta(validacion.datos);
    const registro = guardarCarta(validacion.datos, respuesta);

    registrarMetrica({
      metrica: "carta_enviada",
      temas: respuesta.temas,
      tema_principal: respuesta.temas[0] ?? "ninguno",
      santa: santaDe(registro).variante,
      estilo: respuesta.estilo,
      longitud: rangoLongitud(validacion.datos.carta.length),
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
