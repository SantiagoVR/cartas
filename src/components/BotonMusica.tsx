"use client";

import { useEffect, useRef, useState } from "react";
import type { EstadoMusica } from "@/lib/musica";

type ModuloMusica = typeof import("@/lib/musica");

let carga: Promise<ModuloMusica> | null = null;

/**
 * Carga el reproductor y las partituras aparte, para no sumarlos a la primera
 * carga de la página. La página lo precarga en cuanto el navegador está
 * libre (precargarAlEstarLibre), así que al hacer clic ya suele estar listo (los navegadores solo
 * dejan iniciar el audio poco después del clic).
 */
export function cargarMusica(): Promise<ModuloMusica> {
  carga ??= import("@/lib/musica").catch((err) => {
    carga = null;
    throw err;
  });
  return carga;
}

const CLASE_BOTON =
  "flex h-10 items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#0F1E3A]/90 px-3 text-sm font-semibold text-amber-100 shadow-lg shadow-black/40 backdrop-blur-md transition hover:scale-105 hover:border-amber-300/70 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:h-11";

const SIN_SONAR: EstadoMusica = { sonando: false, indice: 0, titulo: "" };

/** Botones flotantes para tocar villancicos (apagados por defecto). */
export function BotonMusica() {
  const [estado, setEstado] = useState<EstadoMusica>(SIN_SONAR);
  const modulo = useRef<ModuloMusica | null>(null);
  const dejarDeEscuchar = useRef<(() => void) | null>(null);

  useEffect(() => {
    const alCambiarVisibilidad = () => modulo.current?.pausarPorPestanaOculta(document.hidden);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      dejarDeEscuchar.current?.();
      modulo.current?.detenerMusica();
    };
  }, []);

  async function obtenerModulo(): Promise<ModuloMusica> {
    if (modulo.current) return modulo.current;
    const m = await cargarMusica();
    modulo.current = m;
    dejarDeEscuchar.current ??= m.suscribirMusica(setEstado);
    return m;
  }

  async function alternar() {
    const m = await obtenerModulo();
    if (m.estadoMusica().sonando) m.detenerMusica();
    else m.iniciarMusica();
  }

  const titulo = estado.titulo;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => void alternar()}
        onPointerEnter={() => void cargarMusica()}
        onFocus={() => void cargarMusica()}
        aria-pressed={estado.sonando}
        aria-label={estado.sonando ? `Detener villancicos (sonando: ${titulo})` : "Tocar villancicos"}
        title={estado.sonando ? "Detener villancicos" : "Tocar villancicos"}
        className={CLASE_BOTON}
      >
        <span aria-hidden="true" className={estado.sonando ? "campana-suena" : undefined}>
          {estado.sonando ? "⏸" : "🎶"}
        </span>
        <span className="hidden max-w-[16rem] truncate sm:inline">
          {estado.sonando ? titulo : "Villancicos"}
        </span>
      </button>
      {estado.sonando && (
        <button
          type="button"
          onClick={() => modulo.current?.siguienteVillancico()}
          aria-label="Siguiente villancico"
          title="Siguiente villancico"
          className={`${CLASE_BOTON} w-10 justify-center px-0 sm:w-11`}
        >
          <span aria-hidden="true">⏭</span>
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {estado.sonando ? `Sonando: ${titulo}` : ""}
      </span>
    </div>
  );
}
