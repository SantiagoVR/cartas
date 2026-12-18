import { describe, expect, it, vi } from "vitest";
import { etiquetaSinEmoji, validarEvento } from "@/lib/eventos";
import { rangoLongitud, registrarMetrica, tipoDispositivo } from "@/lib/metricas";
import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";
import { resumirMetricas } from "../scripts/resumenMetricas.mjs";

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/604.1",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0",
  bot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
};

describe("tipoDispositivo", () => {
  it.each([
    ["iphone", "movil"],
    ["android", "movil"],
    ["androidTablet", "tableta"],
    ["ipad", "tableta"],
    ["windows", "escritorio"],
    ["bot", "bot"],
  ] as const)("%s → %s", (clave, esperado) => {
    expect(tipoDispositivo(UA[clave])).toBe(esperado);
  });

  it("sin User-Agent es desconocido", () => {
    expect(tipoDispositivo(null)).toBe("desconocido");
    expect(tipoDispositivo("  ")).toBe("desconocido");
  });
});

describe("rangoLongitud", () => {
  it("agrupa por rangos", () => {
    expect(rangoLongitud(0)).toBe("corta");
    expect(rangoLongitud(99)).toBe("corta");
    expect(rangoLongitud(100)).toBe("media");
    expect(rangoLongitud(299)).toBe("media");
    expect(rangoLongitud(300)).toBe("larga");
  });
});

describe("registrarMetrica", () => {
  it("escribe una línea JSON para Cloud Logging", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    registrarMetrica({ metrica: "postal_descargada", dispositivo: "movil" });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toEqual({
      severity: "INFO",
      message: "metrica postal_descargada",
      metrica: "postal_descargada",
      dispositivo: "movil",
    });
  });
});

describe("validarEvento", () => {
  it("acepta los eventos conocidos", () => {
    expect(validarEvento({ evento: "postal_descargada" })).toEqual({ evento: "postal_descargada" });
    expect(validarEvento({ evento: "postal_compartida", extra: "x" })).toEqual({
      evento: "postal_compartida",
    });
  });

  it("convierte el índice de la sugerencia en su etiqueta sin emoji", () => {
    expect(validarEvento({ evento: "sugerencia_usada", sugerencia: 2 })).toEqual({
      evento: "sugerencia_usada",
      sugerencia: etiquetaSinEmoji(SUGERENCIAS_RAPIDAS[2].etiqueta),
    });
    expect(etiquetaSinEmoji("🦌 Preguntar por Rodolfo")).toBe("Preguntar por Rodolfo");
  });

  it.each([
    null,
    "postal_descargada",
    [],
    {},
    { evento: "otro" },
    { evento: "sugerencia_usada" },
    { evento: "sugerencia_usada", sugerencia: -1 },
    { evento: "sugerencia_usada", sugerencia: 1.5 },
    { evento: "sugerencia_usada", sugerencia: "2" },
    { evento: "sugerencia_usada", sugerencia: SUGERENCIAS_RAPIDAS.length },
  ])("rechaza %j", (raw) => {
    expect(validarEvento(raw)).toBeNull();
  });
});

describe("resumirMetricas", () => {
  const entradas = [
    {
      timestamp: "2026-12-10T18:00:00Z",
      jsonPayload: {
        metrica: "carta_enviada",
        temas: ["salud", "familia"],
        santa: "doctor",
        origen: "ia",
        dispositivo: "movil",
        longitud: "media",
      },
    },
    {
      timestamp: "2026-12-11T18:00:00Z",
      jsonPayload: {
        metrica: "carta_enviada",
        temas: ["familia"],
        santa: "familia",
        dispositivo: "movil",
        longitud: "corta",
      },
    },
    {
      timestamp: "2026-12-11T19:00:00Z",
      jsonPayload: { metrica: "carta_enviada", temas: [], santa: "clasico", origen: "plantilla", respaldo: "tiempo", dispositivo: "escritorio", longitud: "larga" },
    },
    { jsonPayload: { metrica: "carta_rechazada", motivo: "limite" } },
    { jsonPayload: { metrica: "postal_descargada" } },
    { jsonPayload: { metrica: "postal_descargada" } },
    { jsonPayload: { metrica: "postal_compartida" } },
    { jsonPayload: { metrica: "sugerencia_usada", sugerencia: "Mi mascota" } },
    { textPayload: "otra línea de registro" },
    { jsonPayload: { message: "sin métrica" } },
  ];

  it("cuenta cartas, temas, dispositivos y eventos", () => {
    const r = resumirMetricas(entradas, "UTC");
    expect(r.cartas).toBe(3);
    expect(r.porTema).toEqual({ familia: 2, salud: 1, ninguno: 1 });
    expect(Object.keys(r.porTema)[0]).toBe("familia");
    expect(r.porSanta).toEqual({ doctor: 1, familia: 1, clasico: 1 });
    expect(r.porOrigen).toEqual({ plantilla: 2, ia: 1 });
    expect(r.porRespaldo).toEqual({ tiempo: 1 });
    expect(r.porDispositivo).toEqual({ movil: 2, escritorio: 1 });
    expect(r.porLongitud).toEqual({ media: 1, corta: 1, larga: 1 });
    expect(r.porDia).toEqual({ "2026-12-10": 1, "2026-12-11": 2 });
    expect(r.rechazos).toEqual({ limite: 1 });
    expect(r.descargas).toBe(2);
    expect(r.compartidas).toBe(1);
    expect(r.sugerencias).toEqual({ "Mi mascota": 1 });
  });

  it("resume moderación, ortografía, cartas no guardadas y latencia de Gemini", () => {
    const llamada = (uso: string, ms: number, estado = "ok", intento = 1) => ({
      jsonPayload: { metrica: "gemini_llamada", uso, ms, estado, intento, ubicacion: "global" },
    });
    const r = resumirMetricas(
      [
        { jsonPayload: { metrica: "carta_enviada", publicable: true, moderacion: "apta" } },
        { jsonPayload: { metrica: "carta_enviada", publicable: false, moderacion: "datos_personales" } },
        { jsonPayload: { metrica: "carta_enviada", publicable: false, moderacion: "tiempo" } },
        { jsonPayload: { metrica: "ortografia_revisada", resultado: "con_cambios" } },
        { jsonPayload: { metrica: "ortografia_revisada", resultado: "con_cambios" } },
        { jsonPayload: { metrica: "ortografia_revisada", resultado: "no_espanol" } },
        { jsonPayload: { metrica: "carta_no_guardada" } },
        ...[1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 40_000].map((ms) => llamada("cartas", ms)),
        llamada("cartas", 10_000, "cancelada"),
        llamada("cartas", 4000, "ok", 2),
        llamada("moderacion", 3000),
      ],
      "UTC"
    );
    expect(r.publicadas).toBe(1);
    expect(r.porModeracion).toEqual({ apta: 1, datos_personales: 1, tiempo: 1 });
    expect(r.ortografia).toEqual({ con_cambios: 2, no_espanol: 1 });
    expect(r.noGuardadas).toBe(1);
    expect(r.latencia["cartas · global"]).toEqual({
      llamadas: 12,
      p50: 5000,
      p90: 9000,
      p95: 40_000,
      max: 40_000,
      segundosIntentos: 1,
      porEstado: { ok: 11, cancelada: 1 },
    });
    expect(r.latencia["moderacion · global"]).toMatchObject({ llamadas: 1, p50: 3000 });
  });

  it("con una lista vacía devuelve ceros", () => {
    const r = resumirMetricas([], "UTC");
    expect(r.cartas).toBe(0);
    expect(r.porTema).toEqual({});
  });
});
