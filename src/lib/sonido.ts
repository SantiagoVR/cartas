/**
 * Sonido de cascabeles sintetizado con Web Audio (sin archivos de audio).
 * Solo suena si la persona lo activó; la preferencia se guarda en localStorage.
 */

const CLAVE_PREFERENCIA = "buzon:sonido";

let contexto: AudioContext | null = null;

export function leerPreferenciaSonido(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_PREFERENCIA) === "1";
  } catch {
    return false;
  }
}

export function guardarPreferenciaSonido(activo: boolean) {
  try {
    window.localStorage.setItem(CLAVE_PREFERENCIA, activo ? "1" : "0");
  } catch {
    // Sin almacenamiento (modo privado estricto): la preferencia dura solo esta visita.
  }
}

function obtenerContexto(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Constructor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return null;
  if (!contexto) contexto = new Constructor();
  return contexto;
}

/** Un golpe de cascabel: parciales inarmónicos con caída rápida. */
function golpe(ctx: AudioContext, destino: AudioNode, inicio: number, tono: number) {
  const parciales = [1, 2.76, 5.4, 8.93];
  parciales.forEach((multiplo, i) => {
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = tono * multiplo;
    const volumen = 0.22 / (i + 1);
    const duracion = 0.45 / (1 + i * 0.6);
    ganancia.gain.setValueAtTime(0.0001, inicio);
    ganancia.gain.exponentialRampToValueAtTime(volumen, inicio + 0.004);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
    osc.connect(ganancia).connect(destino);
    osc.start(inicio);
    osc.stop(inicio + duracion + 0.05);
  });
}

/** Toca una sacudida corta de cascabeles (~1 s). Debe llamarse tras un gesto de la persona. */
export function tocarCascabeles() {
  const ctx = obtenerContexto();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  const salida = ctx.createGain();
  salida.gain.value = 0.5;
  salida.connect(ctx.destination);

  const ahora = ctx.currentTime + 0.02;
  const patron = [0, 0.09, 0.17, 0.3, 0.38, 0.47, 0.62, 0.7];
  patron.forEach((t, i) => {
    const tono = 1850 + ((i * 137) % 5) * 90;
    golpe(ctx, salida, ahora + t + Math.random() * 0.015, tono);
  });
}
