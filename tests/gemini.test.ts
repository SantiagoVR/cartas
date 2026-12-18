import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { conSegundoIntento } from "@/lib/gemini";

/** Intento simulado que termina con `valor` a los `ms` (o queda colgado si ms es Infinity). */
function intentoQueTarda(valor: string, ms: number) {
  const senales: AbortSignal[] = [];
  const lanzar = (_intento: number, cancelar: AbortSignal) => {
    senales.push(cancelar);
    return new Promise<string>((resolver) => {
      if (Number.isFinite(ms)) setTimeout(() => resolver(valor), ms);
    });
  };
  return { lanzar, senales };
}

describe("conSegundoIntento", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const esUtil = (r: string) => r.startsWith("ok");

  it("si el primero responde a tiempo, no lanza el segundo", async () => {
    const lanzar = vi.fn(async () => "ok-1");
    const resultado = conSegundoIntento({ lanzar, esUtil, esperaSegundoMs: 1000 });
    await expect(resultado).resolves.toBe("ok-1");
    await vi.advanceTimersByTimeAsync(5000);
    expect(lanzar).toHaveBeenCalledTimes(1);
  });

  it("si el primero tarda, lanza el segundo y usa el que llegue antes; cancela el otro", async () => {
    const tiempos = [10_000, 500];
    const senales: AbortSignal[] = [];
    const lanzar = vi.fn((intento: number, cancelar: AbortSignal) => {
      senales.push(cancelar);
      return new Promise<string>((r) => setTimeout(() => r(`ok-${intento}`), tiempos[intento - 1]));
    });
    const resultado = conSegundoIntento({ lanzar, esUtil, esperaSegundoMs: 1000 });
    await vi.advanceTimersByTimeAsync(999);
    expect(lanzar).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(lanzar).toHaveBeenCalledTimes(2);
    expect(lanzar.mock.calls[1][0]).toBe(2);
    await vi.advanceTimersByTimeAsync(500);
    await expect(resultado).resolves.toBe("ok-2");
    expect(senales.every((s) => s.aborted)).toBe(true);
  });

  it("si el primero falla antes de tiempo, lanza el segundo de inmediato", async () => {
    const lanzar = vi.fn(async (intento: number) => (intento === 1 ? "error" : "ok-2"));
    const resultado = conSegundoIntento({ lanzar, esUtil, esperaSegundoMs: 10_000 });
    await vi.advanceTimersByTimeAsync(0);
    await expect(resultado).resolves.toBe("ok-2");
    expect(lanzar).toHaveBeenCalledTimes(2);
  });

  it("si los dos fallan, devuelve el último resultado", async () => {
    const lanzar = vi.fn(async (intento: number) => `error-${intento}`);
    const resultado = conSegundoIntento({ lanzar, esUtil, esperaSegundoMs: 10_000 });
    await vi.advanceTimersByTimeAsync(0);
    await expect(resultado).resolves.toBe("error-2");
    expect(lanzar).toHaveBeenCalledTimes(2);
  });

  it("si no se permite reintentar (tope diario), espera al primero", async () => {
    const { lanzar } = intentoQueTarda("ok-1", 3000);
    const espia = vi.fn(lanzar);
    const puedeReintentar = vi.fn(async () => false);
    const resultado = conSegundoIntento({ lanzar: espia, esUtil, esperaSegundoMs: 1000, puedeReintentar });
    await vi.advanceTimersByTimeAsync(3000);
    await expect(resultado).resolves.toBe("ok-1");
    expect(puedeReintentar).toHaveBeenCalledTimes(1);
    expect(espia).toHaveBeenCalledTimes(1);
  });

  it("si no se permite reintentar y el primero ya falló, devuelve su resultado", async () => {
    const lanzar = vi.fn(async () => "error-1");
    const resultado = conSegundoIntento({
      lanzar,
      esUtil,
      esperaSegundoMs: 1000,
      puedeReintentar: async () => false,
    });
    await vi.advanceTimersByTimeAsync(0);
    await expect(resultado).resolves.toBe("error-1");
  });

  it("rechaza solo si todos los intentos lanzan", async () => {
    const lanzar = vi.fn(async () => {
      throw new Error("inesperado");
    });
    const resultado = conSegundoIntento({ lanzar, esUtil, esperaSegundoMs: 1000 });
    const verificacion = expect(resultado).rejects.toThrow("Ningún intento");
    await vi.advanceTimersByTimeAsync(0);
    await verificacion;
    expect(lanzar).toHaveBeenCalledTimes(2);
  });
});
