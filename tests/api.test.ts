import { beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

// Gemini simulado: las pruebas nunca llaman a Vertex AI.
// La moderación (antes de publicar) va a su propio simulacro, `moderar`.
const gemini = vi.hoisted(() => ({
  generateContent: vi.fn(),
  moderar: vi.fn(),
  opciones: [] as unknown[],
}));

vi.mock("@google/genai", async (importOriginal) => {
  const original = await importOriginal<typeof import("@google/genai")>();
  class GoogleGenAI {
    models = {
      generateContent: (peticion: { config?: { systemInstruction?: string } }) =>
        peticion.config?.systemInstruction?.startsWith("Revisas cartas")
          ? gemini.moderar(peticion)
          : gemini.generateContent(peticion),
    };
    constructor(opciones: unknown) {
      gemini.opciones.push(opciones);
    }
  }
  return { ...original, GoogleGenAI };
});

const TEXTO_IA =
  "¡Jo, jo, jo, Sofía Ramírez! Qué alegría recibir tu carta desde Mérida. Las galletas de jengibre son mis favoritas.\n\nRodolfo ya está practicando para llegar a tu casa.";

function respuestaGemini(texto: string, finishReason = "STOP") {
  return { text: texto, candidates: [{ finishReason }] };
}
// Firestore simulado: las pruebas nunca tocan la base de datos real.
// Las cartas usan los espías `set` y `get`; los contadores, un almacén en memoria
// con transacciones (`transaccion` se puede hacer fallar).
const firestore = vi.hoisted(() => ({
  opciones: [] as unknown[],
  documentos: [] as { coleccion: string; id: string }[],
  consultas: [] as { coleccion: string; orden?: unknown[]; limite?: number; campos?: string[] }[],
  set: vi.fn(),
  get: vi.fn(),
  contadores: new Map<string, Record<string, unknown>>(),
  transaccion: vi.fn(),
}));

vi.mock("@google-cloud/firestore", async (importOriginal) => {
  const original = await importOriginal<typeof import("@google-cloud/firestore")>();
  class Firestore {
    constructor(opciones: unknown) {
      firestore.opciones.push(opciones);
    }
    runTransaction(fn: (tx: unknown) => Promise<unknown>) {
      return firestore.transaccion(fn);
    }
    collection(coleccion: string) {
      const consulta: (typeof firestore.consultas)[number] = { coleccion };
      const referencia = {
        doc: (id: string) => {
          if (coleccion === "contadores") return { id };
          firestore.documentos.push({ coleccion, id });
          return { set: firestore.set };
        },
        orderBy: (...orden: unknown[]) => ((consulta.orden = orden), referencia),
        limit: (limite: number) => ((consulta.limite = limite), referencia),
        select: (...campos: string[]) => ((consulta.campos = campos), referencia),
        get: () => {
          firestore.consultas.push(consulta);
          return firestore.get();
        },
      };
      return referencia;
    }
  }
  return { ...original, Firestore };
});

import { FieldValue, Timestamp } from "@google-cloud/firestore";
import { POST } from "@/app/api/carta/route";
import { GET as GET_CARTAS, dynamic } from "@/app/api/cartas/route";
import { POST as POST_EVENTO } from "@/app/api/evento/route";
import { POST as POST_ORTOGRAFIA } from "@/app/api/ortografia/route";
import {
  VIGENCIA_CACHE_CARTAS_MS,
  obtenerCartasRecientesEnCache,
  vaciarCacheCartas,
} from "@/lib/almacenCartas";
import {
  MAX_LLAMADAS_GEMINI_POR_DIA,
  MAX_REVISIONES_ORTOGRAFIA_POR_DIA,
  idTopeDiario,
} from "@/lib/topeGemini";

/** Transacción simulada sobre el almacén de contadores. */
async function transaccionEnMemoria(fn: (tx: unknown) => Promise<unknown>) {
  return fn({
    get: async (ref: { id: string }) => ({ data: () => firestore.contadores.get(ref.id) }),
    set: (ref: { id: string }, datos: Record<string, unknown>) => firestore.contadores.set(ref.id, datos),
  });
}

const valorContador = (id: string) => Number(firestore.contadores.get(id)?.valor ?? 0);
const MODERACION_APTA = { text: JSON.stringify({ publicable: true, motivo: "apta" }), candidates: [{ finishReason: "STOP" }] };

const MOVIL =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

let ip = 0;
let log: MockInstance;

/** Cada prueba usa una IP distinta para no chocar con el límite de envíos. */
function solicitud(url: string, body: unknown, opciones: { ip?: string; crudo?: boolean } = {}) {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": MOVIL,
      "x-forwarded-for": opciones.ip ?? `10.0.0.${++ip}`,
    },
    body: opciones.crudo ? (body as string) : JSON.stringify(body),
  });
}

/** Métricas escritas durante la prueba. */
/** Métricas registradas, sin las de cada llamada a Gemini (ver llamadasGemini). */
function metricas(): Record<string, unknown>[] {
  return todasLasMetricas().filter((m) => m.metrica !== "gemini_llamada");
}

/** Métricas `gemini_llamada` (latencia de cada llamada a Gemini). */
function llamadasGemini(): Record<string, unknown>[] {
  return todasLasMetricas().filter((m) => m.metrica === "gemini_llamada");
}

function todasLasMetricas(): Record<string, unknown>[] {
  return log.mock.calls
    .map((c: unknown[]) => {
      try {
        return JSON.parse(String(c[0]));
      } catch {
        return null;
      }
    })
    .filter((m: Record<string, unknown> | null) => m && typeof m.metrica === "string");
}

beforeEach(() => {
  log = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});

  (globalThis as { __santaTopeGemini?: unknown }).__santaTopeGemini = undefined;
  (globalThis as { __santaTopeOrtografia?: unknown }).__santaTopeOrtografia = undefined;
  (globalThis as { __santaTopeModeracion?: unknown }).__santaTopeModeracion = undefined;
  (globalThis as { __santaRateLimit?: unknown }).__santaRateLimit = undefined;
  gemini.generateContent.mockReset();
  gemini.generateContent.mockResolvedValue(respuestaGemini(TEXTO_IA));
  gemini.moderar.mockReset();
  gemini.moderar.mockResolvedValue(MODERACION_APTA);
  firestore.contadores.clear();
  vaciarCacheCartas();
  firestore.transaccion.mockReset();
  firestore.transaccion.mockImplementation(transaccionEnMemoria);
  firestore.documentos.length = 0;
  firestore.consultas.length = 0;
  firestore.set.mockReset();
  firestore.set.mockResolvedValue(undefined);
  firestore.get.mockReset();
  firestore.get.mockResolvedValue({ docs: [] });
});

describe("POST /api/carta", () => {
  const carta = {
    nombre: "Sofía Ramírez",
    ciudad: "Mérida",
    carta: "Santa, te dejaré galletas de jengibre y un vaso de leche.",
  };

  it("responde 201 con la respuesta de Gemini y la guarda en Firestore", async () => {
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.respuesta).toBe(TEXTO_IA);
    expect(json.carta).toMatchObject({
      nombre: "Sofía Ramírez",
      ciudad: "Mérida",
      temas: ["comida"],
      respuesta: TEXTO_IA,
    });
    expect(json.carta).not.toHaveProperty("carta");

    expect(firestore.opciones[0]).toEqual({ projectId: "carta-santa-026", databaseId: "cartas" });
    expect(firestore.documentos).toEqual([{ coleccion: "cartas", id: json.carta.id }]);
    const [guardado] = firestore.set.mock.calls[0];
    expect(guardado).toMatchObject({
      nombre: "Sofía Ramírez",
      ciudad: "Mérida",
      carta: carta.carta,
      respuesta: TEXTO_IA,
      temas: ["comida"],
      estilo: json.carta.estilo,
      publicable: true,
      moderacion: "apta",
    });
    expect(guardado.createdAt.isEqual(FieldValue.serverTimestamp())).toBe(true);
    const diasHastaBorrar = (guardado.expiraEn.toMillis() - Date.now()) / 86_400_000;
    expect(diasHastaBorrar).toBeGreaterThan(9.99);
    expect(diasHastaBorrar).toBeLessThanOrEqual(10);
  });

  it("revisa la carta con Gemini antes de publicarla, al mismo tiempo que Santa responde", async () => {
    await POST(solicitud("/api/carta", carta));
    expect(gemini.moderar).toHaveBeenCalledTimes(1);
    const [peticion] = gemini.moderar.mock.calls[0];
    expect(peticion.contents).toContain("<nombre>Sofía Ramírez</nombre>");
    expect(peticion.contents).toContain(`<carta>\n${carta.carta}\n</carta>`);
    expect(peticion.config.responseMimeType).toBe("application/json");
    expect(peticion.config.temperature).toBe(0);
  });

  it.each([
    ["no apta", { text: JSON.stringify({ publicable: false, motivo: "tema_sensible" }), candidates: [{ finishReason: "STOP" }] }, "tema_sensible", "tema_sensible"],
    ["respuesta inválida", { text: "no es json", candidates: [{ finishReason: "STOP" }] }, "otro", "error"],
    ["cortada por los filtros", { text: "", candidates: [{ finishReason: "SAFETY" }] }, "otro", "error"],
  ])("no se publica si la moderación es %s", async (_caso, respuesta, guardado, metrica) => {
    gemini.moderar.mockResolvedValue(respuesta);
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    expect((await res.json()).respuesta).toBe(TEXTO_IA);
    expect(firestore.set.mock.calls[0][0]).toMatchObject({ publicable: false, moderacion: guardado });
    expect(metricas().at(-1)).toMatchObject({ publicable: false, moderacion: metrica });
  });

  it("si la moderación falla, Santa responde igual y la carta no se publica", async () => {
    gemini.moderar.mockRejectedValue(new Error("503 UNAVAILABLE"));
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    expect((await res.json()).respuesta).toBe(TEXTO_IA);
    expect(firestore.set.mock.calls[0][0]).toMatchObject({ publicable: false });
    expect(metricas().at(-1)).toMatchObject({ publicable: false, moderacion: "error" });
  });

  it("si Firestore falla, Santa responde igual y el error queda en los logs", async () => {
    firestore.set.mockRejectedValue(new Error("7 PERMISSION_DENIED"));
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    expect((await res.json()).respuesta).toBe(TEXTO_IA);

    const errores = (console.error as unknown as MockInstance).mock.calls;
    expect(errores).toHaveLength(1);
    expect(String(errores[0][0])).toMatch(/Firestore/);
    expect(errores[0][1]).toBe("7 PERMISSION_DENIED");
    expect(JSON.stringify(errores)).not.toContain("Sofía");
    expect(metricas().map((m) => m.metrica)).toEqual(["carta_no_guardada", "carta_enviada"]);
  });

  it("si Firestore no contesta en 5 s, Santa responde igual", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      firestore.set.mockReturnValue(new Promise(() => {}));
      const pendiente = POST(solicitud("/api/carta", carta));
      await vi.advanceTimersByTimeAsync(5_000);
      const res = await pendiente;
      expect(res.status).toBe(201);
      expect((await res.json()).respuesta).toBe(TEXTO_IA);
      expect(metricas()[0]).toMatchObject({ metrica: "carta_no_guardada" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("llama a Gemini con Vertex AI, el modelo y la carta delimitada", async () => {
    await POST(solicitud("/api/carta", carta));
    expect(gemini.opciones.at(-1)).toEqual({
      vertexai: true,
      project: "carta-santa-026",
      location: "global",
    });
    const [peticion] = gemini.generateContent.mock.calls[0];
    expect(peticion.model).toBe("gemini-3.8-flash");
    expect(peticion.contents).toContain("<nombre>Sofía Ramírez</nombre>");
    expect(peticion.contents).toContain("<ciudad>Mérida</ciudad>");
    expect(peticion.contents).toContain(carta.carta);
    expect(peticion.contents).toContain("<santa_de_la_postal>Chef Santa:");
    expect(peticion.contents).toMatch(/<inicio>Empieza .+<\/inicio>/);
    expect(peticion.config.systemInstruction).toMatch(/Santa Claus/);
    expect(peticion.config.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it("si Gemini falla, Santa responde con una plantilla", async () => {
    gemini.generateContent.mockRejectedValue(new Error("503 UNAVAILABLE"));
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.respuesta).toContain("Sofía Ramírez");
    expect(json.respuesta).toContain("Mérida");
    expect(json.respuesta).not.toBe(TEXTO_IA);
    expect(metricas()[0]).toMatchObject({
      metrica: "carta_enviada",
      origen: "plantilla",
      respaldo: "error",
    });
  });

  it("si el primer intento de Gemini falla, el segundo responde y la postal es de Gemini", async () => {
    gemini.generateContent
      .mockRejectedValueOnce(new Error("503 UNAVAILABLE"))
      .mockResolvedValueOnce(respuestaGemini(TEXTO_IA));
    const json = await (await POST(solicitud("/api/carta", carta))).json();
    expect(json.respuesta).toBe(TEXTO_IA);
    expect(gemini.generateContent).toHaveBeenCalledTimes(2);
    expect(metricas()[0]).toMatchObject({ metrica: "carta_enviada", origen: "ia" });
    const santa = llamadasGemini().filter((m) => m.uso === "cartas");
    expect(santa.map((m) => [m.intento, m.estado])).toEqual([
      [1, "error"],
      [2, "ok"],
    ]);
  });

  it("registra la latencia de cada llamada a Gemini, sin datos de la carta", async () => {
    await POST(solicitud("/api/carta", carta));
    const llamadas = llamadasGemini();
    expect(llamadas.map((m) => m.uso).sort()).toEqual(["cartas", "moderacion"]);
    for (const m of llamadas) {
      expect(Object.keys(m).sort()).toEqual(
        ["estado", "intento", "message", "metrica", "ms", "severity", "ubicacion", "uso"].sort()
      );
      expect(m).toMatchObject({ intento: 1, estado: "ok", ubicacion: "global" });
      expect(typeof m.ms).toBe("number");
    }
  });

  it("un bloqueo de los filtros de seguridad no se reintenta", async () => {
    gemini.generateContent.mockResolvedValue(respuestaGemini(TEXTO_IA, "SAFETY"));
    await POST(solicitud("/api/carta", carta));
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);
  });

  it(
    "si la moderación no termina, Santa responde a los pocos segundos y la carta no se publica",
    async () => {
      gemini.moderar.mockImplementation(
        (peticion: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_, rechazar) =>
            peticion.config.abortSignal.addEventListener("abort", () =>
              rechazar(new DOMException("This operation was aborted", "AbortError"))
            )
          )
      );
      const inicio = Date.now();
      const res = await POST(solicitud("/api/carta", carta));
      expect(Date.now() - inicio).toBeLessThan(6000);
      expect((await res.json()).respuesta).toBe(TEXTO_IA);
      expect(firestore.set.mock.calls[0][0]).toMatchObject({ publicable: false, moderacion: "otro" });
      expect(metricas().at(-1)).toMatchObject({ publicable: false, moderacion: "tiempo" });
      expect(llamadasGemini().find((m) => m.uso === "moderacion")).toMatchObject({ estado: "cancelada" });
    },
    10_000
  );

  it("si Gemini tarda demasiado, el motivo es «tiempo»", async () => {
    gemini.generateContent.mockRejectedValue(
      new DOMException("This operation was aborted", "AbortError")
    );
    await POST(solicitud("/api/carta", carta));
    expect(metricas()[0]).toMatchObject({ origen: "plantilla", respaldo: "tiempo" });
  });

  it.each([
    ["SAFETY", "bloqueo"],
    ["PROHIBITED_CONTENT", "bloqueo"],
    ["MAX_TOKENS", "corte"],
    ["OTHER", "corte"],
  ])("si Gemini termina por %s, usa una plantilla (motivo «%s»)", async (finishReason, motivo) => {
    gemini.generateContent.mockResolvedValue(respuestaGemini(TEXTO_IA, finishReason));
    const json = await (await POST(solicitud("/api/carta", carta))).json();
    expect(json.respuesta).not.toBe(TEXTO_IA);
    expect(metricas()[0]).toMatchObject({ origen: "plantilla", respaldo: motivo });
  });

  it("si Gemini devuelve texto vacío, usa una plantilla (motivo «vacio»)", async () => {
    gemini.generateContent.mockResolvedValue(respuestaGemini(""));
    const json = await (await POST(solicitud("/api/carta", carta))).json();
    expect(json.respuesta).toContain("Sofía Ramírez");
    expect(metricas()[0]).toMatchObject({ origen: "plantilla", respaldo: "vacio" });
  });

  it("al llegar al tope diario deja de llamar a Gemini y usa plantillas", async () => {
    // Simula que ya se usaron todas las llamadas de hoy menos una (contador en Firestore).
    firestore.contadores.set(idTopeDiario("cartas"), { valor: MAX_LLAMADAS_GEMINI_POR_DIA - 1 });

    const ultima = await (await POST(solicitud("/api/carta", carta))).json();
    expect(ultima.respuesta).toBe(TEXTO_IA);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);

    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    expect((await res.json()).respuesta).not.toBe(TEXTO_IA);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);
    expect(valorContador(idTopeDiario("cartas"))).toBe(MAX_LLAMADAS_GEMINI_POR_DIA + 1);
    expect(metricas().at(-1)).toMatchObject({ origen: "plantilla", respaldo: "tope_diario" });
  });

  it("si los contadores de Firestore fallan, usa los de la instancia y Santa responde igual", async () => {
    firestore.transaccion.mockRejectedValue(new Error("14 UNAVAILABLE"));
    const mismaIp = "198.51.100.7";
    for (let i = 0; i < 5; i++) {
      const res = await POST(solicitud("/api/carta", carta, { ip: mismaIp }));
      expect(res.status).toBe(201);
      expect((await res.json()).respuesta).toBe(TEXTO_IA);
    }
    expect((await POST(solicitud("/api/carta", carta, { ip: mismaIp }))).status).toBe(429);
    const errores = JSON.stringify((console.error as unknown as MockInstance).mock.calls);
    expect(errores).toMatch(/se usa el de la instancia/);
  });

  it("el límite por IP se guarda en Firestore sin la IP", async () => {
    await POST(solicitud("/api/carta", carta, { ip: "203.0.113.50" }));
    const ids = [...firestore.contadores.keys()];
    expect(ids.some((id) => id.startsWith("limite_"))).toBe(true);
    expect(ids.join()).not.toContain("203.0.113.50");
    const limite = [...firestore.contadores.entries()].find(([id]) => id.startsWith("limite_"))![1];
    expect(limite.valor).toBe(1);
    expect(limite.expiraEn).toBeInstanceOf(Timestamp);
  });

  it("la métrica de una respuesta de Gemini no lleva motivo de respaldo", async () => {
    await POST(solicitud("/api/carta", carta));
    expect(metricas()[0]).toMatchObject({ origen: "ia" });
    expect(metricas()[0]).not.toHaveProperty("respaldo");
  });

  it("no llama a Gemini si la carta no es válida", async () => {
    await POST(solicitud("/api/carta", { nombre: "", ciudad: "", carta: "" }));
    expect(gemini.generateContent).not.toHaveBeenCalled();
  });

  it("registra una métrica anónima, sin nombre, ciudad ni texto", async () => {
    await POST(solicitud("/api/carta", carta, { ip: "203.0.113.9" }));
    const [m] = metricas();
    expect(m).toEqual({
      severity: "INFO",
      message: "metrica carta_enviada",
      metrica: "carta_enviada",
      temas: ["comida"],
      tema_principal: "comida",
      santa: "chef",
      estilo: expect.any(Number),
      origen: "ia",
      longitud: "corta",
      publicable: true,
      moderacion: "apta",
      dispositivo: "movil",
    });
    const texto = JSON.stringify([log.mock.calls, (console.error as unknown as MockInstance).mock.calls]);
    for (const dato of ["Sofía", "Mérida", "galletas", "203.0.113.9"]) {
      expect(texto).not.toContain(dato);
    }
  });

  it("400 con errores por campo si faltan datos", async () => {
    const res = await POST(solicitud("/api/carta", { nombre: "", ciudad: "X", carta: "" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(Object.keys(json.fieldErrors).sort()).toEqual(["carta", "nombre"]);
    expect(metricas()[0]).toMatchObject({ metrica: "carta_rechazada", motivo: "validacion" });
  });

  it("400 si el cuerpo no es JSON o no es un objeto", async () => {
    expect((await POST(solicitud("/api/carta", "{no es json", { crudo: true }))).status).toBe(400);
    expect((await POST(solicitud("/api/carta", [1, 2]))).status).toBe(400);
    expect(metricas().map((m) => m.motivo)).toEqual(["json", "json"]);
  });

  it("413 si el cuerpo es demasiado grande", async () => {
    const res = await POST(solicitud("/api/carta", { ...carta, carta: "a".repeat(10_000) }));
    expect(res.status).toBe(413);
    expect(metricas()[0]).toMatchObject({ motivo: "tamano" });
  });

  it("429 a partir de la sexta carta de la misma IP", async () => {
    const mismaIp = "198.51.100.1";
    for (let i = 0; i < 5; i++) {
      expect((await POST(solicitud("/api/carta", carta, { ip: mismaIp }))).status).toBe(201);
    }
    const res = await POST(solicitud("/api/carta", carta, { ip: mismaIp }));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(metricas().at(-1)).toMatchObject({ metrica: "carta_rechazada", motivo: "limite" });
  });
});

describe("GET /api/cartas", () => {
  const ahora = Date.now();
  const documento = (id: string, minutosAtras: number, extra: Record<string, unknown> = {}) => ({
    id,
    data: () => ({
      nombre: "Leo",
      ciudad: "Puebla",
      respuesta: "¡Hola, Leo!",
      createdAt: Timestamp.fromMillis(ahora - minutosAtras * 60_000),
      expiraEn: Timestamp.fromMillis(ahora - minutosAtras * 60_000 + 10 * 86_400_000),
      temas: ["mascotas"],
      estilo: 2,
      publicable: true,
      ...extra,
    }),
  });

  it("se genera en cada petición", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("lee las más recientes por createdAt descendente, sin el texto de la carta", async () => {
    await GET_CARTAS();
    expect(firestore.consultas).toEqual([
      {
        coleccion: "cartas",
        orden: ["createdAt", "desc"],
        limite: 100,
        campos: ["nombre", "ciudad", "respuesta", "createdAt", "temas", "estilo", "publicable", "expiraEn"],
      },
    ]);
  });

  it("devuelve solo campos públicos, con el nombre de pila y sin apellidos en la respuesta", async () => {
    firestore.get.mockResolvedValue({
      docs: [
        documento("b", 5, {
          nombre: "Ana Sofía Pérez",
          respuesta: "¡Querida Ana Sofía Pérez! Qué alegría.",
          carta: "secreto",
        }),
        documento("a", 60),
      ],
    });
    const res = await GET_CARTAS();
    expect(res.status).toBe(200);
    const { cartas } = await res.json();
    expect(cartas).toEqual([
      {
        id: "b",
        nombre: "Ana",
        ciudad: "Puebla",
        respuesta: "¡Querida Ana! Qué alegría.",
        createdAt: new Date(ahora - 5 * 60_000).toISOString(),
        temas: ["mascotas"],
        estilo: 2,
      },
      expect.objectContaining({ id: "a", nombre: "Leo" }),
    ]);
    expect(JSON.stringify(cartas)).not.toMatch(/secreto|Pérez|Sofía/);
  });

  it("no muestra las no publicables, las sin moderar ni las vencidas", async () => {
    firestore.get.mockResolvedValue({
      docs: [
        documento("no-apta", 1, { publicable: false }),
        documento("antigua-sin-moderar", 2, { publicable: undefined }),
        documento("vencida", 3, { expiraEn: Timestamp.fromMillis(ahora - 1000) }),
        documento("sin-expiracion-vieja", 4, {
          expiraEn: undefined,
          createdAt: Timestamp.fromMillis(ahora - 11 * 86_400_000),
        }),
        documento("ok", 5),
      ],
    });
    const { cartas } = await (await GET_CARTAS()).json();
    expect(cartas.map((c: { id: string }) => c.id)).toEqual(["ok"]);
  });

  it("muestra como máximo 20", async () => {
    firestore.get.mockResolvedValue({ docs: Array.from({ length: 30 }, (_, i) => documento(`c${i}`, i)) });
    const { cartas } = await (await GET_CARTAS()).json();
    expect(cartas).toHaveLength(20);
    expect(cartas[0].id).toBe("c0");
  });

  it("tolera documentos con datos raros", async () => {
    firestore.get.mockResolvedValue({
      docs: [documento("x", 1, { temas: "no", estilo: 99, nombre: 5 })],
    });
    const { cartas } = await (await GET_CARTAS()).json();
    expect(cartas[0]).toMatchObject({ nombre: "", temas: [], estilo: 0 });
  });

  it("reutiliza la lista 30 s en memoria y luego vuelve a consultar Firestore", async () => {
    firestore.get.mockResolvedValue({ docs: [documento("a", 1)] });
    const t0 = Date.now();
    await obtenerCartasRecientesEnCache(t0);
    await obtenerCartasRecientesEnCache(t0 + VIGENCIA_CACHE_CARTAS_MS - 1000);
    expect(firestore.get).toHaveBeenCalledTimes(1);
    await obtenerCartasRecientesEnCache(t0 + VIGENCIA_CACHE_CARTAS_MS + 1000);
    expect(firestore.get).toHaveBeenCalledTimes(2);
  });

  it("varias peticiones a la vez comparten una sola consulta", async () => {
    firestore.get.mockResolvedValue({ docs: [documento("a", 1)] });
    const respuestas = await Promise.all([GET_CARTAS(), GET_CARTAS(), GET_CARTAS()]);
    expect(respuestas.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(firestore.get).toHaveBeenCalledTimes(1);
  });

  it("no guarda los errores: la siguiente petición vuelve a intentar", async () => {
    firestore.get.mockRejectedValueOnce(new Error("14 UNAVAILABLE"));
    firestore.get.mockResolvedValueOnce({ docs: [documento("a", 1)] });
    expect((await GET_CARTAS()).status).toBe(500);
    expect((await GET_CARTAS()).status).toBe(200);
  });

  it("al publicar una carta se descarta la copia, para que aparezca de inmediato", async () => {
    firestore.get.mockResolvedValue({ docs: [documento("a", 1)] });
    await GET_CARTAS();
    await POST(solicitud("/api/carta", { nombre: "Ana", ciudad: "Toluca", carta: "Querido Santa, quiero un tren." }));
    await GET_CARTAS();
    expect(firestore.get).toHaveBeenCalledTimes(2);
  });

  it("una carta que no se publica no descarta la copia", async () => {
    gemini.moderar.mockResolvedValue({
      text: JSON.stringify({ publicable: false, motivo: "spam" }),
      candidates: [{ finishReason: "STOP" }],
    });
    firestore.get.mockResolvedValue({ docs: [documento("a", 1)] });
    await GET_CARTAS();
    await POST(solicitud("/api/carta", { nombre: "Ana", ciudad: "Toluca", carta: "Querido Santa, quiero un tren." }));
    await GET_CARTAS();
    expect(firestore.get).toHaveBeenCalledTimes(1);
  });

  it("500 con mensaje amable si Firestore falla", async () => {
    firestore.get.mockRejectedValue(new Error("14 UNAVAILABLE"));
    const res = await GET_CARTAS();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/cartas recientes/);
    expect(console.error).toHaveBeenCalled();
  });
});

describe("POST /api/ortografia", () => {
  const carta = "querido santa me porte bien";
  const corregida = "Querido Santa, me porté bien.";
  const revision = (datos: unknown, finishReason = "STOP") =>
    respuestaGemini(JSON.stringify(datos), finishReason);

  it("devuelve la carta corregida y los cambios", async () => {
    const cambios = [{ original: "porte", correccion: "porté", motivo: "lleva acento" }];
    gemini.generateContent.mockResolvedValue(revision({ espanol: true, corregida, cambios }));
    const res = await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ espanol: true, corregida, cambios });

    const [peticion] = gemini.generateContent.mock.calls[0];
    expect(peticion.model).toBe("gemini-3.8-flash");
    expect(peticion.contents).toContain(`<carta>\n${carta}\n</carta>`);
    expect(peticion.config.responseMimeType).toBe("application/json");
    expect(peticion.config.temperature).toBe(0);
    expect(metricas()[0]).toEqual({
      severity: "INFO",
      message: "metrica ortografia_revisada",
      metrica: "ortografia_revisada",
      resultado: "con_cambios",
      dispositivo: "movil",
    });
  });

  it("avisa cuando la carta no está en español", async () => {
    gemini.generateContent.mockResolvedValue(revision({ espanol: false, corregida: "", cambios: [] }));
    const res = await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta: "Dear Santa, I want a bike" }));
    expect(await res.json()).toEqual({ espanol: false });
    expect(metricas()[0]).toMatchObject({ resultado: "no_espanol" });
  });

  it("503 si Gemini falla, se corta o reescribe la carta", async () => {
    gemini.generateContent.mockRejectedValueOnce(new Error("503 UNAVAILABLE"));
    gemini.generateContent.mockResolvedValueOnce(revision({ espanol: true, corregida, cambios: [] }, "MAX_TOKENS"));
    gemini.generateContent.mockResolvedValueOnce(
      revision({ espanol: true, corregida: "Estimado Papá Noel: fui un niño ejemplar todo el año.", cambios: [] })
    );
    for (let i = 0; i < 3; i++) {
      const res = await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta }));
      expect(res.status).toBe(503);
      expect((await res.json()).error).toMatch(/no está disponible/);
    }
    expect(metricas().map((m) => m.resultado)).toEqual(["error", "invalida", "invalida"]);
  });

  it("400 sin carta o con una carta demasiado larga, sin llamar a Gemini", async () => {
    expect((await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta: "  " }))).status).toBe(400);
    expect((await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta: "a".repeat(501) }))).status).toBe(400);
    expect((await POST_ORTOGRAFIA(solicitud("/api/ortografia", "{", { crudo: true }))).status).toBe(400);
    expect(gemini.generateContent).not.toHaveBeenCalled();
  });

  it("tiene su propio tope diario, aparte del de las cartas", async () => {
    gemini.generateContent.mockResolvedValue(revision({ espanol: true, corregida, cambios: [] }));
    firestore.contadores.set(idTopeDiario("ortografia"), { valor: MAX_REVISIONES_ORTOGRAFIA_POR_DIA });
    const res = await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta }));
    expect(res.status).toBe(503);
    expect(gemini.generateContent).not.toHaveBeenCalled();
    expect(valorContador(idTopeDiario("cartas"))).toBe(0);
    expect(metricas()[0]).toMatchObject({ resultado: "tope_diario" });
  });

  it("429 a partir de la revisión 11 de la misma IP", async () => {
    gemini.generateContent.mockResolvedValue(revision({ espanol: true, corregida, cambios: [] }));
    const mismaIp = "198.51.100.3";
    for (let i = 0; i < 10; i++) {
      expect((await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta }, { ip: mismaIp }))).status).toBe(200);
    }
    expect((await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta }, { ip: mismaIp }))).status).toBe(429);
  });

  it("no registra el texto de la carta en los logs", async () => {
    gemini.generateContent.mockRejectedValue(new Error("fallo"));
    await POST_ORTOGRAFIA(solicitud("/api/ortografia", { carta: "Santa, soy Ximena de Oaxaca" }));
    const texto = JSON.stringify([log.mock.calls, (console.error as unknown as MockInstance).mock.calls]);
    expect(texto).not.toContain("Ximena");
    expect(texto).not.toContain("Oaxaca");
  });
});

describe("POST /api/evento", () => {
  it("204 y métrica para un evento válido", async () => {
    const res = await POST_EVENTO(solicitud("/api/evento", { evento: "postal_compartida" }));
    expect(res.status).toBe(204);
    expect(metricas()[0]).toMatchObject({ metrica: "postal_compartida", dispositivo: "movil" });
  });

  it("registra la sugerencia usada por su etiqueta", async () => {
    await POST_EVENTO(solicitud("/api/evento", { evento: "sugerencia_usada", sugerencia: 0 }));
    expect(metricas()[0]).toMatchObject({
      metrica: "sugerencia_usada",
      sugerencia: "Que alguien se recupere",
    });
  });

  it("400 sin registrar nada para eventos desconocidos o JSON inválido", async () => {
    expect((await POST_EVENTO(solicitud("/api/evento", { evento: "hackeo" }))).status).toBe(400);
    expect((await POST_EVENTO(solicitud("/api/evento", "{", { crudo: true }))).status).toBe(400);
    expect(metricas()).toHaveLength(0);
  });

  it("413 si el cuerpo es demasiado grande", async () => {
    const res = await POST_EVENTO(
      solicitud("/api/evento", { evento: "postal_compartida", relleno: "x".repeat(1000) })
    );
    expect(res.status).toBe(413);
  });

  it("429 si una IP manda demasiados eventos", async () => {
    const mismaIp = "198.51.100.2";
    for (let i = 0; i < 60; i++) {
      await POST_EVENTO(solicitud("/api/evento", { evento: "postal_descargada" }, { ip: mismaIp }));
    }
    const res = await POST_EVENTO(
      solicitud("/api/evento", { evento: "postal_descargada" }, { ip: mismaIp })
    );
    expect(res.status).toBe(429);
  });
});
