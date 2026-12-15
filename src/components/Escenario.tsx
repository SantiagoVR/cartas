"use client";

import { useEffect, useRef, type ReactNode } from "react";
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
 * Paisaje nevado al pie de la página: montañas, colinas y pinos. Al frente va
 * el taller animado de Santa (PieDePagina en TallerSanta.tsx).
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
      className="print-hide pointer-events-none absolute inset-x-0 bottom-0 h-48 overflow-hidden select-none sm:h-64 lg:h-72"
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
        {[30, 115, 1310, 1420].map((x, i) => (
          <Pino key={x} x={x} base={i % 2 ? 230 : 226} alto={i % 3 === 0 ? 62 : 48} color="#0b2a24" />
        ))}
      </Capa>
    </div>
  );
}
