import { beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

// Gemini simulado: las pruebas nunca llaman a Vertex AI.
const gemini = vi.hoisted(() => ({
  generateContent: vi.fn(),
  opciones: [] as unknown[],
}));

vi.mock("@google/genai", async (importOriginal) => {
  const original = await importOriginal<typeof import("@google/genai")>();
  class GoogleGenAI {
    models = { generateContent: gemini.generateContent };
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
import { GET, POST } from "@/app/api/carta/route";
import { POST as POST_EVENTO } from "@/app/api/evento/route";
import { MAX_LLAMADAS_GEMINI_POR_DIA, llamadasGeminiHoy } from "@/lib/topeGemini";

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
function metricas(): Record<string, unknown>[] {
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
  (globalThis as { __santaCartasStore?: unknown }).__santaCartasStore = undefined;
  (globalThis as { __santaTopeGemini?: unknown }).__santaTopeGemini = undefined;
  gemini.generateContent.mockReset();
  gemini.generateContent.mockResolvedValue(respuestaGemini(TEXTO_IA));
});

describe("POST /api/carta", () => {
  const carta = {
    nombre: "Sofía Ramírez",
    ciudad: "Mérida",
    carta: "Santa, te dejaré galletas de jengibre y un vaso de leche.",
  };

  it("responde 201 con la respuesta de Gemini y la guarda en recientes", async () => {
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

    const recientes = await (await GET()).json();
    expect(recientes.cartas).toHaveLength(1);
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
    // Simula que ya se usaron todas las llamadas de hoy menos una.
    (globalThis as { __santaTopeGemini?: unknown }).__santaTopeGemini = undefined;
    await POST(solicitud("/api/carta", carta));
    const contador = (globalThis as unknown as { __santaTopeGemini: { usadas: number } })
      .__santaTopeGemini;
    contador.usadas = MAX_LLAMADAS_GEMINI_POR_DIA - 1;
    gemini.generateContent.mockClear();

    const ultima = await (await POST(solicitud("/api/carta", carta))).json();
    expect(ultima.respuesta).toBe(TEXTO_IA);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);

    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    expect((await res.json()).respuesta).not.toBe(TEXTO_IA);
    expect(gemini.generateContent).toHaveBeenCalledTimes(1);
    expect(llamadasGeminiHoy()).toBe(MAX_LLAMADAS_GEMINI_POR_DIA);
    expect(metricas().at(-1)).toMatchObject({ origen: "plantilla", respaldo: "tope_diario" });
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
