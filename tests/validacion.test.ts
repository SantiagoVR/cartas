import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_CARTA_LENGTH, MAX_NOMBRE_CIUDAD_LENGTH, validarCarta } from "@/lib/cartas";
import { obtenerIpCliente, verificarLimite } from "@/lib/rateLimit";

describe("validarCarta", () => {
  it("acepta una carta válida y recorta espacios", () => {
    expect(validarCarta({ nombre: "  Ana ", ciudad: " Toluca ", carta: " Hola " })).toEqual({
      ok: true,
      datos: { nombre: "Ana", ciudad: "Toluca", carta: "Hola" },
    });
  });

  it("marca los campos vacíos o con solo espacios", () => {
    const r = validarCarta({ nombre: "   ", ciudad: "", carta: undefined });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["carta", "ciudad", "nombre"]);
  });

  it("rechaza tipos que no son texto", () => {
    const r = validarCarta({ nombre: 123, ciudad: ["x"], carta: { a: 1 } });
    expect(r.ok).toBe(false);
  });

  it("respeta los límites de longitud exactos", () => {
    const largo = (n: number) => "a".repeat(n);
    expect(
      validarCarta({
        nombre: largo(MAX_NOMBRE_CIUDAD_LENGTH),
        ciudad: largo(MAX_NOMBRE_CIUDAD_LENGTH),
        carta: largo(MAX_CARTA_LENGTH),
      }).ok
    ).toBe(true);

    const r = validarCarta({
      nombre: largo(MAX_NOMBRE_CIUDAD_LENGTH + 1),
      ciudad: "C",
      carta: largo(MAX_CARTA_LENGTH + 1),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.nombre).toMatch(/Máximo/);
      expect(r.errores.carta).toContain(`actual: ${MAX_CARTA_LENGTH + 1}`);
      expect(r.errores.ciudad).toBeUndefined();
    }
  });
});

describe("verificarLimite", () => {
  afterEach(() => {
    vi.useRealTimers();
    (globalThis as { __santaRateLimit?: unknown }).__santaRateLimit = undefined;
  });

  it("permite hasta el máximo y luego bloquea con tiempo de espera", () => {
    for (let i = 0; i < 3; i++) expect(verificarLimite("ip-a", 3, 60_000).permitido).toBe(true);
    const bloqueado = verificarLimite("ip-a", 3, 60_000);
    expect(bloqueado.permitido).toBe(false);
    expect(bloqueado.reintentarEn).toBeGreaterThan(0);
    expect(bloqueado.reintentarEn).toBeLessThanOrEqual(60);
  });

  it("cada clave tiene su propio contador", () => {
    verificarLimite("ip-a", 1, 60_000);
    expect(verificarLimite("ip-a", 1, 60_000).permitido).toBe(false);
    expect(verificarLimite("ip-b", 1, 60_000).permitido).toBe(true);
  });

  it("se reinicia al terminar la ventana", () => {
    vi.useFakeTimers();
    verificarLimite("ip-a", 1, 60_000);
    expect(verificarLimite("ip-a", 1, 60_000).permitido).toBe(false);
    vi.advanceTimersByTime(60_001);
    expect(verificarLimite("ip-a", 1, 60_000).permitido).toBe(true);
  });
});

describe("obtenerIpCliente", () => {
  const req = (headers: Record<string, string>) =>
    new Request("http://localhost/api/carta", { headers });

  it("usa el primer valor de x-forwarded-for", () => {
    expect(obtenerIpCliente(req({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
  });

  it("recurre a x-real-ip y luego a «desconocida»", () => {
    expect(obtenerIpCliente(req({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(obtenerIpCliente(req({}))).toBe("desconocida");
  });
});
