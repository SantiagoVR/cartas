import type { CartaRegistro, TemaId } from "@/lib/cartas";

/** Fecha corta en español de México, p. ej. "11 dic, 10:43". */
export function formatearFecha(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

/**
 * Estilos visuales de la postal: uno por plantilla de respuesta (CartaRegistro.estilo).
 * Los usan la postal en pantalla, los sobres de "Cartas recientes" y la imagen descargable.
 */
export interface EstiloPostal {
  etiqueta: string;
  /** Colores de las franjas del borde de correo aéreo. */
  franjaA: string;
  franjaB: string;
  /** Color del papel y de las líneas. */
  papel: string;
  lineas: string;
  /** Color de acento: títulos, firma y sello de cera. */
  acento: string;
  tinta: string;
  tintaSuave: string;
}

export const ESTILOS_POSTAL: EstiloPostal[] = [
  {
    etiqueta: "Correo Aéreo · Polo Norte",
    franjaA: "#9b1c1c",
    franjaB: "#14532d",
    papel: "#fffdf8",
    lineas: "rgba(180, 140, 100, 0.12)",
    acento: "#9b1c1c",
    tinta: "#291815",
    tintaSuave: "#5c4039",
  },
  {
    etiqueta: "Correo Nocturno · Aurora Boreal",
    franjaA: "#1e3a8a",
    franjaB: "#0f766e",
    papel: "#f8fbff",
    lineas: "rgba(30, 58, 138, 0.1)",
    acento: "#1e3a8a",
    tinta: "#172033",
    tintaSuave: "#3f4d68",
  },
  {
    etiqueta: "Taller de los Elfos · Entrega Especial",
    franjaA: "#166534",
    franjaB: "#b45309",
    papel: "#fffbeb",
    lineas: "rgba(146, 120, 40, 0.13)",
    acento: "#166534",
    tinta: "#1f2a1c",
    tintaSuave: "#4b5a3f",
  },
  {
    etiqueta: "Correo Real del Trineo",
    franjaA: "#7f1d1d",
    franjaB: "#a16207",
    papel: "#fffaf3",
    lineas: "rgba(161, 98, 7, 0.12)",
    acento: "#7f1d1d",
    tinta: "#2b1610",
    tintaSuave: "#5e3a2c",
  },
  {
    etiqueta: "Estafeta de Rodolfo · Vuelo Nocturno",
    franjaA: "#b91c1c",
    franjaB: "#78350f",
    papel: "#fff7f2",
    lineas: "rgba(185, 28, 28, 0.09)",
    acento: "#b91c1c",
    tinta: "#2a1712",
    tintaSuave: "#614036",
  },
];

export function estiloDe(carta: Pick<CartaRegistro, "estilo">): EstiloPostal {
  const indice = Number.isInteger(carta.estilo) ? carta.estilo : 0;
  return ESTILOS_POSTAL[((indice % ESTILOS_POSTAL.length) + ESTILOS_POSTAL.length) % ESTILOS_POSTAL.length];
}

/** Ilustraciones disponibles para el sello postal. */
export type IlustracionSello =
  | "pino"
  | "estrella"
  | "casa"
  | "huella"
  | "libro"
  | "regalo"
  | "reno"
  | "galleta"
  | "corazon";

export interface DisenoSello {
  ilustracion: IlustracionSello;
  leyenda: string;
  color: string;
}

const SELLO_POR_TEMA: Record<TemaId, DisenoSello> = {
  salud: { ilustracion: "estrella", leyenda: "ESPERANZA", color: "#b45309" },
  recuerdo: { ilustracion: "estrella", leyenda: "RECUERDO", color: "#1e40af" },
  familia: { ilustracion: "casa", leyenda: "FAMILIA", color: "#9b1c1c" },
  mascotas: { ilustracion: "huella", leyenda: "MASCOTAS", color: "#78350f" },
  escuela: { ilustracion: "libro", leyenda: "ESCUELA", color: "#1e3a8a" },
  juguetes: { ilustracion: "regalo", leyenda: "TALLER", color: "#b91c1c" },
  "polo-norte": { ilustracion: "reno", leyenda: "RODOLFO", color: "#78350f" },
  comida: { ilustracion: "galleta", leyenda: "GALLETAS", color: "#92400e" },
  bondad: { ilustracion: "corazon", leyenda: "BONDAD", color: "#be123c" },
  generosidad: { ilustracion: "corazon", leyenda: "PAZ", color: "#be123c" },
};

const SELLO_POR_DEFECTO: DisenoSello = {
  ilustracion: "pino",
  leyenda: "25 DIC",
  color: "#9b1c1c",
};

function temaPrincipal(carta: Pick<CartaRegistro, "temas">): TemaId | undefined {
  return Array.isArray(carta.temas) ? carta.temas[0] : undefined;
}

/** Sello que corresponde al tema principal de la carta (o el pino navideño si no hay temas). */
export function selloDe(carta: Pick<CartaRegistro, "temas">): DisenoSello {
  const principal = temaPrincipal(carta);
  return (principal && SELLO_POR_TEMA[principal]) || SELLO_POR_DEFECTO;
}

/** Versiones ilustradas de Santa que firman la postal según el tema de la carta. */
export type VarianteSanta =
  | "clasico"
  | "doctor"
  | "farolito"
  | "familia"
  | "mascotas"
  | "maestro"
  | "taller"
  | "piloto"
  | "chef"
  | "corazon"
  | "paz";

export interface SantaTematico {
  variante: VarianteSanta;
  /** Nombre que aparece bajo la firma, p. ej. "Doctor Santa". */
  titulo: string;
}

const SANTA_POR_TEMA: Record<TemaId, SantaTematico> = {
  salud: { variante: "doctor", titulo: "Doctor Santa" },
  recuerdo: { variante: "farolito", titulo: "Santa del farolito" },
  familia: { variante: "familia", titulo: "Santa en familia" },
  mascotas: { variante: "mascotas", titulo: "Santa y su cachorro" },
  escuela: { variante: "maestro", titulo: "Profesor Santa" },
  juguetes: { variante: "taller", titulo: "Santa del taller" },
  "polo-norte": { variante: "piloto", titulo: "Santa piloto del trineo" },
  comida: { variante: "chef", titulo: "Chef Santa" },
  bondad: { variante: "corazon", titulo: "Santa del gran corazón" },
  generosidad: { variante: "paz", titulo: "Santa de la paz" },
};

const SANTA_POR_DEFECTO: SantaTematico = { variante: "clasico", titulo: "Santa Claus" };

/** Santa que firma la postal según el tema principal de la carta (el clásico si no hay temas). */
export function santaDe(carta: Pick<CartaRegistro, "temas">): SantaTematico {
  const principal = temaPrincipal(carta);
  return (principal && SANTA_POR_TEMA[principal]) || SANTA_POR_DEFECTO;
}
