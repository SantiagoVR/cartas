import { NUM_ESTILOS_POSTAL, type CartaInput, type TemaId } from "@/lib/cartas";
import { temporadaEnMexico, type Temporada } from "@/lib/temporada";

type PlantillaSanta = (datos: CartaInput) => string;

const PLANTILLAS_SANTA: PlantillaSanta[] = [
  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! Querido/a ${nombre}, muchas gracias por escribirme desde ${ciudad}. Tu carta llegó esta mañana al taller del Polo Norte mientras los elfos envolvían los últimos paquetes y afinaban los cascabeles del trineo. Leí cada palabra con una gran sonrisa junto a la chimenea y ya anoté tu ciudad en nuestra ruta estelar. Rodolfo tiene la nariz brillando más que nunca para guiarnos hasta ${ciudad} en Nochebuena. ¡Sigue contagiando alegría a quienes te rodean!`,

  ({ nombre, ciudad }) =>
    `¡Feliz Navidad desde el Polo Norte, ${nombre}! Acabo de recibir tu hermosa carta enviada desde ${ciudad} y te agradezco de corazón por tomarte el tiempo de escribirme. En este momento, los elfos están preparando galletas de jengibre y revisando que el trineo quede reluciente para nuestro gran viaje. Rodolfo ya está practicando su vuelo nocturno para asegurarse de no perderse camino a ${ciudad}. Nunca dejes de creer en la magia de estas fechas.`,

  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! Qué alegría tan enorme recibir tu carta desde ${ciudad}, ${nombre}. Muchas gracias por compartir tus pensamientos e ilusiones conmigo. Cuando el correo mágico aterrizó en mi escritorio, hasta los elfos hicieron una pausa en el taller para escuchar tu mensaje. Ya guardé tu carta en mi libro dorado y le pedí a Rodolfo que marque ${ciudad} con una estrella especial en el mapa del trineo. ¡Nos vemos muy pronto bajo el cielo navideño!`,

  ({ nombre, ciudad }) =>
    `Estimado/a ${nombre}, te envío un abrazo enorme y abrigado hasta ${ciudad}. Muchas gracias por tu carta; me llenó el corazón de calidez en medio de la nieve del Polo Norte. Aquí todo es emoción: los elfos terminan los últimos detalles de los regalos, el trineo ya está casi listo y Rodolfo lidera el equipo con mucho entusiasmo para volar rumbo a ${ciudad}. Guarda un poco de espíritu navideño y una sonrisa para la gran noche.`,

  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! ¡Saludos nevados hasta ${ciudad}, ${nombre}! Gracias por enviarme tu carta al Polo Norte; cada mensaje como el tuyo hace que la magia de la Navidad brille todavía más fuerte. Los elfos se pusieron muy contentos al ver que nos escribiste desde ${ciudad}, y juntos ya estamos cargando el trineo para la gran travesía. Rodolfo y yo prometemos pasar volando sobre tu hogar con mucha luz y buenos deseos.`,
];

/**
 * Plantillas para después de Nochebuena (25 de diciembre en adelante): Santa ya
 * repartió los regalos. Mismo número que PLANTILLAS_SANTA, porque el índice
 * también define el estilo de la postal.
 */
const PLANTILLAS_DESPUES: PlantillaSanta[] = [
  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! Querido/a ${nombre}, qué alegría recibir tu carta desde ${ciudad}. El trineo ya descansa en el taller después del gran viaje de Nochebuena, y Rodolfo duerme feliz junto a la chimenea. Leí cada palabra con una gran sonrisa y quiero saber cómo pasaste estas fiestas. ¡Sigue contagiando alegría a quienes te rodean!`,

  ({ nombre, ciudad }) =>
    `¡Felices fiestas desde el Polo Norte, ${nombre}! Tu carta llegó hasta aquí desde ${ciudad}, y te agradezco de corazón que me escribieras. Ya repartimos todos los regalos y ahora los elfos toman chocolate caliente mientras recuerdan el viaje. Rodolfo te manda saludos: dice que ${ciudad} se veía preciosa desde el cielo. Nunca dejes de creer en la magia de estas fechas.`,

  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! Qué gusto tan grande recibir tu carta desde ${ciudad}, ${nombre}. Aunque la Nochebuena ya pasó, en el Polo Norte las cartas siguen llegando y cada una nos llena el corazón. Ya guardé la tuya en mi libro dorado, y los elfos dicen que fue de las más bonitas de la semana. ¡Que el año que empieza te traiga muchas sonrisas!`,

  ({ nombre, ciudad }) =>
    `Estimado/a ${nombre}, te envío un abrazo enorme y abrigado hasta ${ciudad}. Muchas gracias por tu carta; llegó cuando el taller por fin está en calma después de la gran noche. Los elfos ordenan sus herramientas, la señora Claus hornea galletas y Rodolfo ya sueña con el próximo viaje. Guarda un poco de espíritu navideño para todo el año.`,

  ({ nombre, ciudad }) =>
    `¡Jo, jo, jo! ¡Saludos nevados hasta ${ciudad}, ${nombre}! Gracias por escribirme al Polo Norte; cada carta como la tuya hace que la magia de la Navidad dure mucho más. Ya volvimos del gran viaje y los elfos se pusieron muy contentos al leer tu mensaje. Rodolfo y yo te deseamos un año nuevo lleno de luz y buenos deseos.`,
];

interface TemaCarta {
  id: TemaId;
  /** Raíces (sin acentos): coinciden con cualquier palabra que empiece así. */
  raices: string[];
  /** Palabras cortas o ambiguas (sin acentos): solo coinciden completas. */
  palabras?: string[];
  frase: string;
}

/**
 * Temas que Santa puede reconocer en la carta, en orden de prioridad.
 * Las frases de los temas encontrados se añaden como párrafo personalizado.
 */
const TEMAS_CARTA: TemaCarta[] = [
  {
    id: "salud",
    // "salud" va como palabra completa: como raíz también coincidiría con "saludos".
    raices: ["enferm", "hospital", "doctor", "medicin", "curar", "cure", "recuper", "operac"],
    palabras: ["salud", "saludable", "sane", "sano", "sana"],
    frase:
      "Me conmovió mucho lo que me cuentas sobre la salud. Esa clase de deseo no cabe en un paquete, pero te prometo que lo llevo guardado en mi corazón y les pedí a los elfos que te envíen fuerza y mucho cariño en cada copo de nieve.",
  },
  {
    id: "recuerdo",
    raices: ["extran", "falleci", "murio", "fallecio"],
    frase:
      "Sé que hay personas a quienes quieres mucho y que extrañas en estas fechas. La Navidad también es para recordarlas con amor: cada luz encendida en tu casa brilla un poquito por ellas.",
  },
  {
    id: "familia",
    raices: ["famili", "mama", "papa", "herman", "abuel"],
    palabras: ["tia", "tio", "tias", "tios", "primo", "prima", "primos", "primas", "hijo", "hija", "hijos", "hijas"],
    frase:
      "Qué bonito que pienses en tu familia. Los mejores regalos son los abrazos compartidos, y desde aquí puedo ver que en tu hogar hay mucho amor para repartir.",
  },
  {
    id: "mascotas",
    raices: ["perr", "gatit", "mascot", "cachorr", "conej", "hamster", "tortug"],
    palabras: ["gato", "gata", "gatos", "gatas", "pez", "peces"],
    frase:
      "¡Y qué alegría que me hables de animales! Rodolfo manda saludos especiales a todas las mascotas de tu casa; los renos saben bien lo importante que es tener amigos de cuatro patas.",
  },
  {
    id: "escuela",
    raices: ["escuel", "tarea", "maestr", "calificac", "estudi", "examen", "colegi"],
    palabras: ["clase", "clases"],
    frase:
      "También me enteré de tu esfuerzo en la escuela. Los elfos más sabios del taller dicen que aprender algo nuevo cada día es una de las magias más poderosas que existen. ¡Sigue así!",
  },
  {
    id: "juguetes",
    raices: ["juguet", "munec", "bicicl", "pelot", "videojueg", "consol", "lego", "patin", "carrit", "peluch", "libro", "regalo"],
    palabras: ["bici"],
    frase:
      "Ya anoté tus deseos en mi lista y se los pasé a los elfos del taller de juguetes, que se pusieron a trabajar con mucha emoción. Recuerda que la mejor parte de un regalo es compartirlo y divertirse con quienes quieres.",
  },
  {
    id: "polo-norte",
    raices: ["rodolf", "renos", "trine", "elfo", "elfa", "duende"],
    palabras: ["reno"],
    frase:
      "Rodolfo, los elfos y la señora Claus se pusieron felices de que preguntaras por ellos. Te mandan un saludo enorme desde el taller, entre galletas recién horneadas y cascabeles.",
  },
  {
    id: "comida",
    raices: ["gallet", "leche", "chocolat", "ponche", "tamal", "bunuel", "rosca"],
    palabras: ["pan"],
    frase:
      "¡Mmm, ya se me antojó lo que mencionas! Los viajes en trineo dan mucha hambre, así que te agradezco desde ya cualquier bocadito que me guardes en Nochebuena.",
  },
  {
    id: "bondad",
    raices: ["ayud", "portado", "portada", "amable", "esforc", "esfuerz", "compart", "obedec"],
    frase:
      "Me contaron los elfos que te has esforzado por ser amable y ayudar a los demás. Eso tiene un lugar muy especial en mi libro dorado.",
  },
  {
    id: "generosidad",
    raices: ["pobre", "necesitad"],
    palabras: ["paz", "mundo"],
    frase:
      "Tu deseo de que a otras personas también les vaya bien me llenó el corazón. Ese espíritu generoso es la verdadera magia de la Navidad.",
  },
];

const MAX_TEMAS_POR_RESPUESTA = 2;

const FRASE_GENERICA =
  "Cada cosa que me contaste me sacó una sonrisa, y la compartí con los elfos para que también se alegraran con tus palabras.";

/** Minúsculas, sin acentos (ñ → n) y solo letras y números. */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Devuelve los temas encontrados en la carta (máximo MAX_TEMAS_POR_RESPUESTA), en orden de prioridad. */
export function detectarTemas(carta: string): TemaCarta[] {
  const tokens = normalizar(carta).split(" ").filter(Boolean);
  const conjunto = new Set(tokens);
  const encontrados: TemaCarta[] = [];

  for (const tema of TEMAS_CARTA) {
    const coincide =
      tema.palabras?.some((p) => conjunto.has(p)) ||
      tema.raices.some((raiz) => tokens.some((t) => t.startsWith(raiz)));
    if (coincide) {
      encontrados.push(tema);
      if (encontrados.length >= MAX_TEMAS_POR_RESPUESTA) break;
    }
  }

  return encontrados;
}

export interface RespuestaSanta {
  texto: string;
  temas: TemaId[];
  /** Plantilla usada; también define el estilo visual de la postal. */
  estilo: number;
}

/**
 * Genera una respuesta cálida y festiva de Santa Claus a partir de los datos de la carta.
 * Elige una plantilla al azar y añade un párrafo según los temas que menciona la carta.
 * Diseñada con firma simple para poder sustituirse en el futuro por una llamada a un modelo de IA.
 */
export function generarRespuesta(
  { nombre, ciudad, carta }: CartaInput,
  temporada: Temporada = temporadaEnMexico()
): RespuestaSanta {
  const plantillas =
    temporada === "navidad" || temporada === "despues" ? PLANTILLAS_DESPUES : PLANTILLAS_SANTA;
  const estilo = Math.floor(Math.random() * plantillas.length);
  const temas = detectarTemas(carta);
  const personalizado =
    temas.length > 0 ? temas.map((t) => t.frase).join(" ") : FRASE_GENERICA;
  return {
    texto: `${plantillas[estilo]({ nombre, ciudad, carta })}\n\n${personalizado}`,
    temas: temas.map((t) => t.id),
    estilo: estilo % NUM_ESTILOS_POSTAL,
  };
}
