"use client";

import { useEffect, useState } from "react";
import {
  detenerMusica,
  estadoMusica,
  iniciarMusica,
  pausarPorPestanaOculta,
  siguienteVillancico,
  suscribirMusica,
} from "@/lib/musica";
import { VILLANCICOS } from "@/lib/villancicos";

const CLASE_BOTON =
  "flex h-10 items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#0F1E3A]/90 px-3 text-sm font-semibold text-amber-100 shadow-lg shadow-black/40 backdrop-blur-md transition hover:scale-105 hover:border-amber-300/70 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:h-11";

/** Botones flotantes para tocar villancicos (apagados por defecto). */
export function BotonMusica() {
  const [estado, setEstado] = useState(estadoMusica);

  useEffect(() => {
    const dejar = suscribirMusica(setEstado);
    const alCambiarVisibilidad = () => pausarPorPestanaOculta(document.hidden);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      dejar();
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      detenerMusica();
    };
  }, []);

  const titulo = VILLANCICOS[estado.indice].titulo;

  return (
    <div className="print-hide fixed bottom-3 left-3 z-30 flex items-center gap-2 sm:bottom-4 sm:left-4">
      <button
        type="button"
        onClick={() => (estado.sonando ? detenerMusica() : iniciarMusica())}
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
          onClick={siguienteVillancico}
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
