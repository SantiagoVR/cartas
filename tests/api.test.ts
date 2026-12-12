import { beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { GET, POST } from "@/app/api/carta/route";
import { POST as POST_EVENTO } from "@/app/api/evento/route";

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
  (globalThis as { __santaCartasStore?: unknown }).__santaCartasStore = undefined;
});

describe("POST /api/carta", () => {
  const carta = {
    nombre: "Sofía Ramírez",
    ciudad: "Mérida",
    carta: "Santa, te dejaré galletas de jengibre y un vaso de leche.",
  };

  it("responde 201 con la postal y la guarda en recientes", async () => {
    const res = await POST(solicitud("/api/carta", carta));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.carta).toMatchObject({ nombre: "Sofía Ramírez", ciudad: "Mérida", temas: ["comida"] });
    expect(json.respuesta).toContain("Sofía Ramírez");

    const recientes = await (await GET()).json();
    expect(recientes.cartas).toHaveLength(1);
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
      longitud: "corta",
      dispositivo: "movil",
    });
    const texto = JSON.stringify(log.mock.calls);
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
