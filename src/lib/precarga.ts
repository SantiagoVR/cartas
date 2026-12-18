/**
 * Precarga en segundo plano el código que la página no necesita para mostrarse
 * (villancicos, escena de envío, imagen de la postal y taller del pie), en
 * cuanto el navegador queda libre. Así la primera carga es más ligera y, cuando
 * la persona usa esas partes, ya están descargadas.
 */
export function precargarAlEstarLibre(cargas: (() => Promise<unknown>)[]): () => void {
  const ejecutar = () => {
    for (const cargar of cargas) cargar().catch(() => {});
  };
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(ejecutar, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(ejecutar, 1500);
  return () => window.clearTimeout(id);
}
