import { describe, expect, it } from "vitest";
import { VILLANCICOS, aMidi, frecuencia, leerAcordes, leerMelodia } from "@/lib/villancicos";

describe("aMidi y frecuencia", () => {
  it("convierte nombres de nota a MIDI", () => {
    expect(aMidi("C4")).toBe(60);
    expect(aMidi("A4")).toBe(69);
    expect(aMidi("F#5")).toBe(78);
    expect(aMidi("Bb3")).toBe(58);
    expect(aMidi("R")).toBeNull();
    expect(() => aMidi("H2")).toThrow();
  });

  it("La 4 es 440 Hz y una octava arriba el doble", () => {
    expect(frecuencia(69)).toBe(440);
    expect(frecuencia(81)).toBeCloseTo(880);
  });
});

describe("leerMelodia y leerAcordes", () => {
  it("rechaza un compás incompleto", () => {
    expect(() => leerMelodia("C4:1 D4:1 | E4:2", 3)).toThrow(/compás 1/);
  });

  it("coloca las notas en el tiempo correcto", () => {
    const { notas, compases } = leerMelodia("C4:2 R:1 | G4:3", 3);
    expect(compases).toBe(2);
    expect(notas.map((n) => [n.midi, n.inicio, n.duracion])).toEqual([
      [60, 0, 2],
      [null, 2, 1],
      [67, 3, 3],
    ]);
  });

  it("el bajo toca raíz y quinta en la octava 3, y calla con «-»", () => {
    expect(leerAcordes("C - G", 4)).toEqual([
      { midi: 48, inicio: 0, duracion: 2 },
      { midi: 55, inicio: 2, duracion: 2 },
      { midi: 55, inicio: 8, duracion: 2 },
      { midi: 62, inicio: 10, duracion: 2 },
    ]);
  });
});

describe("VILLANCICOS", () => {
  it("hay varios, con id único", () => {
    expect(VILLANCICOS.length).toBeGreaterThanOrEqual(4);
    expect(new Set(VILLANCICOS.map((v) => v.id)).size).toBe(VILLANCICOS.length);
  });

  it.each(VILLANCICOS.map((v) => [v.titulo, v]))("«%s» está completo y en un rango agradable", (_t, v) => {
    expect(v.melodia.length).toBeGreaterThan(20);
    const fin = Math.max(...v.melodia.map((n) => n.inicio + n.duracion));
    expect(fin).toBe(v.duracion);
    for (const n of v.melodia) {
      if (n.midi !== null) {
        expect(n.midi).toBeGreaterThanOrEqual(aMidi("C4")!);
        expect(n.midi).toBeLessThanOrEqual(aMidi("C6")!);
      }
    }
    for (const n of v.bajo) expect(n.inicio + n.duracion).toBeLessThanOrEqual(v.duracion);
    // Entre 20 s y 2 min por villancico.
    const segundos = (v.duracion * 60) / v.bpm;
    expect(segundos).toBeGreaterThan(15);
    expect(segundos).toBeLessThan(120);
  });
});
