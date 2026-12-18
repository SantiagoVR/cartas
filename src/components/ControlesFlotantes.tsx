"use client";

import { useState } from "react";
import { BotonMusica } from "@/components/BotonMusica";
import { BotonLuces, type ModoLuces } from "@/components/Luces";

/**
 * Villancicos, luces y cascabeles, abajo a la derecha. En celular se pliegan
 * en un solo botón para no tapar la carta; en pantallas grandes van en fila.
 */
export function ControlesFlotantes({
  modoLuces,
  onCambiarLuces,
  sonidoActivo,
  onAlternarSonido,
}: {
  modoLuces: ModoLuces;
  onCambiarLuces: () => void;
  sonidoActivo: boolean;
  onAlternarSonido: () => void;
}) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="print-hide fixed right-3 bottom-3 z-30 flex flex-col items-end gap-2 sm:right-4 sm:bottom-4 sm:flex-row sm:items-center">
      <div
        id="controles-flotantes"
        className={`${abierto ? "flex" : "hidden"} flex-col items-end gap-2 sm:flex sm:flex-row sm:items-center`}
      >
        <BotonMusica />
        <BotonLuces modo={modoLuces} onCambiar={onCambiarLuces} />
        <button
          type="button"
          onClick={onAlternarSonido}
          aria-pressed={sonidoActivo}
          aria-label={sonidoActivo ? "Desactivar sonido de cascabeles" : "Activar sonido de cascabeles"}
          title={sonidoActivo ? "Sonido activado" : "Sonido desactivado"}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/40 bg-[#0F1E3A]/90 text-xl shadow-lg shadow-black/40 backdrop-blur-md transition hover:scale-105 hover:border-amber-300/70 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:h-11 sm:w-11"
        >
          <span
            key={sonidoActivo ? "on" : "off"}
            aria-hidden="true"
            className={sonidoActivo ? "campana-suena" : undefined}
          >
            {sonidoActivo ? "🔔" : "🔕"}
          </span>
        </button>
      </div>

      {/* Solo en celular: abre y cierra el grupo */}
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-controls="controles-flotantes"
        aria-label={abierto ? "Cerrar música, luces y sonido" : "Abrir música, luces y sonido"}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/50 bg-[#0F1E3A]/95 text-xl shadow-lg shadow-black/40 backdrop-blur-md transition focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:hidden"
      >
        <span aria-hidden="true">{abierto ? "✕" : "🎄"}</span>
      </button>
    </div>
  );
}
