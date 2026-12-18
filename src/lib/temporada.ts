/**
 * Temporada navideña según la fecha: cambia los textos de la página, la forma
 * en que Santa responde y las plantillas de respaldo después de Nochebuena.
 * Compartido entre navegador (fecha local) y servidor (hora del centro de México).
 */

export type Temporada =
  /** Del 1 de noviembre al 23 de diciembre: Santa prepara el viaje. */
  | "preparativos"
  /** 24 de diciembre. */
  | "nochebuena"
  /** 25 de diciembre: Santa acaba de regresar. */
  | "navidad"
  /** Del 26 de diciembre al 31 de octubre: los regalos ya se entregaron. */
  | "despues";

/** `mes` de 1 a 12. */
export function temporadaDe(mes: number, dia: number): Temporada {
  if (mes === 12 && dia === 24) return "nochebuena";
  if (mes === 12 && dia === 25) return "navidad";
  if (mes === 11 || (mes === 12 && dia < 24)) return "preparativos";
  return "despues";
}

const formatoMexico = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Mexico_City",
  month: "numeric",
  day: "numeric",
});

/** Temporada en la hora del centro de México (para el servidor). */
export function temporadaEnMexico(ahora: Date = new Date()): Temporada {
  const partes = formatoMexico.formatToParts(ahora);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return temporadaDe(valor("month"), valor("day"));
}

/** Temporada según la fecha local del navegador. */
export function temporadaLocal(ahora: Date = new Date()): Temporada {
  return temporadaDe(ahora.getMonth() + 1, ahora.getDate());
}

/** Texto de la etiqueta del encabezado. */
export const ETIQUETA_TEMPORADA: Record<Temporada, string> = {
  preparativos: "Entrega garantizada en Nochebuena",
  nochebuena: "¡Hoy Santa sale en su trineo!",
  navidad: "¡Santa ya entregó los regalos!",
  despues: "Santa ya entregó los regalos · escríbele para la próxima Navidad",
};

/** Contexto para Gemini: qué está pasando en el Polo Norte según la fecha. */
export const CONTEXTO_TEMPORADA: Record<Temporada, string> = {
  preparativos:
    "Faltan unos días para Nochebuena: en el Polo Norte preparan el viaje del trineo y los regalos.",
  nochebuena:
    "Hoy es Nochebuena: esta noche sales en el trineo a repartir los regalos.",
  navidad:
    "Hoy es Navidad: acabas de regresar de repartir los regalos. Pregunta con cariño cómo la pasó; no hables de un viaje que está por venir.",
  despues:
    "La Navidad ya pasó y ya repartiste los regalos. Agradece la carta, pregunta con cariño cómo la pasó en estas fiestas y cuenta que en el Polo Norte ya descansan y empiezan a soñar con la próxima Navidad. No hables de un viaje que está por venir ni prometas pasar esta Nochebuena.",
};
