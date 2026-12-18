import { describe, expect, it } from "vitest";
import { generarRespuesta } from "@/lib/santa";
import {
  ETIQUETA_TEMPORADA,
  temporadaDe,
  temporadaEnMexico,
  temporadaLocal,
} from "@/lib/temporada";

describe("temporadaDe", () => {
  it.each([
    [11, 1, "preparativos"],
    [12, 18, "preparativos"],
    [12, 23, "preparativos"],
    [12, 24, "nochebuena"],
    [12, 25, "navidad"],
    [12, 26, "despues"],
    [1, 6, "despues"],
    [10, 31, "despues"],
  ])("%i/%i → %s", (mes, dia, esperado) => {
    expect(temporadaDe(mes, dia)).toBe(esperado);
  });
});

describe("temporadaEnMexico y temporadaLocal", () => {
  it("usa la hora del centro de México en el servidor", () => {
    // 3:00 UTC del 25 = 21:00 del 24 en Ciudad de México.
    expect(temporadaEnMexico(new Date("2026-12-25T03:00:00Z"))).toBe("nochebuena");
    expect(temporadaEnMexico(new Date("2026-12-25T07:00:00Z"))).toBe("navidad");
  });

  it("usa la fecha local en el navegador", () => {
    expect(temporadaLocal(new Date(2026, 11, 26, 10))).toBe("despues");
  });

  it("la etiqueta cambia después de Nochebuena", () => {
    expect(ETIQUETA_TEMPORADA.preparativos).toBe("Entrega garantizada en Nochebuena");
    expect(ETIQUETA_TEMPORADA.despues).toMatch(/ya entregó los regalos/);
  });
});

describe("plantillas según la temporada", () => {
  const datos = { nombre: "Leo", ciudad: "Puebla", carta: "Hola Santa" };

  it("después de Navidad no habla de un viaje por venir", () => {
    for (let i = 0; i < 40; i++) {
      const { texto } = generarRespuesta(datos, "despues");
      expect(texto).toContain("Leo");
      expect(texto).toContain("Puebla");
      expect(texto).not.toMatch(/en Nochebuena\.|para la gran noche|cargando el trineo|prometemos pasar/);
    }
  });

  it("antes de Navidad usa las plantillas de preparativos", () => {
    const textos = new Set(Array.from({ length: 60 }, () => generarRespuesta(datos, "preparativos").texto));
    expect([...textos].some((t) => /trineo/.test(t))).toBe(true);
    expect([...textos].some((t) => /Ya repartimos|ya repartimos/.test(t))).toBe(false);
  });
});
