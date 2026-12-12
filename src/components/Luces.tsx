"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";

/**
 * Luces navideñas: una tira a lo ancho de la página y un botón para elegir
 * cómo se animan. El modo se aplica con el atributo `data-luces` en un
 * contenedor; cada foco usa la clase `.luz` (ver globals.css).
 */

export const MODOS_LUCES = [
  { id: "centelleo", nombre: "Centelleo" },
  { id: "persecucion", nombre: "Persecución" },
  { id: "alternadas", nombre: "Alternadas" },
  { id: "ola", nombre: "Ola" },
  { id: "arcoiris", nombre: "Arcoíris" },
  { id: "fijas", nombre: "Fijas" },
] as const;

export type ModoLuces = (typeof MODOS_LUCES)[number]["id"];

const CLAVE = "buzon:luces";

function esModo(valor: unknown): valor is ModoLuces {
  return MODOS_LUCES.some((m) => m.id === valor);
}

/** Modo de las luces: el guardado, o "fijas" si el sistema pide reducir movimiento. */
export function useModoLuces() {
  const [modo, setModo] = useState<ModoLuces>("centelleo");

  useEffect(() => {
    let guardado: string | null = null;
    try {
      guardado = window.localStorage.getItem(CLAVE);
    } catch {
      // Sin acceso a localStorage: se usa el modo por defecto.
    }
    if (esModo(guardado)) setModo(guardado);
    else if (prefiereMenosMovimiento()) setModo("fijas");
  }, []);

  const siguiente = useCallback(() => {
    setModo((actual) => {
      const i = MODOS_LUCES.findIndex((m) => m.id === actual);
      const nuevo = MODOS_LUCES[(i + 1) % MODOS_LUCES.length].id;
      try {
        window.localStorage.setItem(CLAVE, nuevo);
      } catch {
        // La elección solo dura esta visita.
      }
      return nuevo;
    });
  }, []);

  return { modo, siguiente };
}

const COLORES = ["#f87171", "#fbbf24", "#34d399", "#60a5fa", "#f472b6"];

/** Variables por foco: índice, paridad y un valor pseudoaleatorio estable (para el centelleo). */
export function variablesLuz(i: number): CSSProperties {
  return {
    "--i": i,
    "--par": i % 2,
    "--r": ((i * 37) % 11) / 10,
  } as CSSProperties;
}

const NUM_FOCOS = 32;

/** Tira de luces que cuelga a lo ancho de la parte superior de la página. */
export function TiraDeLuces() {
  return (
    <div
      aria-hidden="true"
      className="print-hide pointer-events-none absolute inset-x-0 top-1.5 z-20 flex h-9"
    >
      {Array.from({ length: NUM_FOCOS }, (_, i) => {
        const color = COLORES[i % COLORES.length];
        // En celular se muestra un foco de cada dos para que no se amontonen.
        const soloEscritorio = i % 2 === 1;
        return (
          <div key={i} className={`relative h-full flex-1 ${soloEscritorio ? "hidden sm:block" : ""}`}>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-6 w-full">
              <path
                d="M0 3 Q50 23 100 3"
                stroke="#1f4d33"
                strokeWidth="1.6"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              className="absolute top-[10px] left-1/2 flex -translate-x-1/2 flex-col items-center"
              style={{ rotate: `${i % 3 === 0 ? -8 : i % 3 === 1 ? 6 : 0}deg` }}
            >
              <span className="h-[5px] w-[6px] rounded-[1px] bg-[#1f3d2b]" />
              <span
                className="luz luz-foco h-[14px] w-[9px]"
                style={{ ...variablesLuz(i), "--color": color } as CSSProperties}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}

const SEPARACION_MARCO = 44;
const MARGEN_ESQUINA = 26;

interface FocoMarco {
  x: number;
  y: number;
  /** 0 = apunta hacia abajo, 180 = arriba, 90 = izquierda, -90 = derecha. */
  giro: number;
}

/** Reparte focos a lo largo de un lado, dejando libres las esquinas redondeadas. */
function repartir(largo: number): number[] {
  const util = largo - MARGEN_ESQUINA * 2;
  if (util <= 0) return [];
  const n = Math.max(2, Math.floor(util / SEPARACION_MARCO) + 1);
  return Array.from({ length: n }, (_, k) => MARGEN_ESQUINA + (util * k) / (n - 1));
}

/** Posiciones en el sentido del reloj (arriba, derecha, abajo, izquierda) para que la persecución dé la vuelta. */
function focosDelMarco(ancho: number, alto: number): FocoMarco[] {
  const horizontales = repartir(ancho);
  const verticales = repartir(alto);
  return [
    ...horizontales.map((x) => ({ x, y: 0, giro: 180 })),
    ...verticales.map((y) => ({ x: ancho, y, giro: -90 })),
    ...[...horizontales].reverse().map((x) => ({ x, y: alto, giro: 0 })),
    ...[...verticales].reverse().map((y) => ({ x: 0, y, giro: 90 })),
  ];
}

/**
 * Marco de luces alrededor de un panel. Se coloca dentro del panel (que debe
 * tener `position: relative`); mide su tamaño para repartir los focos.
 */
export function MarcoDeLuces() {
  const ref = useRef<HTMLDivElement>(null);
  const [tamano, setTamano] = useState<{ ancho: number; alto: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const ancho = Math.round(el.offsetWidth);
      const alto = Math.round(el.offsetHeight);
      setTamano((prev) => (prev && prev.ancho === ancho && prev.alto === alto ? prev : { ancho, alto }));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const focos = tamano ? focosDelMarco(tamano.ancho, tamano.alto) : [];

  return (
    <div ref={ref} aria-hidden="true" className="print-hide pointer-events-none absolute -inset-[3px] z-[2]">
      <div className="absolute inset-0 rounded-[18px] border-2 border-[#1f4d33]/90" />
      {focos.map((f, i) => (
        <span
          key={i}
          className="absolute flex w-[9px] flex-col items-center"
          style={{
            left: f.x - 4.5,
            top: f.y,
            transformOrigin: "50% 0",
            transform: `rotate(${f.giro}deg)`,
          }}
        >
          <span className="h-[5px] w-[6px] rounded-[1px] bg-[#1f3d2b]" />
          <span
            className="luz luz-foco h-[13px] w-[9px]"
            style={{ ...variablesLuz(i), "--color": COLORES[i % COLORES.length] } as CSSProperties}
          />
        </span>
      ))}
    </div>
  );
}

/** Botón flotante que cambia la animación de las luces. */
export function BotonLuces({ modo, onCambiar }: { modo: ModoLuces; onCambiar: () => void }) {
  const nombre = MODOS_LUCES.find((m) => m.id === modo)?.nombre ?? "";
  const i = MODOS_LUCES.findIndex((m) => m.id === modo);
  const siguiente = MODOS_LUCES[(i + 1) % MODOS_LUCES.length].nombre;

  return (
    <>
    <button
      type="button"
      onClick={onCambiar}
      aria-label={`Luces: ${nombre}. Cambiar a ${siguiente}`}
      title={`Cambiar luces (siguiente: ${siguiente})`}
      className="print-hide fixed right-[60px] bottom-3 z-30 flex h-10 items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#0F1E3A]/90 px-3 text-sm font-semibold text-amber-100 shadow-lg shadow-black/40 backdrop-blur-md transition hover:scale-105 hover:border-amber-300/70 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:right-[68px] sm:bottom-4 sm:h-11"
    >
      <span key={modo} aria-hidden="true" className="foco-cambia text-lg">
        💡
      </span>
      <span className="hidden sm:inline">{nombre}</span>
    </button>
    <span className="sr-only" aria-live="polite">
      {`Luces en modo ${nombre}`}
    </span>
    </>
  );
}
