"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Sobre } from "@/components/Sobre";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";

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
  {
    desde: 22000,
    titulo: "Santa quiere que quede perfecta...",
    detalle: "Hoy llegaron muchísimas cartas, pero la tuya la está escribiendo con calma.",
  },
  {
    desde: 32000,
    titulo: "Últimos detalles en el taller...",
    detalle: "Copito ya tiene el sobre en la mano para traértelo.",
  },
];

/** Avance del sobre en el mapa según el mensaje de espera (0 = tu ciudad, 1 = Polo Norte). */
const AVANCE_POR_PASO = [0.12, 0.42, 0.72, 0.9, 0.95, 0.98];

const TRAZO_RUTA = "M34 100 C 92 28, 186 118, 262 44";

/** Estrellas que titilan en el cielo de la escena. */
const ESTRELLAS: [number, number, number][] = [
  [8, 14, 0], [22, 30, 1.2], [38, 8, 2.1], [61, 22, 0.6], [74, 9, 1.7], [88, 26, 2.6], [93, 52, 0.9], [5, 48, 2.3],
];

/** Destellos que salen disparados cuando el sobre despega. */
function Chispas() {
  return (
    <div className="chispas-envio" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          style={{ "--ang": `${i * 30 + 8}deg`, "--dist": `${90 + (i % 3) * 22}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** Recorta el nombre de la ciudad para que quepa en el mapa. */
function etiquetaCiudad(ciudad: string): string {
  const limpia = ciudad.trim() || "Tu ciudad";
  return limpia.length > 18 ? `${limpia.slice(0, 17)}…` : limpia;
}

/**
 * Mapa de la ruta de tu ciudad al Polo Norte: el sobre avanza por el camino
 * a medida que cambian los mensajes de espera.
 */
function RutaAlPolo({ paso, ciudad }: { paso: number; ciudad: string }) {
  const trazoRef = useRef<SVGPathElement>(null);
  const avanceRef = useRef<SVGPathElement>(null);
  const marcadorRef = useRef<SVGGElement>(null);
  const actual = useRef(0);

  useEffect(() => {
    const trazo = trazoRef.current;
    const avance = avanceRef.current;
    const marcador = marcadorRef.current;
    if (!trazo || !avance || !marcador) return;

    const largo = trazo.getTotalLength();
    const objetivo = AVANCE_POR_PASO[Math.min(paso, AVANCE_POR_PASO.length - 1)];

    const dibujar = (t: number) => {
      const punto = trazo.getPointAtLength(t * largo);
      const adelante = trazo.getPointAtLength(Math.min(largo, t * largo + 1));
      const angulo = (Math.atan2(adelante.y - punto.y, adelante.x - punto.x) * 180) / Math.PI;
      marcador.setAttribute("transform", `translate(${punto.x} ${punto.y}) rotate(${angulo * 0.35})`);
      avance.style.strokeDasharray = String(largo);
      avance.style.strokeDashoffset = String(largo * (1 - t));
    };

    if (prefiereMenosMovimiento()) {
      actual.current = objetivo;
      dibujar(objetivo);
      return;
    }

    // Avanza suavemente hacia el objetivo del mensaje actual.
    let marco = 0;
    let anterior = performance.now();
    const avanzar = (ahora: number) => {
      const dt = ahora - anterior;
      anterior = ahora;
      actual.current += (objetivo - actual.current) * (1 - Math.exp(-dt / 700));
      dibujar(actual.current);
      if (Math.abs(objetivo - actual.current) > 0.0005) marco = requestAnimationFrame(avanzar);
    };
    dibujar(actual.current);
    marco = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(marco);
  }, [paso]);

  return (
    <svg className="ruta-envio" viewBox="0 0 300 132" aria-hidden="true">
      {/* Camino punteado y avance dorado */}
      <path ref={trazoRef} d={TRAZO_RUTA} fill="none" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      <path ref={avanceRef} d={TRAZO_RUTA} fill="none" stroke="#fbbf24" strokeWidth="2.6" strokeLinecap="round" />

      {/* Tu casa */}
      <g transform="translate(34 100)">
        <ellipse cx="0" cy="9" rx="16" ry="3" fill="#e2e8f0" opacity="0.25" />
        <rect x="-10" y="-8" width="20" height="16" rx="1" fill="#1e3a8a" />
        <path d="M-13 -7 L0 -18 L13 -7 Z" fill="#7f1d1d" />
        <path d="M-13 -7 L0 -18 L13 -7" fill="none" stroke="#f8fafc" strokeWidth="2" strokeLinejoin="round" />
        <rect x="-6" y="-3" width="5" height="5" fill="#fbbf24" className="ventana-encendida" />
        <rect x="2" y="0" width="5" height="8" fill="#451a03" />
      </g>
      <text x="34" y="126" textAnchor="middle" fontSize="10" fill="#cbd5e1" fontFamily="system-ui, sans-serif">
        {etiquetaCiudad(ciudad)}
      </text>

      {/* Taller del Polo Norte */}
      <g transform="translate(262 44)">
        <ellipse cx="0" cy="10" rx="20" ry="3" fill="#e2e8f0" opacity="0.25" />
        <rect x="-13" y="-7" width="26" height="16" fill="#7c2d12" />
        <path d="M-17 -6 L0 -20 L17 -6 Z" fill="#3b1f3a" />
        <path d="M-17 -6 L0 -20 L17 -6" fill="none" stroke="#f8fafc" strokeWidth="2.4" strokeLinejoin="round" />
        <rect x="-9" y="-2" width="6" height="5" fill="#fbbf24" className="ventana-encendida" />
        <rect x="3" y="-2" width="6" height="5" fill="#fbbf24" className="ventana-encendida" />
        <rect x="20" y="-20" width="3" height="29" fill="#f8fafc" />
        <path d="M20 -16 L23 -19 V-15 L20 -12 Z M20 -8 L23 -11 V-7 L20 -4 Z M20 0 L23 -3 V1 L20 4 Z" fill="#dc2626" />
        <path d="M21.5 -28 l1.6 3.4 3.7 .4 -2.8 2.5 .8 3.6 -3.3 -1.9 -3.3 1.9 .8 -3.6 -2.8 -2.5 3.7 -.4 Z" fill="#fde68a" className="estrella-polo" />
      </g>
      <text x="262" y="72" textAnchor="middle" fontSize="10" fontWeight="600" fill="#fde68a" fontFamily="system-ui, sans-serif">
        Polo Norte
      </text>

      {/* Sobre que viaja */}
      <g ref={marcadorRef} transform="translate(34 100)">
        <circle cx="-9" cy="2" r="1.4" fill="#fde68a" opacity="0.6" />
        <circle cx="-14" cy="4" r="1" fill="#fde68a" opacity="0.4" />
        <g className="sobre-viajero">
          <rect x="-8" y="-5.5" width="16" height="11" rx="1.2" fill="#fffdf8" />
          <path d="M-8 -5.5 L0 1 L8 -5.5" fill="none" stroke="#cdb48a" strokeWidth="1.1" />
          <circle cx="0" cy="1" r="2.1" fill="#b91c1c" />
        </g>
      </g>
    </svg>
  );
}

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
 * cae el sello de cera y el sobre despega entre destellos mientras el trineo
 * cruza el cielo. Después, un mapa muestra el sobre viajando de tu ciudad al
 * Polo Norte.
 * Si la respuesta tarda, los mensajes cuentan lo que hace Santa.
 */
export function EscenaEnvio({ ciudad = "" }: { ciudad?: string }) {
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
      {ESTRELLAS.map(([x, y, retraso], i) => (
        <span
          key={i}
          aria-hidden="true"
          className="star-twinkle absolute h-1 w-1 rounded-full bg-amber-100"
          style={{ left: `${x}%`, top: `${y}%`, "--twinkle-duration": "2.6s", "--twinkle-delay": `${retraso}s` } as CSSProperties}
        />
      ))}
      <Trineo />
      <Sobre />
      <Chispas />
      <RutaAlPolo paso={paso} ciudad={ciudad} />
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
