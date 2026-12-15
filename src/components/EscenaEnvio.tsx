"use client";

import { useEffect, useState } from "react";
import { Sobre } from "@/components/Sobre";

/** Mensajes que avanzan mientras Santa (Gemini) escribe la respuesta, que puede tardar varios segundos. */
const MENSAJES_ESPERA = [
  {
    desde: 0,
    titulo: "Los elfos están entregando tu carta...",
    detalle: "Rodolfo está iluminando el camino hacia el escritorio de Santa Claus.",
  },
  {
    desde: 4000,
    titulo: "Santa está leyendo tu carta...",
    detalle: "Se acomodó los lentes junto a la chimenea para no perderse ni una palabra.",
  },
  {
    desde: 9000,
    titulo: "Santa está escribiendo tu respuesta...",
    detalle: "Moja su pluma en tinta dorada y escribe con su mejor letra.",
  },
  {
    desde: 15000,
    titulo: "¡Ya casi está lista!",
    detalle: "La señora Claus le está poniendo el sello a tu postal.",
  },
];

/** Trineo de Santa con dos renos y una estela de destellos. */
function Trineo() {
  return (
    <svg className="trineo" viewBox="0 0 160 60" aria-hidden="true">
      {/* Estela de destellos */}
      <g fill="#fde68a">
        <circle cx="4" cy="44" r="1.2" opacity="0.4" />
        <circle cx="14" cy="40" r="1.6" opacity="0.55" />
        <circle cx="24" cy="42" r="1.2" opacity="0.7" />
        <circle cx="32" cy="37" r="1.8" opacity="0.85" />
      </g>
      {/* Riendas */}
      <path d="M78 34 L112 28 L140 24" stroke="#fbbf24" strokeWidth="0.9" fill="none" />
      {/* Renos */}
      {[
        { x: 108, y: 28 },
        { x: 136, y: 22 },
      ].map(({ x, y }) => (
        <g key={x} fill="#7c4a24">
          <ellipse cx={x} cy={y} rx="9" ry="4.5" />
          <path d={`M${x + 7} ${y - 2} L${x + 12} ${y - 9} L${x + 15} ${y - 8} L${x + 11} ${y - 1} Z`} />
          <circle cx={x + 14} cy={y - 9} r="2.6" />
          <path
            d={`M${x + 13} ${y - 11} L${x + 11} ${y - 17} M${x + 12} ${y - 14} L${x + 9} ${y - 15} M${x + 15} ${y - 11} L${x + 17} ${y - 17} M${x + 16} ${y - 14} L${x + 19} ${y - 15}`}
            stroke="#a16207"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <path
            d={`M${x - 6} ${y + 3} L${x - 9} ${y + 9} M${x - 3} ${y + 3} L${x - 2} ${y + 9} M${x + 4} ${y + 3} L${x + 1} ${y + 9} M${x + 7} ${y + 2} L${x + 10} ${y + 8}`}
            stroke="#7c4a24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      ))}
      {/* Nariz de Rodolfo */}
      <circle cx="152.5" cy="13" r="1.8" fill="#ef4444" />
      {/* Trineo */}
      <path d="M44 30 H80 C84 30 86 34 84 40 L80 46 H48 C42 46 40 38 44 30 Z" fill="#b91c1c" />
      <path d="M40 50 H86 C90 50 92 47 92 44" stroke="#fbbf24" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M52 46 V50 M76 46 V50" stroke="#fbbf24" strokeWidth="1.6" />
      {/* Saco de regalos y Santa */}
      <circle cx="52" cy="25" r="8" fill="#92400e" />
      <circle cx="68" cy="24" r="5" fill="#dc2626" />
      <circle cx="68" cy="16" r="3.6" fill="#fcd9b6" />
      <path d="M64.5 15 L68 8 L72 15 Z" fill="#dc2626" />
      <circle cx="68" cy="8" r="1.3" fill="#fff" />
      <path d="M65 17.5 Q68 22 71 17.5" fill="#fff" />
    </svg>
  );
}

/**
 * Escena mientras se envía la carta: la carta entra al sobre, se cierra,
 * cae el sello de cera, el sobre sale volando y el trineo cruza el cielo.
 * Si la respuesta tarda, los mensajes cuentan lo que hace Santa.
 */
export function EscenaEnvio() {
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    const temporizadores = MENSAJES_ESPERA.slice(1).map((m, i) =>
      window.setTimeout(() => setPaso(i + 1), m.desde)
    );
    return () => temporizadores.forEach((t) => window.clearTimeout(t));
  }, []);

  const mensaje = MENSAJES_ESPERA[paso];

  return (
    <div
      role="status"
      className="envio-escena relative flex min-h-[380px] flex-col items-center justify-end overflow-hidden rounded-xl border border-dashed border-amber-300/30 bg-[radial-gradient(ellipse_at_top,rgba(52,211,153,0.12),transparent_60%),linear-gradient(to_bottom,#0a1630,#0d1d3d)] p-6 text-center"
    >
      <Trineo />
      <Sobre />
      <div className="relative z-10">
        <p key={paso} className="mensaje-espera font-serif text-lg font-bold text-amber-200">
          {mensaje.titulo}
        </p>
        <p className="mt-1.5 min-h-[2.5rem] max-w-xs text-sm text-slate-300">{mensaje.detalle}</p>
        <div aria-hidden="true" className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
          <div className="loading-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
        </div>
      </div>
    </div>
  );
}
