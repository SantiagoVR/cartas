import type { CSSProperties } from "react";
import { SnowCap } from "@/components/FestiveIcons";
import { Matasellos, SelloPostal } from "@/components/Sellos";
import type { CartaPublica } from "@/lib/cartas";
import { estiloDe, formatearFecha, selloDe } from "@/lib/postal";

/** Carta de la lista "Cartas recientes", dibujada como un sobre con sello y matasellos. */
export function SobreReciente({
  carta,
  abierta,
  onVer,
  indice = 0,
}: {
  carta: CartaPublica;
  abierta: boolean;
  onVer: () => void;
  /** Posición en la lista: escalona la animación de entrada. */
  indice?: number;
}) {
  const estilo = estiloDe(carta);

  return (
    <li
      className={`sobre-cascada airmail-border relative rounded-xl p-[3px] shadow-md shadow-black/30 transition ${
        abierta
          ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0F1E3A]"
          : "hover:-translate-y-0.5 hover:shadow-lg"
      }`}
      style={{ "--franja-a": estilo.franjaA, "--franja-b": estilo.franjaB, "--i": indice } as CSSProperties}
    >
      <SnowCap variante="sobre" />
      <div className="sobre-reciente rounded-[10px] px-4 pt-4 pb-3">
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 pt-1">
            <p className="text-[10px] font-bold tracking-widest uppercase" style={{ color: estilo.franjaB }}>
              Remitente
            </p>
            <p className="truncate font-serif text-base font-bold text-[#291815]">{carta.nombre}</p>
            <p className="truncate text-xs text-[#5c4039]">
              desde {carta.ciudad} ·{" "}
              <time dateTime={carta.createdAt}>{formatearFecha(carta.createdAt)}</time>
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <Matasellos
              ciudad={carta.ciudad}
              fecha={carta.createdAt}
              className="relative z-10 -mr-4 h-12 w-12 -rotate-12"
            />
            <SelloPostal diseno={selloDe(carta)} className="h-14 w-12" />
          </div>
        </div>

        <p className="relative mt-2 line-clamp-2 font-hand text-lg leading-6 text-[#3d2621]">
          “{carta.respuesta}”
        </p>

        <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-[#e6d5b8] pt-2.5">
          <span className="text-xs font-semibold text-[#166534]">
            {abierta ? "★ Abierta en Postal de Santa" : "✓ Respondida por Santa"}
          </span>
          <button
            type="button"
            onClick={onVer}
            className="rounded-lg px-3 py-1 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:outline-none"
            style={{ backgroundColor: estilo.acento }}
          >
            Ver postal
          </button>
        </div>
      </div>
    </li>
  );
}
