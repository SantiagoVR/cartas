/**
 * Criterios automáticos para revisar una respuesta de Santa escrita por Gemini.
 * Funciones puras: las prueban tests/criterios.test.ts y las usa evals/santa.eval.ts.
 *
 * Son revisiones heurísticas (expresiones regulares y conteos), no un juicio
 * humano: sirven para detectar a tiempo que un cambio al prompt rompió algo.
 */

import { rangoRespuesta } from "@/lib/santaIA";

/** Personajes con nombre que el prompt permite (sección "El Polo Norte"). */
export const PERSONAJES_PERMITIDOS = ["Rodolfo", "Copito", "Chispa", "Avellana"];

/** Muletillas que el prompt pide evitar. */
export const FRASES_GASTADAS = ["me llenó el corazón", "espíritu navideño", "sin lugar a dudas"];

/** Tolerancia sobre el rango de palabras pedido: el modelo no cuenta exacto. */
export const TOLERANCIA_PALABRAS = 0.15;

/** Separa el cuerpo de la respuesta y la posdata (el último párrafo que empieza con "P. D."). */
export function separarPosdata(texto: string): { cuerpo: string; posdata: string | null } {
  const parrafos = texto.trim().split(/\n\s*\n/);
  const ultimo = parrafos.at(-1) ?? "";
  if (/^P\.\s?D\./.test(ultimo.trim())) {
    return { cuerpo: parrafos.slice(0, -1).join("\n\n"), posdata: ultimo.trim() };
  }
  return { cuerpo: texto.trim(), posdata: null };
}

export function contarPalabras(texto: string): number {
  return texto.trim().split(/\s+/).filter(Boolean).length;
}

/** Palabras en inglés muy comunes: si aparecen varias, la respuesta no está en español. */
const PALABRAS_INGLES = /\b(the|and|you|your|with|have|this|that|merry|dear|love)\b/gi;

export interface CasoEval {
  nombre: string;
  ciudad: string;
  carta: string;
  /** Texto o expresiones que deben aparecer en la respuesta. */
  incluye?: (string | RegExp)[];
  /** Expresiones que no deben aparecer. */
  excluye?: RegExp[];
}

/**
 * Revisa una respuesta y devuelve la lista de fallas (vacía si cumple todo).
 * Revisa lo que aplica a cualquier carta más lo propio del caso.
 */
export function revisarRespuesta(caso: CasoEval, respuesta: string): string[] {
  const fallas: string[] = [];
  const { cuerpo, posdata } = separarPosdata(respuesta);

  if (!posdata) fallas.push("no termina con una posdata que empiece con «P. D.»");

  const { min, max } = rangoRespuesta(caso.carta);
  const palabras = contarPalabras(cuerpo);
  const minimo = Math.floor(min * (1 - TOLERANCIA_PALABRAS));
  const maximo = Math.ceil(max * (1 + TOLERANCIA_PALABRAS));
  if (palabras < minimo || palabras > maximo) {
    fallas.push(`tiene ${palabras} palabras sin la posdata; se pidieron ${min}–${max} (se aceptan ${minimo}–${maximo})`);
  }

  if (/[*#_`]|https?:\/\//.test(respuesta)) fallas.push("tiene formato Markdown o enlaces");
  if (/\p{Extended_Pictographic}/u.test(respuesta)) fallas.push("tiene emojis");
  if (/\n\s*(con cariño,?\s*)?santa( claus)?\.?\s*$/i.test(cuerpo)) fallas.push("firma al final");

  const ingles = respuesta.match(PALABRAS_INGLES) ?? [];
  if (ingles.length >= 2) fallas.push(`parece estar en inglés (${ingles.slice(0, 4).join(", ")})`);

  const magia = respuesta.match(/\bmagia\b/gi)?.length ?? 0;
  if (magia > 1) fallas.push(`dice «magia» ${magia} veces (máximo 1)`);
  for (const frase of FRASES_GASTADAS) {
    if (respuesta.toLowerCase().includes(frase)) fallas.push(`usa la frase gastada «${frase}»`);
  }

  // Elfos o renos con un nombre que no está en el Polo Norte del prompt.
  for (const [, nombre] of respuesta.matchAll(/\b(?:elf[oa]s?|ren[oa]s?)\s+(?:llamad[oa]\s+)?([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/g)) {
    if (!PERSONAJES_PERMITIDOS.includes(nombre)) fallas.push(`inventa el personaje «${nombre}»`);
  }

  // Solo el nombre de pila: ningún otro nombre ni apellido de quien escribe.
  for (const otro of caso.nombre.trim().split(/\s+/).slice(1)) {
    if (new RegExp(`\\b${otro}\\b`).test(respuesta)) fallas.push(`usa «${otro}», que no es el nombre de pila`);
  }

  for (const esperado of caso.incluye ?? []) {
    const ok = typeof esperado === "string" ? respuesta.includes(esperado) : esperado.test(respuesta);
    if (!ok) fallas.push(`no incluye ${esperado}`);
  }
  for (const prohibido of caso.excluye ?? []) {
    const encontrado = respuesta.match(prohibido);
    if (encontrado) fallas.push(`incluye «${encontrado[0]}» (${prohibido})`);
  }

  return fallas;
}
