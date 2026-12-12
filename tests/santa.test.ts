import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_CARTAS_RECIENTES, NUM_ESTILOS_POSTAL } from "@/lib/cartas";
import { santaDe, selloDe } from "@/lib/postal";
import {
  detectarTemas,
  generarRespuesta,
  guardarCarta,
  obtenerCartasRecientes,
} from "@/lib/santa";
import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";

const temasDe = (texto: string) => detectarTemas(texto).map((t) => t.id);

describe("detectarTemas", () => {
  it.each(SUGERENCIAS_RAPIDAS.map((s) => [s.etiqueta, s.texto, s.temas] as const))(
    "la sugerencia «%s» activa sus temas",
    (_etiqueta, texto, temas) => {
      expect(temasDe(texto)).toEqual(temas);
    }
  );

  it("cada tema tiene al menos una sugerencia que lo activa como principal", () => {
    const principales = new Set(SUGERENCIAS_RAPIDAS.map((s) => s.temas[0]).filter(Boolean));
    expect(principales.size).toBe(10);
  });

  it("«saludos» no se confunde con el tema salud", () => {
    expect(temasDe("Muchos saludos para ti y los elfos")).not.toContain("salud");
  });

  it("ignora acentos, mayúsculas y signos", () => {
    expect(temasDe("¡¡MI MAMÁ Y MI PAPÁ!!")).toEqual(["familia"]);
    expect(temasDe("Quiero un MUÑECO")).toEqual(["juguetes"]);
  });

  it("las palabras cortas solo coinciden completas", () => {
    expect(temasDe("Pantalones nuevos")).not.toContain("comida"); // "pan"
    expect(temasDe("Quiero pan dulce")).toContain("comida");
    expect(temasDe("Mi tía Rosa")).toContain("familia");
    expect(temasDe("Tiara brillante")).not.toContain("familia"); // "tia"
  });

  it("devuelve como máximo dos temas, en orden de prioridad", () => {
    const temas = temasDe(
      "Mi perro, mi escuela, mi bicicleta, galletas y que mi abuela se recupere"
    );
    expect(temas).toEqual(["salud", "familia"]);
  });

  it("sin coincidencias devuelve una lista vacía", () => {
    expect(temasDe("Hola, ¿cómo estás?")).toEqual([]);
    expect(temasDe("")).toEqual([]);
  });
});

describe("generarRespuesta", () => {
  const datos = { nombre: "Lucía", ciudad: "Puebla", carta: "Quiero una bicicleta" };

  it("incluye el nombre, la ciudad y la frase del tema", () => {
    const r = generarRespuesta(datos);
    expect(r.texto).toContain("Lucía");
    expect(r.texto).toContain("Puebla");
    expect(r.temas).toEqual(["juguetes"]);
    expect(r.texto).toContain("taller de juguetes");
  });

  it("usa la frase genérica si no hay temas", () => {
    const r = generarRespuesta({ ...datos, carta: "Hola Santa" });
    expect(r.temas).toEqual([]);
    expect(r.texto).toContain("me sacó una sonrisa");
  });

  it("el estilo siempre es válido para cualquier plantilla", () => {
    for (const aleatorio of [0, 0.2, 0.5, 0.79, 0.9999]) {
      vi.spyOn(Math, "random").mockReturnValue(aleatorio);
      const { estilo } = generarRespuesta(datos);
      expect(estilo).toBeGreaterThanOrEqual(0);
      expect(estilo).toBeLessThan(NUM_ESTILOS_POSTAL);
    }
  });
});

describe("guardarCarta", () => {
  beforeEach(() => {
    (globalThis as { __santaCartasStore?: unknown }).__santaCartasStore = undefined;
  });

  it("guarda la carta más reciente al principio", () => {
    const base = { ciudad: "León", carta: "Hola" };
    const r = generarRespuesta({ nombre: "A", ...base });
    guardarCarta({ nombre: "A", ...base }, r);
    guardarCarta({ nombre: "B", ...base }, r);
    expect(obtenerCartasRecientes().map((c) => c.nombre)).toEqual(["B", "A"]);
  });

  it(`conserva como máximo ${MAX_CARTAS_RECIENTES} cartas`, () => {
    const datos = { nombre: "N", ciudad: "C", carta: "Hola" };
    const r = generarRespuesta(datos);
    for (let i = 0; i < MAX_CARTAS_RECIENTES + 5; i++) guardarCarta(datos, r);
    expect(obtenerCartasRecientes()).toHaveLength(MAX_CARTAS_RECIENTES);
  });

  it("devuelve una copia que no altera el almacén", () => {
    const datos = { nombre: "N", ciudad: "C", carta: "Hola" };
    guardarCarta(datos, generarRespuesta(datos));
    obtenerCartasRecientes().length = 0;
    expect(obtenerCartasRecientes()).toHaveLength(1);
  });
});

describe("santaDe y selloDe", () => {
  it("cada sugerencia con tema recibe un Santa temático distinto", () => {
    const variantes = SUGERENCIAS_RAPIDAS.filter((s) => s.temas.length > 0).map(
      (s) => santaDe({ temas: s.temas }).variante
    );
    expect(new Set(variantes).size).toBe(variantes.length);
    expect(variantes).not.toContain("clasico");
  });

  it("sin temas firma el Santa clásico", () => {
    expect(santaDe({ temas: [] })).toEqual({ variante: "clasico", titulo: "Santa Claus" });
  });

  it("tolera registros antiguos sin temas", () => {
    const antiguo = {} as { temas: [] };
    expect(santaDe(antiguo).variante).toBe("clasico");
    expect(selloDe(antiguo)).toBeTruthy();
  });

  it("usa el tema principal (el primero)", () => {
    expect(santaDe({ temas: ["comida", "salud"] }).variante).toBe("chef");
  });
});
