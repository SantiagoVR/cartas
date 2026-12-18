/**
 * Partituras de villancicos tradicionales de dominio público, para tocarlas con
 * Web Audio (src/lib/musica.ts). Sin archivos de audio.
 *
 * Formato de la melodía: compases separados por "|"; cada nota es
 * "NOMBRE+OCTAVA:TIEMPOS" (por ejemplo "F#4:1.5"), y "R:1" es un silencio.
 * Cada compás debe sumar exactamente los tiempos del compás (3 o 4).
 * Los acordes son una nota raíz por compás ("-" para no tocar bajo).
 */

export interface Nota {
  /** Número MIDI; null es silencio. */
  midi: number | null;
  /** Inicio y duración, en tiempos (negras). */
  inicio: number;
  duracion: number;
}

export interface Villancico {
  id: string;
  titulo: string;
  /** Tiempos por minuto. */
  bpm: number;
  /** Tiempos por compás. */
  compas: number;
  melodia: Nota[];
  bajo: Nota[];
  /** Duración total, en tiempos. */
  duracion: number;
}

const SEMITONOS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" → 60, "F#4" → 66, "Bb3" → 58; "R" → null. Lanza un error si la nota no es válida. */
export function aMidi(nota: string): number | null {
  if (nota === "R") return null;
  const partes = /^([A-G])([#b]?)(-?\d)$/.exec(nota);
  if (!partes) throw new Error(`Nota no válida: ${nota}`);
  const [, letra, alteracion, octava] = partes;
  const ajuste = alteracion === "#" ? 1 : alteracion === "b" ? -1 : 0;
  return 12 * (Number(octava) + 1) + SEMITONOS[letra] + ajuste;
}

/** Frecuencia en Hz de una nota MIDI (La 4 = 440 Hz). */
export function frecuencia(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Convierte la melodía en notas y comprueba que cada compás esté completo. */
export function leerMelodia(texto: string, compas: number): { notas: Nota[]; compases: number } {
  const compases = texto.split("|").map((c) => c.trim()).filter(Boolean);
  const notas: Nota[] = [];
  let tiempo = 0;
  compases.forEach((c, i) => {
    let suma = 0;
    for (const token of c.split(/\s+/)) {
      const [nombre, valor] = token.split(":");
      const duracion = Number(valor);
      if (!(duracion > 0)) throw new Error(`Duración no válida en «${token}»`);
      notas.push({ midi: aMidi(nombre), inicio: tiempo + suma, duracion });
      suma += duracion;
    }
    if (Math.abs(suma - compas) > 1e-9) {
      throw new Error(`El compás ${i + 1} suma ${suma} tiempos en lugar de ${compas}`);
    }
    tiempo += compas;
  });
  return { notas, compases: compases.length };
}

/**
 * Bajo sencillo: en 4/4, la raíz y la quinta (dos tiempos cada una);
 * en 3/4, la raíz en el primer tiempo y la quinta en los otros dos.
 */
export function leerAcordes(texto: string, compas: number): Nota[] {
  const notas: Nota[] = [];
  texto
    .split(/\s+/)
    .filter(Boolean)
    .forEach((raiz, i) => {
      if (raiz === "-") return;
      const midi = aMidi(`${raiz}2`)! + 12;
      const inicio = i * compas;
      const primero = compas === 3 ? 1 : compas / 2;
      notas.push({ midi, inicio, duracion: primero });
      notas.push({ midi: midi + 7, inicio: inicio + primero, duracion: compas - primero });
    });
  return notas;
}

interface Partitura {
  id: string;
  titulo: string;
  bpm: number;
  compas: number;
  melodia: string;
  acordes: string;
}

const PARTITURAS: Partitura[] = [
  {
    id: "cascabeles",
    titulo: "Cascabeles (Jingle Bells)",
    bpm: 168,
    compas: 4,
    melodia: `
      E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 |
      F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2 |
      E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 |
      F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | G5:1 G5:1 F5:1 D5:1 | C5:4`,
    acordes: "C C C C F C D G C C C C F C G C",
  },
  {
    id: "noche-de-paz",
    titulo: "Noche de paz",
    bpm: 84,
    compas: 3,
    melodia: `
      G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3 |
      D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
      A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 |
      A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 |
      D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 |
      C5:1 G4:1 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3`,
    acordes: "C C C C G G C C F F C C F F C C G G C C C G C",
  },
  {
    id: "feliz-navidad",
    titulo: "Les deseamos feliz Navidad",
    bpm: 150,
    compas: 3,
    melodia: `
      R:2 G4:1 |
      C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 | A4:1 A4:1 A4:1 |
      D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5 | B4:1 G4:1 G4:1 |
      E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 | C5:1 A4:1 G4:0.5 G4:0.5 |
      A4:1 D5:1 B4:1 | C5:2 G4:1 |
      C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 | A4:1 A4:1 A4:1 |
      D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5 | B4:1 G4:1 G4:1 |
      E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 | C5:1 A4:1 G4:0.5 G4:0.5 |
      A4:1 D5:1 B4:1 | C5:2 R:1`,
    acordes: "- C F D G E F G C C F D G E F G C",
  },
  {
    id: "adornen",
    titulo: "Adornen los salones (Deck the Halls)",
    bpm: 132,
    compas: 4,
    melodia: `
      G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 |
      G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 |
      D5:1.5 E5:0.5 F5:1 D5:1 | E5:1.5 F5:0.5 G5:1 D5:1 | E5:0.5 F#5:0.5 G5:1 A5:0.5 B5:0.5 C6:1 | B5:1 A5:1 G5:2 |
      G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5 | E5:1 D5:1 C5:2`,
    acordes: "C C G C C C G C G C D G C C F C",
  },
];

function aVillancico(p: Partitura): Villancico {
  const { notas, compases } = leerMelodia(p.melodia, p.compas);
  const bajo = leerAcordes(p.acordes, p.compas);
  const numAcordes = p.acordes.split(/\s+/).filter(Boolean).length;
  if (numAcordes !== compases) {
    throw new Error(`«${p.titulo}»: ${compases} compases y ${numAcordes} acordes`);
  }
  return {
    id: p.id,
    titulo: p.titulo,
    bpm: p.bpm,
    compas: p.compas,
    melodia: notas,
    bajo,
    duracion: compases * p.compas,
  };
}

export const VILLANCICOS: Villancico[] = PARTITURAS.map(aVillancico);
