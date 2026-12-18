/**
 * Reproductor de villancicos con Web Audio: melodía con timbre de cajita musical
 * y un bajo suave. Toca la lista de src/lib/villancicos.ts en bucle.
 * Solo se inicia tras un clic de la persona (los navegadores lo exigen).
 * BotonMusica lo carga aparte (import dinámico), con las partituras, para que
 * no pese en la primera carga de la página.
 */
import { VILLANCICOS, frecuencia, type Nota } from "@/lib/villancicos";

export interface EstadoMusica {
  sonando: boolean;
  /** Índice en VILLANCICOS del villancico actual. */
  indice: number;
  /** Título del villancico actual. */
  titulo: string;
}

/** Volumen general: suave, para acompañar sin tapar los cascabeles. */
const VOLUMEN = 0.16;
/** Cuánto por adelantado se programan las notas, en segundos. */
const ADELANTO_S = 0.3;
const INTERVALO_MS = 50;
/** Silencio entre un villancico y el siguiente, en segundos. */
const PAUSA_ENTRE_CANCIONES_S = 1.6;

type Voz = "cajita" | "bajo";
interface Evento {
  midi: number;
  inicio: number;
  duracion: number;
  voz: Voz;
}

let contexto: AudioContext | null = null;
let salida: GainNode | null = null;
let temporizador: ReturnType<typeof setInterval> | null = null;
let eventos: Evento[] = [];
let siguienteEvento = 0;
let finCancion = 0;
let estado: EstadoMusica = { sonando: false, indice: 0, titulo: VILLANCICOS[0].titulo };
const oyentes = new Set<(e: EstadoMusica) => void>();

function cambiarEstado(nuevo: Partial<EstadoMusica>) {
  estado = { ...estado, ...nuevo };
  estado.titulo = VILLANCICOS[estado.indice].titulo;
  oyentes.forEach((fn) => fn(estado));
}

export function estadoMusica(): EstadoMusica {
  return estado;
}

/** Avisa de cada cambio de estado; devuelve la función para dejar de escuchar. */
export function suscribirMusica(fn: (e: EstadoMusica) => void): () => void {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

function obtenerContexto(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Constructor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return null;
  contexto ??= new Constructor();
  return contexto;
}

/** Nota de cajita musical: parciales casi armónicos con ataque seco y caída larga. */
function tocarCajita(ctx: AudioContext, destino: AudioNode, ev: Evento) {
  const f = frecuencia(ev.midi);
  const caida = Math.min(1.8, 0.7 + ev.duracion);
  [
    [1, 0.3],
    [3.01, 0.06],
    [5.98, 0.025],
  ].forEach(([multiplo, volumen], i) => {
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f * multiplo;
    const fin = ev.inicio + caida / (1 + i);
    ganancia.gain.setValueAtTime(0.0001, ev.inicio);
    ganancia.gain.exponentialRampToValueAtTime(volumen, ev.inicio + 0.006);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, fin);
    osc.connect(ganancia).connect(destino);
    osc.start(ev.inicio);
    osc.stop(fin + 0.05);
  });
}

/** Nota de bajo: onda triangular suave que dura lo que la nota. */
function tocarBajo(ctx: AudioContext, destino: AudioNode, ev: Evento) {
  const osc = ctx.createOscillator();
  const ganancia = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.value = frecuencia(ev.midi);
  const fin = ev.inicio + ev.duracion * 0.92;
  ganancia.gain.setValueAtTime(0.0001, ev.inicio);
  ganancia.gain.exponentialRampToValueAtTime(0.16, ev.inicio + 0.03);
  ganancia.gain.exponentialRampToValueAtTime(0.06, fin - 0.05);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, fin + 0.12);
  osc.connect(ganancia).connect(destino);
  osc.start(ev.inicio);
  osc.stop(fin + 0.2);
}

/** Pasa las notas de un villancico a segundos, a partir de `inicio`. */
function prepararCancion(indice: number, inicio: number) {
  const v = VILLANCICOS[indice];
  const segundos = 60 / v.bpm;
  const convertir = (voz: Voz) => (n: Nota): Evento[] =>
    n.midi === null
      ? []
      : [{ midi: n.midi, inicio: inicio + n.inicio * segundos, duracion: n.duracion * segundos, voz }];
  eventos = [...v.melodia.flatMap(convertir("cajita")), ...v.bajo.flatMap(convertir("bajo"))].sort(
    (a, b) => a.inicio - b.inicio
  );
  siguienteEvento = 0;
  finCancion = inicio + v.duracion * segundos;
  cambiarEstado({ indice });
}

function programar() {
  const ctx = contexto;
  if (!ctx || !salida) return;
  const limite = ctx.currentTime + ADELANTO_S;
  while (siguienteEvento < eventos.length && eventos[siguienteEvento].inicio < limite) {
    const ev = eventos[siguienteEvento++];
    if (ev.voz === "cajita") tocarCajita(ctx, salida, ev);
    else tocarBajo(ctx, salida, ev);
  }
  if (siguienteEvento >= eventos.length && ctx.currentTime > finCancion) {
    prepararCancion((estado.indice + 1) % VILLANCICOS.length, finCancion + PAUSA_ENTRE_CANCIONES_S);
  }
}

/** Empieza a tocar desde el villancico `indice`. Debe llamarse tras un clic. */
export function iniciarMusica(indice = estado.indice) {
  const ctx = obtenerContexto();
  if (!ctx) return;
  detenerMusica(false);
  if (ctx.state === "suspended") void ctx.resume();

  salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, ctx.currentTime);
  salida.gain.exponentialRampToValueAtTime(VOLUMEN, ctx.currentTime + 0.4);
  salida.connect(ctx.destination);

  prepararCancion(indice % VILLANCICOS.length, ctx.currentTime + 0.15);
  temporizador = setInterval(programar, INTERVALO_MS);
  programar();
  cambiarEstado({ sonando: true });
}

/** Detiene la música con un desvanecido corto. */
export function detenerMusica(avisar = true) {
  if (temporizador) clearInterval(temporizador);
  temporizador = null;
  const ctx = contexto;
  const anterior = salida;
  salida = null;
  if (ctx && anterior) {
    anterior.gain.cancelScheduledValues(ctx.currentTime);
    anterior.gain.setValueAtTime(anterior.gain.value, ctx.currentTime);
    anterior.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    setTimeout(() => anterior.disconnect(), 400);
  }
  if (avisar) cambiarEstado({ sonando: false });
}

export function siguienteVillancico() {
  iniciarMusica((estado.indice + 1) % VILLANCICOS.length);
}

/** Pausa el audio mientras la pestaña está oculta, y lo reanuda al volver. */
export function pausarPorPestanaOculta(oculta: boolean) {
  if (!contexto || !estado.sonando) return;
  if (oculta) void contexto.suspend();
  else void contexto.resume();
}
