import { beforeEach, describe, expect, it } from "vitest";
import { diaActual, llamadasGeminiHoy, reservarLlamadaGemini } from "@/lib/topeGemini";

beforeEach(() => {
  (globalThis as { __santaTopeGemini?: unknown }).__santaTopeGemini = undefined;
});

describe("diaActual", () => {
  it("usa la hora del centro de México, no UTC", () => {
    // 3:00 UTC del 16 de diciembre = 21:00 del 15 en Ciudad de México.
    expect(diaActual(new Date("2026-12-16T03:00:00Z"))).toBe("2026-12-15");
    expect(diaActual(new Date("2026-12-16T07:00:00Z"))).toBe("2026-12-16");
  });
});

describe("reservarLlamadaGemini", () => {
  const hoy = new Date("2026-12-15T18:00:00Z");

  it("permite hasta el máximo del día y luego niega", () => {
    expect(reservarLlamadaGemini(hoy, 3)).toBe(true);
    expect(reservarLlamadaGemini(hoy, 3)).toBe(true);
    expect(reservarLlamadaGemini(hoy, 3)).toBe(true);
    expect(reservarLlamadaGemini(hoy, 3)).toBe(false);
    expect(llamadasGeminiHoy(hoy)).toBe(3);
  });

  it("se reinicia al cambiar el día en México", () => {
    reservarLlamadaGemini(hoy, 1);
    expect(reservarLlamadaGemini(hoy, 1)).toBe(false);
    const manana = new Date("2026-12-16T07:00:00Z");
    expect(reservarLlamadaGemini(manana, 1)).toBe(true);
    expect(llamadasGeminiHoy(manana)).toBe(1);
    expect(llamadasGeminiHoy(hoy)).toBe(0);
  });

  it("con tope 0 nunca permite llamadas", () => {
    expect(reservarLlamadaGemini(hoy, 0)).toBe(false);
    expect(reservarLlamadaGemini(hoy, 0)).toBe(false);
  });
});
