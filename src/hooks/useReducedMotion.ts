import { useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

function suscribir(avisar: () => void) {
  const media = window.matchMedia(CONSULTA);
  media.addEventListener("change", avisar);
  return () => media.removeEventListener("change", avisar);
}

/** true si la persona pidió reducir el movimiento en su sistema operativo. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA).matches,
    () => false
  );
}

/** Lectura puntual (fuera de React) de la misma preferencia. */
export function prefiereMenosMovimiento(): boolean {
  return typeof window !== "undefined" && window.matchMedia(CONSULTA).matches;
}
