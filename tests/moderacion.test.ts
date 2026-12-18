import { describe, expect, it } from "vitest";
import {
  INSTRUCCIONES_MODERACION,
  mensajeModeracion,
  nombreDePila,
  quitarApellidos,
  validarModeracion,
} from "@/lib/moderacion";

describe("validarModeracion", () => {
  it("solo es publicable con motivo «apta»", () => {
    expect(validarModeracion(JSON.stringify({ publicable: true, motivo: "apta" }))).toEqual({
      publicable: true,
      motivo: "apta",
    });
    expect(validarModeracion(JSON.stringify({ publicable: true, motivo: "lenguaje" }))).toEqual({
      publicable: false,
      motivo: "lenguaje",
    });
    expect(validarModeracion(JSON.stringify({ publicable: false, motivo: "apta" }))).toEqual({
      publicable: false,
      motivo: "otro",
    });
  });

  it("un motivo desconocido cuenta como «otro» y no se publica", () => {
    expect(validarModeracion(JSON.stringify({ publicable: true, motivo: "quizas" }))).toEqual({
      publicable: false,
      motivo: "otro",
    });
  });

  it("null si no es JSON o le falta «publicable»", () => {
    expect(validarModeracion("hola")).toBeNull();
    expect(validarModeracion(undefined)).toBeNull();
    expect(validarModeracion(JSON.stringify({ motivo: "apta" }))).toBeNull();
  });
});

describe("nombreDePila y quitarApellidos", () => {
  it("toma solo el primer nombre", () => {
    expect(nombreDePila("  María José Pérez ")).toBe("María");
    expect(nombreDePila("Leo")).toBe("Leo");
  });

  it("quita apellidos y segundos nombres de la respuesta, sin romper la puntuación", () => {
    expect(quitarApellidos("¡Querida María José Pérez! Te escribo.", "María José Pérez")).toBe(
      "¡Querida María! Te escribo."
    );
    expect(quitarApellidos("Hola, Leo Gómez, qué gusto.", "Leo Gómez")).toBe("Hola, Leo, qué gusto.");
  });

  it("no toca palabras que solo contienen el apellido", () => {
    expect(quitarApellidos("Leo, eres un gran soñador.", "Leo Sol")).toBe("Leo, eres un gran soñador.");
    expect(quitarApellidos("Las rosas son bonitas, Ana Rosas.", "Ana Rosas")).toBe("Las rosas son bonitas, Ana.");
    expect(quitarApellidos("Querida Ana Rosas", "ana rosas")).toBe("Querida Ana");
  });
});

describe("instrucciones de moderación", () => {
  it("delimitan los datos y no publican temas sensibles ni datos personales", () => {
    const m = mensajeModeracion({ nombre: "Ana", ciudad: "León", carta: "Hola" });
    expect(m).toContain("<nombre>Ana</nombre>");
    expect(m).toContain("<carta>\nHola\n</carta>");
    expect(INSTRUCCIONES_MODERACION).toContain("Ante la duda, no se publica");
    expect(INSTRUCCIONES_MODERACION).toContain("tema_sensible");
    expect(INSTRUCCIONES_MODERACION).toContain("datos_personales");
  });
});
