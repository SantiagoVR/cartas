import { beforeEach, describe, expect, it } from "vitest";
import { diaActual, idTopeDiario, llamadasGeminiHoy, reservarEnMemoria } from "@/lib/topeGemini";

beforeEach(() => {
  (globalThis as { __santaTopeGemini?: unknown }).__santaTopeGemini = undefined;
  (globalThis as { __santaTopeOrtografia?: unknown }).__santaTopeOrtografia = undefined;
});

describe("diaActual", () => {
  it("usa la hora del centro de México, no UTC", () => {
    // 3:00 UTC del 16 de diciembre = 21:00 del 15 en Ciudad de México.
    expect(diaActual(new Date("2026-12-16T03:00:00Z"))).toBe("2026-12-15");
    expect(diaActual(new Date("2026-12-16T07:00:00Z"))).toBe("2026-12-16");
  });
});

describe("idTopeDiario", () => {
  it("un contador por uso y por día de México", () => {
    expect(idTopeDiario("cartas", new Date("2026-12-16T03:00:00Z"))).toBe("tope_cartas_2026-12-15");
    expect(idTopeDiario("moderacion", new Date("2026-12-16T07:00:00Z"))).toBe("tope_moderacion_2026-12-16");
  });
});

describe("reservarEnMemoria (respaldo si Firestore falla)", () => {
  const hoy = new Date("2026-12-15T18:00:00Z");

  it("permite hasta el máximo del día y luego niega", () => {
    expect(reservarEnMemoria(hoy, 3)).toBe(true);
    expect(reservarEnMemoria(hoy, 3)).toBe(true);
    expect(reservarEnMemoria(hoy, 3)).toBe(true);
    expect(reservarEnMemoria(hoy, 3)).toBe(false);
    expect(llamadasGeminiHoy(hoy)).toBe(3);
  });

  it("se reinicia al cambiar el día en México", () => {
    reservarEnMemoria(hoy, 1);
    expect(reservarEnMemoria(hoy, 1)).toBe(false);
    const manana = new Date("2026-12-16T07:00:00Z");
    expect(reservarEnMemoria(manana, 1)).toBe(true);
    expect(llamadasGeminiHoy(manana)).toBe(1);
    expect(llamadasGeminiHoy(hoy)).toBe(0);
  });

  it("cada uso tiene su propio contador", () => {
    expect(reservarEnMemoria(hoy, 1, "ortografia")).toBe(true);
    expect(reservarEnMemoria(hoy, 1, "ortografia")).toBe(false);
    expect(reservarEnMemoria(hoy, 1, "cartas")).toBe(true);
    expect(llamadasGeminiHoy(hoy, "ortografia")).toBe(1);
  });

  it("con tope 0 nunca permite llamadas", () => {
    expect(reservarEnMemoria(hoy, 0)).toBe(false);
    expect(reservarEnMemoria(hoy, 0)).toBe(false);
  });
});
