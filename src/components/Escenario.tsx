"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";

const ANCHO = 1440;
const ALTO = 260;

/** Aurora boreal: bandas verdes y moradas que ondulan en la parte alta del cielo. */
export function Aurora() {
  return (
    <div
      aria-hidden="true"
      className="print-hide pointer-events-none absolute inset-x-0 top-0 h-[30rem] overflow-hidden"
    >
      <div className="aurora-banda aurora-banda-1" />
      <div className="aurora-banda aurora-banda-2" />
      <div className="aurora-banda aurora-banda-3" />
    </div>
  );
}

/* ---------- Piezas del paisaje (coordenadas del viewBox 1440 × 260) ---------- */

function Pino({ x, base, alto, color, nieve = true }: { x: number; base: number; alto: number; color: string; nieve?: boolean }) {
  const ancho = alto * 0.62;
  const niveles = 3;
  const partes: ReactNode[] = [];
  for (let i = 0; i < niveles; i++) {
    const cima = base - alto + (alto * 0.28 * i);
    const abajo = base - alto * 0.12 - (alto * 0.22 * (niveles - 1 - i));
    const mitad = (ancho / 2) * (0.6 + 0.2 * i);
    partes.push(
      <path key={`n${i}`} d={`M${x} ${cima} L${x + mitad} ${abajo} H${x - mitad} Z`} fill={color} />
    );
    if (nieve) {
      partes.push(
        <path
          key={`s${i}`}
          d={`M${x} ${cima} L${x + mitad * 0.45} ${cima + (abajo - cima) * 0.45} Q${x} ${cima + (abajo - cima) * 0.32} ${x - mitad * 0.45} ${cima + (abajo - cima) * 0.45} Z`}
          fill="#e2e8f0"
          opacity="0.85"
        />
      );
    }
  }
  partes.push(<rect key="t" x={x - alto * 0.05} y={base - alto * 0.12} width={alto * 0.1} height={alto * 0.12} fill="#2b1d16" />);
  return <g>{partes}</g>;
}

function Casa({ x, base, ancho, alto, color, retraso }: { x: number; base: number; ancho: number; alto: number; color: string; retraso: number }) {
  const techo = alto * 0.55;
  const estiloVentana = (extra: number) => ({ animationDelay: `${retraso + extra}s` }) as CSSProperties;
  return (
    <g>
      <rect x={x + ancho * 0.62} y={base - alto - techo * 0.75} width={ancho * 0.12} height={techo * 0.6} fill="#3a2a2a" />
      <rect x={x} y={base - alto} width={ancho} height={alto} fill={color} />
      <path d={`M${x - 6} ${base - alto + 2} L${x + ancho / 2} ${base - alto - techo} L${x + ancho + 6} ${base - alto + 2} Z`} fill="#2a1f33" />
      <path
        d={`M${x - 7} ${base - alto + 2} L${x + ancho / 2} ${base - alto - techo} L${x + ancho + 7} ${base - alto + 2} L${x + ancho + 2} ${base - alto + 6} Q${x + ancho * 0.75} ${base - alto - 2} ${x + ancho / 2} ${base - alto - techo + 7} Q${x + ancho * 0.25} ${base - alto - 2} ${x - 2} ${base - alto + 6} Z`}
        fill="#f1f5f9"
      />
      <rect className="ventana-encendida" style={estiloVentana(0)} x={x + ancho * 0.14} y={base - alto * 0.72} width={ancho * 0.22} height={alto * 0.3} rx="1.5" fill="#fbbf24" />
      <rect className="ventana-encendida" style={estiloVentana(1.3)} x={x + ancho * 0.64} y={base - alto * 0.72} width={ancho * 0.22} height={alto * 0.3} rx="1.5" fill="#fcd34d" />
      <rect x={x + ancho * 0.41} y={base - alto * 0.5} width={ancho * 0.18} height={alto * 0.5} fill="#1c1210" />
    </g>
  );
}

function TallerDeSanta({ x, base }: { x: number; base: number }) {
  return (
    <g>
      {/* Humo de la chimenea */}
      <g className="humo" opacity="0.5">
        <circle cx={x + 74} cy={base - 92} r="5" fill="#cbd5e1" />
        <circle cx={x + 80} cy={base - 103} r="6.5" fill="#cbd5e1" />
        <circle cx={x + 76} cy={base - 116} r="8" fill="#cbd5e1" />
      </g>
      <rect x={x + 68} y={base - 86} width="12" height="22" fill="#4a1d1d" />
      {/* Edificio */}
      <rect x={x} y={base - 52} width="110" height="52" fill="#5b1a1a" />
      <path d={`M${x - 10} ${base - 50} L${x + 55} ${base - 86} L${x + 120} ${base - 50} Z`} fill="#2d1530" />
      <path d={`M${x - 11} ${base - 50} L${x + 55} ${base - 87} L${x + 121} ${base - 50} L${x + 114} ${base - 46} Q${x + 85} ${base - 60} ${x + 55} ${base - 78} Q${x + 25} ${base - 60} ${x - 4} ${base - 46} Z`} fill="#f8fafc" />
      {/* Ventanas y puerta */}
      <rect className="ventana-encendida" x={x + 12} y={base - 40} width="18" height="16" rx="2" fill="#fbbf24" />
      <rect className="ventana-encendida" style={{ animationDelay: "1.7s" }} x={x + 80} y={base - 40} width="18" height="16" rx="2" fill="#fbbf24" />
      <path d={`M${x + 44} ${base} V${base - 30} Q${x + 55} ${base - 40} ${x + 66} ${base - 30} V${base} Z`} fill="#2b1810" />
      <circle cx={x + 55} cy={base - 64} r="7" fill="#fde68a" className="ventana-encendida" style={{ animationDelay: "0.8s" }} />
      {/* Corona en la puerta */}
      <circle cx={x + 55} cy={base - 22} r="5" fill="none" stroke="#166534" strokeWidth="2.5" />
      <circle cx={x + 55} cy={base - 17} r="1.5" fill="#dc2626" />
      {/* Poste del Polo Norte */}
      <rect x={x + 150} y={base - 74} width="6" height="74" fill="#f8fafc" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${x + 150} ${base - 70 + i * 12} L${x + 156} ${base - 76 + i * 12} V${base - 70 + i * 12} L${x + 150} ${base - 64 + i * 12} Z`} fill="#dc2626" />
      ))}
      <circle cx={x + 153} cy={base - 78} r="6" fill="#fbbf24" className="ventana-encendida" />
      <rect x={x + 158} y={base - 62} width="34" height="11" rx="1.5" fill="#f8fafc" />
      <text x={x + 175} y={base - 54} textAnchor="middle" fontSize="7" fontWeight="700" fill="#7f1d1d" fontFamily="Georgia, serif">
        POLO N.
      </text>
    </g>
  );
}

/** Cimas de las montañas lejanas, con su nevada. */
const CIMAS: [number, number][] = [
  [0, 150], [120, 98], [210, 140], [330, 72], [450, 135], [560, 92], [680, 150],
  [800, 82], [930, 140], [1040, 76], [1170, 135], [1290, 92], [1440, 140],
];

function trazoMontanas(): string {
  return `M${CIMAS.map(([x, y]) => `${x} ${y}`).join(" L")} V${ALTO} H0 Z`;
}

function trazoNevadas(): string {
  return CIMAS.slice(1, -1)
    .filter((_, i) => i % 2 === 0)
    .map(([x, y]) => `M${x - 26} ${y + 16} L${x} ${y} L${x + 27} ${y + 17} L${x + 14} ${y + 13} L${x + 6} ${y + 20} L${x - 4} ${y + 13} L${x - 14} ${y + 19} Z`)
    .join(" ");
}

/** Capa que se desplaza según el avance del scroll (variable CSS --avance, de 0 a 1). */
function Capa({ desplazamiento, children }: { desplazamiento: number; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 will-change-transform"
      style={{ transform: `translate3d(0, calc((1 - var(--avance, 1)) * ${desplazamiento}px), 0)` }}
    >
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
      >
        {children}
      </svg>
    </div>
  );
}

/**
 * Paisaje nevado al pie de la página: montañas, el taller de Santa y un pueblito.
 * Tres capas con efecto de profundidad al desplazarse (desactivado si se pide menos movimiento).
 */
export function Paisaje() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nodo = ref.current;
    if (!nodo || prefiereMenosMovimiento()) return;

    let marco = 0;
    const actualizar = () => {
      marco = 0;
      const maximo = document.documentElement.scrollHeight - window.innerHeight;
      const avance = maximo > 0 ? Math.min(1, Math.max(0, window.scrollY / maximo)) : 1;
      nodo.style.setProperty("--avance", avance.toFixed(3));
    };
    const programar = () => {
      if (!marco) marco = window.requestAnimationFrame(actualizar);
    };

    actualizar();
    window.addEventListener("scroll", programar, { passive: true });
    window.addEventListener("resize", programar);
    return () => {
      window.removeEventListener("scroll", programar);
      window.removeEventListener("resize", programar);
      if (marco) window.cancelAnimationFrame(marco);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="print-hide pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden select-none sm:h-56 lg:h-64"
    >
      {/* Lejos: montañas */}
      <Capa desplazamiento={46}>
        <path d={trazoMontanas()} fill="#16294f" />
        <path d={trazoNevadas()} fill="#c7d2fe" opacity="0.45" />
      </Capa>

      {/* Medio: colinas, pinos y el taller */}
      <Capa desplazamiento={26}>
        <path
          d={`M0 192 C200 152 380 170 520 182 C700 196 820 150 1000 160 C1160 170 1300 140 ${ANCHO} 166 V${ALTO} H0 Z`}
          fill="#22396a"
        />
        <path
          d="M0 192 C200 152 380 170 520 182 C700 196 820 150 1000 160 C1160 170 1300 140 1440 166"
          stroke="#cbd5e1"
          strokeOpacity="0.35"
          strokeWidth="3"
          fill="none"
        />
        <TallerDeSanta x={1080} base={166} />
        {[60, 95, 420, 455, 610, 760, 795, 1360, 1400].map((x, i) => (
          <Pino key={x} x={x} base={i % 2 ? 186 : 182} alto={i % 3 === 0 ? 44 : 34} color="#10234a" />
        ))}
      </Capa>

      {/* Cerca: nieve, pueblito y pinos */}
      <Capa desplazamiento={10}>
        <path
          d={`M0 226 C240 200 420 214 640 222 C860 230 1060 205 1260 212 C1350 215 1400 220 ${ANCHO} 218 V${ALTO} H0 Z`}
          fill="#dfe7f3"
        />
        <path
          d={`M0 240 C300 228 520 236 760 242 C980 248 1200 232 ${ANCHO} 238 V${ALTO} H0 Z`}
          fill="#c9d5e8"
        />
        <Casa x={150} base={214} ancho={54} alto={34} color="#1c2d55" retraso={0} />
        <Casa x={228} base={211} ancho={44} alto={28} color="#4a1f2e" retraso={0.9} />
        <Casa x={318} base={214} ancho={50} alto={32} color="#1f3d33" retraso={2.1} />
        <Casa x={880} base={222} ancho={52} alto={34} color="#4a1f2e" retraso={0.4} />
        <Casa x={958} base={219} ancho={44} alto={28} color="#1c2d55" retraso={1.6} />
        {[30, 115, 400, 540, 690, 830, 1030, 1190, 1310, 1420].map((x, i) => (
          <Pino key={x} x={x} base={i % 2 ? 230 : 226} alto={i % 3 === 0 ? 62 : 48} color="#0b2a24" />
        ))}
      </Capa>
    </div>
  );
}
