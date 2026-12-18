"use client";

import { useEffect, useState } from "react";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";
import { temporadaLocal } from "@/lib/temporada";

const DIA_MS = 24 * 60 * 60 * 1000;

interface Estado {
  dias: number;
  /** Después del 25 de diciembre se cuenta hacia la próxima Nochebuena. */
  proxima: boolean;
  /** Solo para el 24 y el 25 de diciembre. */
  mensaje?: string;
}

/** Calcula cuánto falta para Nochebuena (24 de diciembre) según la fecha local. */
function calcular(ahora: Date): Estado {
  const anio = ahora.getFullYear();
  const mes = ahora.getMonth();
  const dia = ahora.getDate();

  if (mes === 11 && dia === 24) return { dias: 0, proxima: false, mensaje: "¡Hoy es Nochebuena!" };
  if (mes === 11 && dia === 25) return { dias: 0, proxima: false, mensaje: "¡Feliz Navidad!" };

  const hoy = Date.UTC(anio, mes, dia);
  let nochebuena = Date.UTC(anio, 11, 24);
  if (hoy > nochebuena) nochebuena = Date.UTC(anio + 1, 11, 24);
  const dias = Math.round((nochebuena - hoy) / DIA_MS);

  return { dias, proxima: temporadaLocal(ahora) === "despues" };
}

const DURACION_CONTEO_MS = 1100;

/** "días para Nochebuena" o "día para la próxima Nochebuena" (sin la cifra). */
function frase({ dias, proxima }: Estado): string {
  return `${dias === 1 ? "día" : "días"} para ${proxima ? "la próxima " : ""}Nochebuena`;
}

/**
 * Cifra que cuenta desde 0 hasta `valor` al aparecer (con aceleración que frena
 * al final) y rebota al llegar. Con movimiento reducido se muestra directo.
 */
function CifraAnimada({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(() => (prefiereMenosMovimiento() ? valor : 0));
  const [llego, setLlego] = useState(false);

  useEffect(() => {
    if (prefiereMenosMovimiento()) {
      setMostrado(valor);
      return;
    }
    let marco = 0;
    const inicio = performance.now();
    setLlego(false);
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / DURACION_CONTEO_MS);
      const suavizado = 1 - Math.pow(1 - t, 3);
      setMostrado(Math.round(valor * suavizado));
      if (t < 1) marco = window.requestAnimationFrame(paso);
      else setLlego(true);
    };
    marco = window.requestAnimationFrame(paso);
    return () => window.cancelAnimationFrame(marco);
  }, [valor]);

  return (
    <span className={`font-serif text-2xl leading-none font-bold text-amber-200 tabular-nums ${llego ? "cifra-llega" : ""}`}>
      {mostrado}
    </span>
  );
}

/**
 * Insignia con la cuenta regresiva a Nochebuena.
 * Se calcula en el navegador (después de montar) para usar la fecha local
 * y no la del momento en que se generó la página.
 */
export function CuentaRegresiva() {
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    const actualizar = () => setEstado(calcular(new Date()));
    actualizar();
    // Se revisa cada minuto para cambiar de día a medianoche sin recargar.
    const intervalo = window.setInterval(actualizar, 60_000);
    return () => window.clearInterval(intervalo);
  }, []);

  return (
    <div
      className="mx-auto mt-4 inline-flex min-h-10 items-center gap-3 rounded-2xl border border-emerald-300/25 bg-emerald-950/40 px-4 py-1.5 text-emerald-100 backdrop-blur-xs"
    >
      <span aria-hidden="true" className="text-xl">
        🎄
      </span>
      {estado ? (
        <>
          {/* El lector de pantalla lee la frase completa una vez, no la cifra mientras cuenta. */}
          <span className="sr-only">
            {estado.dias > 0 ? `${estado.dias} ${frase(estado)}` : estado.mensaje}
          </span>
          <span aria-hidden="true" className="flex items-baseline gap-2 text-sm font-semibold">
            {estado.dias > 0 && <CifraAnimada valor={estado.dias} />}
            <span>{estado.dias > 0 ? frase(estado) : estado.mensaje}</span>
          </span>
        </>
      ) : (
        <span className="text-sm font-semibold text-emerald-100/70">
          Contando los días para Nochebuena…
        </span>
      )}
    </div>
  );
}
