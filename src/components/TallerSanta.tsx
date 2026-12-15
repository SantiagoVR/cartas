"use client";

import { useEffect, useRef } from "react";
import { variablesLuz } from "@/components/Luces";

/*
 * Pie de página: el taller de Santa con personajes que interactúan.
 * Todo es SVG animado con CSS (clases .ta-* en globals.css) sobre una línea de
 * tiempo común de 12 s, para que las acciones coincidan:
 *  - Un elfo sale del taller con un regalo, lo lanza al trineo y regresa.
 *  - Cuando el regalo cae, Santa saluda y dice «¡Jo, jo, jo!».
 *  - Otro elfo le da una zanahoria a Rodolfo, que come y suelta un corazón.
 *  - La señora Claus se asoma por la ventana redonda.
 *  - Un elfo martilla un juguete y, a la derecha, dos elfos juegan con nieve.
 * Coordenadas del viewBox 1200 × 300; el suelo está en y = 268.
 */

const ANCHO = 1200;
const ALTO = 300;
const SUELO = 268;

/* ---------- Personajes (origen en los pies, mirando a la derecha) ---------- */

function Elfo({
  gorro = "#15803d",
  tunica = "#16a34a",
  brazos = "abajo",
}: {
  gorro?: string;
  tunica?: string;
  brazos?: "abajo" | "adelante";
}) {
  return (
    <g>
      {/* Zapatos puntiagudos */}
      <path d="M-8 0 H-1 V-3 H-6 Q-9 -3 -10 -6 Q-11 -1 -8 0 Z" fill="#7c2d12" />
      <path d="M1 0 H8 Q11 -1 10 -6 Q9 -3 6 -3 H1 Z" fill="#7c2d12" />
      {/* Medias de rayas */}
      <rect x="-5" y="-13" width="3.5" height="10" fill="#f8fafc" />
      <rect x="1.5" y="-13" width="3.5" height="10" fill="#f8fafc" />
      <path d="M-5 -11 H-1.5 M-5 -7 H-1.5 M1.5 -11 H5 M1.5 -7 H5" stroke="#dc2626" strokeWidth="1.6" />
      {/* Túnica con borde en zigzag */}
      <path d="M-10 -12 L-7 -15 L-4 -12 L-1 -15 L2 -12 L5 -15 L8 -12 L10 -13 L6 -30 L-6 -30 Z" fill={tunica} />
      <rect x="-8.5" y="-20" width="17" height="3" fill="#422006" />
      <rect x="-1.8" y="-20.6" width="3.6" height="4.2" fill="none" stroke="#fbbf24" strokeWidth="1" />
      {/* Brazos */}
      {brazos === "adelante" ? (
        <g className="ta-pieza ta-brazos-lanza">
          <path d="M3 -28 L11 -25" stroke={tunica} strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="12" cy="-25" r="2" fill="#fcd9b6" />
        </g>
      ) : (
        <>
          <path d="M-5 -28 L-8 -19" stroke={tunica} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M5 -28 L8 -19" stroke={tunica} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="-8.4" cy="-18" r="1.9" fill="#fcd9b6" />
          <circle cx="8.4" cy="-18" r="1.9" fill="#fcd9b6" />
        </>
      )}
      {/* Cabeza */}
      <path d="M-6 -37 L-12 -41 L-6.5 -33 Z M6 -37 L12 -41 L6.5 -33 Z" fill="#fcd9b6" />
      <circle cx="0" cy="-36" r="7" fill="#fcd9b6" />
      <circle cx="-3.6" cy="-33.6" r="1.6" fill="#fda4af" opacity="0.8" />
      <circle cx="3.6" cy="-33.6" r="1.6" fill="#fda4af" opacity="0.8" />
      <circle cx="-2.4" cy="-37" r="0.9" fill="#1f2937" />
      <circle cx="2.4" cy="-37" r="0.9" fill="#1f2937" />
      <path d="M-2 -33 Q0 -31.4 2 -33" stroke="#9a3412" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      {/* Gorro con cascabel */}
      <path d="M-8 -40 Q-3 -62 15 -60 Q5 -55 8 -40 Z" fill={gorro} />
      <rect x="-8.5" y="-42" width="17" height="3.4" rx="1.7" fill="#f8fafc" />
      <circle cx="15.5" cy="-60" r="2.2" fill="#fbbf24" />
    </g>
  );
}

function Santa() {
  return (
    <g>
      {/* Botas y pantalón */}
      <rect x="-13" y="-7" width="11" height="7" rx="2" fill="#111827" />
      <rect x="2" y="-7" width="11" height="7" rx="2" fill="#111827" />
      <rect x="-11" y="-21" width="22" height="15" fill="#b91c1c" />
      {/* Brazo con la lista (se mece) */}
      <path d="M-15 -50 Q-22 -42 -21 -33" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" fill="none" />
      <g className="ta-pieza ta-lista">
        <rect x="-30" y="-36" width="13" height="30" rx="1.5" fill="#fef3c7" stroke="#d6b48a" strokeWidth="0.8" />
        <path d="M-27.5 -31 H-19.5 M-27.5 -27 H-19.5 M-27.5 -23 H-21 M-27.5 -19 H-19.5 M-27.5 -15 H-22 M-27.5 -11 H-19.5" stroke="#b45309" strokeWidth="0.8" opacity="0.7" />
        <ellipse cx="-23.5" cy="-6" rx="6.5" ry="2" fill="#f5deb3" />
      </g>
      <circle cx="-21" cy="-33" r="3.2" fill="#fcd9b6" />
      {/* Cuerpo */}
      <ellipse cx="0" cy="-36" rx="19" ry="21" fill="#dc2626" />
      <rect x="-19" y="-24" width="38" height="6" rx="3" fill="#f8fafc" />
      <rect x="-1.6" y="-55" width="3.2" height="32" fill="#f8fafc" />
      <rect x="-19" y="-40" width="38" height="6" fill="#1f2937" />
      <rect x="-5" y="-41.5" width="10" height="9" rx="1.5" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
      {/* Barba y cara */}
      <path d="M-12 -60 Q-15 -42 0 -38 Q15 -42 12 -60 Z" fill="#f8fafc" />
      <circle cx="0" cy="-63" r="10" fill="#fcd9b6" />
      <circle cx="-5.5" cy="-60" r="2.4" fill="#fda4af" opacity="0.8" />
      <circle cx="5.5" cy="-60" r="2.4" fill="#fda4af" opacity="0.8" />
      <path d="M-4.5 -65 Q-3.5 -66.5 -2.5 -65 M2.5 -65 Q3.5 -66.5 4.5 -65" stroke="#1f2937" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <circle cx="0" cy="-61" r="2" fill="#f9a8a8" />
      <path d="M-7 -57.5 Q-3.5 -60.5 0 -58 Q3.5 -60.5 7 -57.5 Q3.5 -55.5 0 -56.5 Q-3.5 -55.5 -7 -57.5 Z" fill="#f8fafc" />
      {/* Gorro */}
      <path d="M-11 -68 Q-2 -88 14 -81 L19 -72 Q9 -77 11 -68 Z" fill="#dc2626" />
      <rect x="-12" y="-71" width="24" height="5.5" rx="2.75" fill="#f8fafc" />
      <circle cx="19.5" cy="-72" r="3.6" fill="#f8fafc" />
      {/* Brazo que saluda */}
      <g className="ta-pieza ta-santa-brazo">
        <path d="M14 -50 Q22 -43 24 -34" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="24.5" cy="-32" r="3.4" fill="#fcd9b6" />
      </g>
    </g>
  );
}

function Reno({ rodolfo = false, cabeza = "ta-cabeza" }: { rodolfo?: boolean; cabeza?: string }) {
  return (
    <g>
      {/* Patas y pezuñas */}
      {[-15, -9, 8, 14].map((x) => (
        <g key={x}>
          <rect x={x} y="-18" width="3.4" height="16" rx="1" fill="#6b4423" />
          <rect x={x - 0.3} y="-3" width="4" height="3" rx="0.8" fill="#2b1d16" />
        </g>
      ))}
      {/* Cuerpo */}
      <ellipse cx="0" cy="-25" rx="23" ry="11" fill="#8b5a2b" />
      <ellipse cx="2" cy="-20" rx="15" ry="5" fill="#b07a45" />
      <circle cx="-22" cy="-29" r="3.4" fill="#f8fafc" />
      {/* Arnés con cascabel */}
      <path d="M-6 -35 Q-4 -24 -6 -15" stroke="#b91c1c" strokeWidth="3" fill="none" />
      <circle cx="-5" cy="-14" r="2" fill="#fbbf24" />
      {/* Cuello y cabeza: bajan a pastar o a comer */}
      <g className={`ta-pieza ${cabeza}`}>
        <path d="M13 -30 Q17 -40 22 -46 L28 -42 Q22 -36 20 -26 Z" fill="#8b5a2b" />
        <path d="M16 -36 Q20 -40 22 -44" stroke="#b91c1c" strokeWidth="2.6" fill="none" />
        <ellipse cx="27" cy="-47" rx="9" ry="6" fill="#8b5a2b" transform="rotate(-12 27 -47)" />
        <ellipse cx="34" cy="-44.5" rx="4.6" ry="3.6" fill="#a8723f" />
        <circle
          cx="37.5"
          cy="-45"
          r={rodolfo ? 2.9 : 2.2}
          fill={rodolfo ? "#ef4444" : "#3f2a1d"}
          className={rodolfo ? "ta-nariz" : undefined}
        />
        <circle cx="26" cy="-49.5" r="1.1" fill="#1f2937" />
        <path d="M21 -51 L16 -55 L21 -53 Z" fill="#6b4423" />
        {/* Astas */}
        <path
          d="M23 -52 Q21 -62 16 -66 M21 -59 Q17 -60 15 -58 M27 -53 Q29 -63 35 -66 M29 -60 Q33 -60 35 -58"
          stroke="#d6b48a"
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Pino({ x, alto, color = "#14532d" }: { x: number; alto: number; color?: string }) {
  const base = SUELO;
  const ancho = alto * 0.6;
  return (
    <g>
      <rect x={x - 3.5} y={base - alto * 0.14} width="7" height={alto * 0.14} fill="#3f2a1d" />
      {[0, 1, 2].map((i) => {
        const cima = base - alto + alto * 0.26 * i;
        const abajo = base - alto * 0.12 - alto * 0.2 * (2 - i);
        const mitad = (ancho / 2) * (0.6 + 0.2 * i);
        return (
          <g key={i}>
            <path d={`M${x} ${cima} L${x + mitad} ${abajo} H${x - mitad} Z`} fill={color} />
            <path
              d={`M${x} ${cima} L${x + mitad * 0.5} ${cima + (abajo - cima) * 0.5} Q${x} ${cima + (abajo - cima) * 0.36} ${x - mitad * 0.5} ${cima + (abajo - cima) * 0.5} Z`}
              fill="#f1f5f9"
              opacity="0.9"
            />
          </g>
        );
      })}
    </g>
  );
}

function Regalo({ x, y, ancho, alto, color, lazo }: { x: number; y: number; ancho: number; alto: number; color: string; lazo: string }) {
  return (
    <g>
      <rect x={x} y={y} width={ancho} height={alto} rx="1.5" fill={color} />
      <rect x={x + ancho / 2 - 1.5} y={y} width="3" height={alto} fill={lazo} />
      <rect x={x} y={y + alto / 2 - 1.5} width={ancho} height="3" fill={lazo} />
      <path d={`M${x + ancho / 2} ${y} q-5 -6 -7 -1 q3 2 7 1 q5 -6 7 -1 q-3 2 -7 1`} fill={lazo} />
    </g>
  );
}

/* ---------- Escenario ---------- */

/** Focos de la guirnalda bajo el alero del taller (siguen el modo del botón 💡). */
const FOCOS_TALLER = Array.from({ length: 17 }, (_, i) => {
  const x = 224 + i * 14.5;
  const y = 182 + (i % 2 === 0 ? 0 : 4);
  const colores = ["#f87171", "#fbbf24", "#34d399", "#60a5fa"];
  return { x, y, color: colores[i % colores.length] };
});

function Taller() {
  return (
    <g>
      {/* Humo de la chimenea */}
      <g className="humo" opacity="0.6">
        <circle cx="409" cy="92" r="6" fill="#cbd5e1" />
        <circle cx="414" cy="79" r="8" fill="#cbd5e1" />
        <circle cx="408" cy="63" r="10" fill="#cbd5e1" />
      </g>
      <rect x="400" y="106" width="18" height="46" fill="#7f1d1d" />
      <rect x="396" y="101" width="26" height="7" rx="1.5" fill="#4a1d1d" />
      <path d="M395 102 Q409 94 423 102 Z" fill="#f8fafc" />

      {/* Paredes de madera */}
      <rect x="230" y="172" width="230" height="96" fill="#7c2d12" />
      {[184, 196, 208, 220, 232, 244, 256].map((y) => (
        <path key={y} d={`M230 ${y} H460`} stroke="#000" strokeOpacity="0.14" strokeWidth="1" />
      ))}

      {/* Techo nevado */}
      <path d="M212 180 L345 91 L478 180 Z" fill="#f8fafc" />
      <path d="M345 91 L478 180 H452 Z" fill="#dbe4f0" />
      <path d="M216 180 H474 L470 186 H220 Z" fill="#3b1f3a" />
      {/* Carámbanos */}
      {[232, 262, 300, 388, 426, 458].map((x, i) => (
        <path key={x} d={`M${x} 186 l3 ${i % 2 ? 7 : 10} l3 -${i % 2 ? 7 : 10} Z`} fill="#e0f2fe" opacity="0.9" />
      ))}

      {/* Guirnalda de luces bajo el alero */}
      <path
        d="M222 181 Q229 187 236 182 Q244 188 251 183 Q258 189 266 183 Q273 189 280 183 Q288 189 295 183 Q302 189 309 183 Q317 189 324 183 Q331 189 338 183 Q346 189 353 183 Q360 189 367 183 Q375 189 382 183 Q389 189 396 183 Q404 189 411 183 Q418 189 425 183 Q433 189 440 183 Q447 189 454 183 Q461 189 468 181"
        stroke="#166534"
        strokeWidth="1.6"
        fill="none"
      />
      {FOCOS_TALLER.map((foco, i) => (
        <circle key={i} cx={foco.x} cy={foco.y + 3} r="2.8" fill={foco.color} className="luz" style={variablesLuz(i)} />
      ))}

      {/* Ventana redonda con la señora Claus */}
      <clipPath id="ta-ventana-redonda">
        <circle cx="345" cy="140" r="12" />
      </clipPath>
      <circle cx="345" cy="140" r="12" fill="#fde68a" className="ventana-encendida" />
      <g clipPath="url(#ta-ventana-redonda)">
        <g className="ta-senora">
          <circle cx="345" cy="148" r="8" fill="#f8fafc" />
          <circle cx="345" cy="139" r="3.4" fill="#e5e7eb" />
          <circle cx="345" cy="148" r="6" fill="#fcd9b6" />
          <circle cx="342.6" cy="147" r="1.6" fill="none" stroke="#92400e" strokeWidth="0.7" />
          <circle cx="347.4" cy="147" r="1.6" fill="none" stroke="#92400e" strokeWidth="0.7" />
          <path d="M343 151 Q345 152.6 347 151" stroke="#9a3412" strokeWidth="0.8" fill="none" />
          <rect x="336" y="154" width="18" height="10" fill="#dc2626" />
        </g>
      </g>
      <circle cx="345" cy="140" r="12" fill="none" stroke="#92400e" strokeWidth="3" />
      <path d="M345 128 V152 M333 140 H357" stroke="#92400e" strokeWidth="1.4" />

      {/* Letrero */}
      <rect x="281" y="192" width="128" height="17" rx="3" fill="#fef3c7" stroke="#92400e" strokeWidth="1.5" />
      <text x="345" y="204.2" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#7f1d1d" fontFamily="Georgia, serif" letterSpacing="0.4">
        TALLER DE SANTA
      </text>

      {/* Ventanas */}
      {[245, 413].map((x, i) => (
        <g key={x}>
          <rect x={x} y="212" width="32" height="26" rx="2" fill="#fbbf24" className="ventana-encendida" style={{ animationDelay: `${i * 1.4}s` }} />
          <path d={`M${x + 16} 212 V238 M${x} 225 H${x + 32}`} stroke="#7c2d12" strokeWidth="2" />
          <rect x={x - 3} y="237" width="38" height="4" rx="2" fill="#f8fafc" />
        </g>
      ))}

      {/* Puerta abierta con luz cálida */}
      <path d="M323 268 V236 Q345 214 367 236 V268 Z" fill="#78350f" />
      <path d="M327 268 V237 Q345 220 363 237 V268 Z" fill="#fbbf24" opacity="0.9" />
      <path d="M327 268 V237 Q345 220 363 237 V268 Z" fill="url(#ta-luz-puerta)" />
      <circle cx="345" cy="228" r="5.5" fill="none" stroke="#166534" strokeWidth="2.6" />
      <circle cx="345" cy="233" r="1.6" fill="#dc2626" />

      {/* Bastón de caramelo y regalos junto a la puerta */}
      <path d="M309 268 V240 Q309 233 302 233 Q296 233 296 239" stroke="#f8fafc" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M309 268 V240 Q309 233 302 233 Q296 233 296 239" stroke="#dc2626" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="3 4" />
      <Regalo x={374} y={252} ancho={16} alto={16} color="#2563eb" lazo="#fbbf24" />
      <Regalo x={392} y={256} ancho={12} alto={12} color="#dc2626" lazo="#f8fafc" />
      <Regalo x={378} y={240} ancho={11} alto={11} color="#16a34a" lazo="#fde68a" />
    </g>
  );
}

function Trineo() {
  return (
    <g>
      <path d="M556 268 H676 Q690 268 690 254" stroke="#fbbf24" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M574 268 V258 M660 268 V258" stroke="#fbbf24" strokeWidth="2.4" />
      <path d="M566 260 L560 222 Q560 208 576 208 L598 208 L602 228 L670 228 Q684 228 682 244 L678 260 Z" fill="#b91c1c" />
      <path d="M566 260 L560 222 Q560 208 576 208 L598 208 L602 228 L670 228 Q684 228 682 244 L678 260 Z" fill="none" stroke="#fbbf24" strokeWidth="2" />
      <path d="M576 244 Q590 236 604 244 Q618 252 632 244 Q646 236 660 244" stroke="#fbbf24" strokeWidth="1.4" fill="none" opacity="0.8" />
      {/* Montón de regalos */}
      <Regalo x={606} y={212} ancho={18} alto={16} color="#16a34a" lazo="#fbbf24" />
      <Regalo x={626} y={216} ancho={14} alto={12} color="#7c3aed" lazo="#f8fafc" />
      <Regalo x={642} y={210} ancho={20} alto={18} color="#2563eb" lazo="#f87171" />
      <ellipse cx="636" cy="228" rx="34" ry="3" fill="#7f1d1d" opacity="0.35" />
    </g>
  );
}

function Escena() {
  return (
    <svg
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ta-luz-puerta" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#f59e0b" stopOpacity="0.3" />
        </linearGradient>
      </defs>

      {/* Suelo nevado */}
      <path d="M0 262 C200 252 400 266 600 261 C800 256 1000 268 1200 259 V300 H0 Z" fill="#e8eef7" />
      <path d="M0 280 C300 272 700 288 1200 276 V300 H0 Z" fill="#d5dfee" />

      {/* Izquierda: poste del Polo Norte, pino y elfo en su banco */}
      <Pino x={36} alto={92} />
      <g>
        <rect x="87" y="186" width="7" height="82" fill="#f8fafc" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M87 ${192 + i * 13} L94 ${185 + i * 13} V${191 + i * 13} L87 ${198 + i * 13} Z`} fill="#dc2626" />
        ))}
        <circle cx="90.5" cy="183" r="6" fill="#fbbf24" className="ventana-encendida" />
        <rect x="96" y="198" width="56" height="13" rx="2" fill="#f8fafc" />
        <text x="124" y="207.3" textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#7f1d1d" fontFamily="Georgia, serif">
          POLO NORTE
        </text>
      </g>
      <g transform={`translate(160 ${SUELO})`}>
        <Elfo gorro="#b91c1c" tunica="#15803d" />
      </g>
      <g className="ta-pieza ta-martillo">
        <path d="M168 250 L178 236" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="173" y="230" width="12" height="7" rx="1" fill="#6b7280" transform="rotate(-34 179 233.5)" />
      </g>
      <g>
        <rect x="150" y="248" width="56" height="5" rx="1" fill="#92400e" />
        <path d="M154 253 V268 M202 253 V268" stroke="#78350f" strokeWidth="3" />
        {/* Trencito de madera */}
        <rect x="180" y="238" width="16" height="9" rx="1.5" fill="#dc2626" />
        <rect x="190" y="232" width="6" height="7" fill="#2563eb" />
        <circle cx="184" cy="247.5" r="2.2" fill="#1f2937" />
        <circle cx="193" cy="247.5" r="2.2" fill="#1f2937" />
      </g>
      <g className="ta-chispa-banco">
        <path d="M184 238 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z" fill="#fde68a" />
      </g>

      <Taller />

      {/* Santa con su lista: festeja cuando el regalo cae en el trineo */}
      <Trineo />
      <g transform={`translate(512 ${SUELO})`}>
        <g className="ta-pieza ta-santa-risa">
          <Santa />
        </g>
        <g className="ta-pieza ta-burbuja">
          <rect x="10" y="-122" width="76" height="24" rx="12" fill="#ffffff" stroke="#dc2626" strokeWidth="1.5" />
          <path d="M22 -99 L16 -88 L30 -99 Z" fill="#ffffff" />
          <path d="M22 -98.6 L16 -88 L30 -98.6" fill="none" stroke="#dc2626" strokeWidth="1.5" />
          <text x="48" y="-105.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="#b91c1c" fontFamily="Georgia, serif">
            ¡Jo, jo, jo!
          </text>
        </g>
      </g>

      {/* Elfo que lleva el regalo del taller al trineo */}
      <g transform={`translate(345 ${SUELO})`}>
        <g className="ta-elfo-viaje">
          <g className="ta-paso">
            <g className="ta-pieza ta-elfo-giro">
              <Elfo brazos="adelante" gorro="#dc2626" tunica="#16a34a" />
            </g>
          </g>
        </g>
      </g>
      <g className="ta-pieza ta-regalo-viaje">
        <Regalo x={350} y={234} ancho={14} alto={13} color="#dc2626" lazo="#fde68a" />
      </g>

      {/* Renos enganchados al trineo */}
      <path d="M682 240 Q750 236 846 236" stroke="#92400e" strokeWidth="2" fill="none" />
      {[704, 760, 816].map((x) => (
        <circle key={x} cx={x} cy="238" r="2.4" fill="#fbbf24" />
      ))}
      <g transform={`translate(724 ${SUELO})`}>
        <Reno cabeza="ta-cabeza" />
      </g>
      <g transform={`translate(778 ${SUELO})`}>
        <g className="ta-reno-salta">
          <Reno cabeza="ta-cabeza ta-cabeza-2" />
        </g>
      </g>
      <g transform={`translate(832 ${SUELO})`}>
        <Reno rodolfo cabeza="ta-rodolfo-cabeza" />
      </g>
      <g className="ta-pieza ta-corazon">
        <path d="M866 200 c-3 -5 -10 -3 -9 2 c1 4 9 9 9 9 s8 -5 9 -9 c1 -5 -6 -7 -9 -2 Z" fill="#f43f5e" />
      </g>

      {/* Elfo que le da una zanahoria a Rodolfo */}
      <g transform={`translate(890 ${SUELO}) scale(-1 1)`}>
        <g className="ta-elfo-salta">
          <Elfo brazos="adelante" gorro="#7c3aed" tunica="#0d9488" />
        </g>
      </g>
      <g className="ta-pieza ta-zanahoria">
        <path d="M864 241 L878 238.5 L878 244.5 Z" fill="#f97316" />
        <path d="M878 241.5 l5 -4 M878 241.5 l6 0 M878 241.5 l5 4" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* Derecha: muñeco de nieve y guerra de bolas de nieve */}
      <g>
        <circle cx="968" cy="252" r="17" fill="#f8fafc" />
        <circle cx="968" cy="225" r="12" fill="#f8fafc" />
        <circle cx="968" cy="204" r="9" fill="#f8fafc" />
        <rect x="960" y="189" width="16" height="4" fill="#1f2937" />
        <rect x="962" y="178" width="12" height="12" fill="#1f2937" />
        <circle cx="965" cy="202" r="1.2" fill="#1f2937" />
        <circle cx="971" cy="202" r="1.2" fill="#1f2937" />
        <path d="M968 205 L977 207 L968 208 Z" fill="#f97316" />
        <path d="M958 214 Q968 220 978 214 L978 218 Q968 224 958 218 Z" fill="#dc2626" />
        <path d="M976 216 L980 230" stroke="#dc2626" strokeWidth="4" />
        <circle cx="968" cy="222" r="1.4" fill="#1f2937" />
        <circle cx="968" cy="229" r="1.4" fill="#1f2937" />
      </g>
      <g transform={`translate(1030 ${SUELO})`}>
        <Elfo gorro="#2563eb" tunica="#16a34a" />
      </g>
      <g className="ta-bola">
        <circle cx="1040" cy="248" r="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
      </g>
      <g transform={`translate(1150 ${SUELO}) scale(-1 1)`}>
        <g className="ta-pieza ta-agacha">
          <Elfo gorro="#db2777" tunica="#b91c1c" />
        </g>
      </g>
      <g className="ta-pieza ta-nieve-golpe">
        <circle cx="1170" cy="244" r="4" fill="#ffffff" />
        <circle cx="1176" cy="240" r="3" fill="#ffffff" />
        <circle cx="1175" cy="248" r="2.6" fill="#ffffff" />
        <circle cx="1181" cy="244" r="2" fill="#ffffff" />
      </g>
      <Pino x={1188} alto={84} />
    </svg>
  );
}

/**
 * Pie de página con la escena animada del taller. Las animaciones se pausan
 * cuando la escena no está en pantalla, y con «reducir movimiento» se ve quieta.
 */
export function PieDePagina() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const nodo = ref.current;
    if (!nodo || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([entrada]) => {
      nodo.classList.toggle("pausado", !entrada.isIntersecting);
    });
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  return (
    <footer
      ref={ref}
      className="taller-escena print-hide pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-48 overflow-hidden select-none sm:h-64 lg:h-72"
    >
      <Escena />
      <p className="sr-only">
        El taller de Santa en el Polo Norte: los elfos llevan regalos al trineo, Rodolfo come una
        zanahoria y Santa saluda.
      </p>
      <p className="absolute inset-x-0 bottom-1.5 text-center text-[10px] font-medium tracking-wide text-slate-500 sm:bottom-2 sm:text-[11px]">
        Hecho con cariño en el taller del Polo Norte · El Buzón de Santa
      </p>
    </footer>
  );
}
