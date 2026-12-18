"use client";

import { useEffect, useState } from "react";
import { CuentaRegresiva } from "@/components/CuentaRegresiva";
import { ETIQUETA_TEMPORADA, temporadaLocal, type Temporada } from "@/lib/temporada";

/** Título, etiqueta de la temporada, presentación y cuenta regresiva. */
export function Encabezado() {
  /** Se calcula en el navegador, con la fecha local, después de montar. */
  const [temporada, setTemporada] = useState<Temporada | null>(null);

  useEffect(() => {
    setTemporada(temporadaLocal());
  }, []);

  return (
  <header className="animate-fade-up print-hide mb-8 text-center lg:mb-10">
    <div
      className={`mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase backdrop-blur-xs ${
        temporada ? "" : "invisible"
      }`}
    >
      <span aria-hidden="true">✨</span>
      {ETIQUETA_TEMPORADA[temporada ?? "preparativos"]}
    </div>
    <h1 className="titulo-brillo titulo-entra mx-auto block w-fit font-serif text-3xl font-bold tracking-tight text-amber-100 drop-shadow-[0_2px_12px_rgba(245,158,11,0.22)] sm:text-4xl lg:text-5xl">
      El Buzón de Santa
    </h1>
    <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
      Escribe tu carta con tus deseos y saludos navideños bajo las estrellas
      del Polo Norte. Los elfos la llevarán directo al escritorio de Santa
      para enviarte una postal de regreso.
    </p>
    <CuentaRegresiva />
  </header>
  );
}
