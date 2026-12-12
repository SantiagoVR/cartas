import type { TemaId } from "@/lib/cartas";

export interface SugerenciaRapida {
  etiqueta: string;
  texto: string;
  /** Temas que debe detectar Santa en el texto (lo verifican las pruebas). */
  temas: TemaId[];
}

/** Sugerencias rápidas del formulario: una por cada Santa temático. */
export const SUGERENCIAS_RAPIDAS: SugerenciaRapida[] = [
  {
    etiqueta: "🩺 Que alguien se recupere",
    texto: "Santa, mi deseo es que mi hermana se recupere pronto y vuelva a estar sana.",
    temas: ["salud", "familia"],
  },
  {
    etiqueta: "👨‍👩‍👧 Tiempo en familia",
    texto: "Santa, esta Navidad quiero pasar mucho tiempo con mi mamá, mi papá y mis hermanos.",
    temas: ["familia"],
  },
  {
    etiqueta: "🦌 Preguntar por Rodolfo",
    texto: "Santa, ¿cómo está Rodolfo? Me encantaría saber si su nariz ya brilla para volar en el trineo.",
    temas: ["polo-norte"],
  },
  {
    etiqueta: "💛 Mis buenas acciones",
    texto: "Santa, este año ayudé a mis vecinos y siempre traté de ser amable con todos.",
    temas: ["bondad"],
  },
  {
    etiqueta: "🍪 Galletas para Santa",
    texto: "Santa, te dejaré galletas de jengibre y un vaso de leche junto al árbol.",
    temas: ["comida"],
  },
  {
    etiqueta: "🧸 Lista de juguetes",
    texto:
      "Querido Santa, en mi lista de deseos hay una bicicleta, un rompecabezas y un peluche muy suave.",
    temas: ["juguetes"],
  },
  {
    etiqueta: "🐶 Mi mascota",
    texto:
      "Santa, te presento a mi perrito: es mi mejor amigo y también quiere conocer a Rodolfo.",
    temas: ["mascotas", "polo-norte"],
  },
  {
    etiqueta: "📚 Logros en la escuela",
    texto:
      "Santa, este año estudié mucho y saqué buenas calificaciones en la escuela.",
    temas: ["escuela"],
  },
  {
    etiqueta: "🕯️ Alguien que extraño",
    texto:
      "Santa, esta Navidad extraño mucho a mi abuelito; ojalá pueda sentir mi cariño desde el cielo.",
    temas: ["recuerdo", "familia"],
  },
  {
    etiqueta: "🌍 Deseo para el mundo",
    texto:
      "Santa, mi deseo más grande es que haya paz en el mundo y que ningún niño pase frío esta Navidad.",
    temas: ["generosidad"],
  },
  {
    etiqueta: "💌 Gracias, Santa",
    texto: "Querido Santa, solo quería darte las gracias por toda la magia que traes cada Navidad.",
    temas: [],
  },
];
