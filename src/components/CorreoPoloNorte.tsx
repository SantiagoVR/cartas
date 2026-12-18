"use client";

import dynamic from "next/dynamic";
import type { KeyboardEvent } from "react";
import { SnowCap } from "@/components/FestiveIcons";
import { MarcoDeLuces } from "@/components/Luces";
import { Postal } from "@/components/Postal";
import { SobreReciente } from "@/components/SobreReciente";
import { DIAS_RETENCION, type CartaPublica } from "@/lib/cartas";

/** La escena de envío solo se ve al enviar: se descarga aparte y la página la precarga. */
export const cargarEscenaEnvio = () => import("@/components/EscenaEnvio");
const EscenaEnvio = dynamic(() => cargarEscenaEnvio().then((m) => m.EscenaEnvio), {
  ssr: false,
  loading: () => <div className="min-h-[380px] rounded-xl border border-dashed border-amber-300/30" />,
});

export type Pestana = "postal" | "recientes";

export const PESTANAS: Pestana[] = ["postal", "recientes"];

export interface EstadoRecientes {
  cartas: CartaPublica[];
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
}

/**
 * Panel derecho: pestañas «Postal de Santa» (escena de envío, postal o estado
 * vacío) y «Cartas recientes» (sobres con las cartas publicadas).
 */
export function CorreoPoloNorte({
  tabActiva,
  onSeleccionarPestana,
  enviando,
  ciudadEnvio,
  postalActual,
  postalNueva,
  recientes,
  onAbrirPostal,
}: {
  tabActiva: Pestana;
  onSeleccionarPestana: (pestana: Pestana) => void;
  enviando: boolean;
  /** Ciudad de la carta que se está enviando, para el mapa de la escena de envío. */
  ciudadEnvio: string;
  postalActual: CartaPublica | null;
  /** true si la postal actual es una respuesta recién llegada (se anima al abrirla). */
  postalNueva: boolean;
  recientes: EstadoRecientes;
  onAbrirPostal: (carta: CartaPublica) => void;
}) {
  /** Navegación de pestañas con teclado (patrón WAI-ARIA): flechas, Inicio y Fin. */
  function manejarTeclasPestanas(e: KeyboardEvent<HTMLDivElement>) {
    const actual = PESTANAS.indexOf(tabActiva);
    let siguiente: number;
    switch (e.key) {
      case "ArrowRight":
        siguiente = (actual + 1) % PESTANAS.length;
        break;
      case "ArrowLeft":
        siguiente = (actual - 1 + PESTANAS.length) % PESTANAS.length;
        break;
      case "Home":
        siguiente = 0;
        break;
      case "End":
        siguiente = PESTANAS.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    onSeleccionarPestana(PESTANAS[siguiente]);
    document.getElementById(`tab-${PESTANAS[siguiente]}`)?.focus();
  }

  return (
    <section
      aria-labelledby="titulo-buzon"
      style={{ animationDelay: "150ms" }}
      className="animate-fade-up print-postcard-wrapper relative rounded-2xl border border-amber-300/20 bg-[#0F1E3A]/90 p-5 shadow-2xl shadow-black/35 backdrop-blur-md sm:p-7 lg:col-span-6"
    >
      <SnowCap />
      <MarcoDeLuces />
      <div className="print-hide mb-5 flex flex-col gap-3 border-b border-amber-200/15 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <h2
          id="titulo-buzon"
          className="subrayado-dibuja font-serif text-xl font-bold text-amber-100 sm:text-2xl"
        >
          Correo del Polo Norte
        </h2>

        {/* Pestañas */}
        <div
          role="tablist"
          aria-label="Opciones del correo del Polo Norte"
          onKeyDown={manejarTeclasPestanas}
          className="inline-flex rounded-xl border border-amber-200/15 bg-[#091328] p-1"
        >
          {PESTANAS.map((pestana) => {
            const activa = tabActiva === pestana;
            return (
              <button
                key={pestana}
                id={`tab-${pestana}`}
                role="tab"
                type="button"
                aria-selected={activa}
                aria-controls={`panel-${pestana}`}
                tabIndex={activa ? 0 : -1}
                onClick={() => onSeleccionarPestana(pestana)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:text-sm ${
                  activa
                    ? "bg-amber-400 text-[#091328] shadow-xs"
                    : "text-slate-300 hover:text-amber-100"
                }`}
              >
                {pestana === "postal"
                  ? "Postal de Santa"
                  : `Cartas recientes (${recientes.cartas.length})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenido de pestaña: Postal de Santa */}
      <div
        id="panel-postal"
        role="tabpanel"
        aria-labelledby="tab-postal"
        hidden={tabActiva !== "postal"}
      >
        {enviando ? (
          <EscenaEnvio ciudad={ciudadEnvio} />
        ) : postalActual ? (
          <Postal
            key={`${postalActual.id}-${postalNueva ? "nueva" : "vista"}`}
            carta={postalActual}
            animar={postalNueva}
          />
        ) : (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-amber-300/25 bg-[#091328]/70 p-6 text-center">
            <span aria-hidden="true" className="flotar mb-3 text-4xl">
              📮
            </span>
            <h3 className="font-serif text-lg font-bold text-amber-100">
              Tu postal aparecerá aquí
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-slate-300">
              Escribe tu carta y presiona{" "}
              <strong className="text-amber-300">
                Enviar carta al Polo Norte
              </strong>{" "}
              para recibir la respuesta de Santa.
            </p>
          </div>
        )}
      </div>

      {/* Contenido de pestaña: Cartas recientes */}
      <div
        id="panel-recientes"
        role="tabpanel"
        aria-labelledby="tab-recientes"
        hidden={tabActiva !== "recientes"}
      >
        {recientes.error ? (
          <div
            role="alert"
            className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-red-400/40 bg-red-950/40 p-6 text-center"
          >
            <p className="text-sm font-semibold text-red-200">
              {recientes.error}
            </p>
            <button
              type="button"
              onClick={() => void recientes.recargar()}
              disabled={recientes.cargando}
              className="mt-4 inline-flex items-center rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-[#091328] transition hover:bg-amber-300 disabled:opacity-60"
            >
              {recientes.cargando ? "Reintentando..." : "Reintentar"}
            </button>
          </div>
        ) : recientes.cargando && recientes.cartas.length === 0 ? (
          <div className="flex min-h-[320px] items-center justify-center text-sm text-slate-300">
            Consultando el archivo del buzón...
          </div>
        ) : recientes.cartas.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-amber-300/25 bg-[#091328]/70 p-6 text-center">
            <span aria-hidden="true" className="mb-3 text-4xl">
              ❄️
            </span>
            <h3 className="font-serif text-lg font-bold text-amber-100">
              Aún no hay cartas en el buzón
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-slate-300">
              Sé la primera persona en enviar una carta al Polo Norte
              hoy.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-xs leading-5 text-slate-400">
              Mostramos solo cartas revisadas por los elfos, con el nombre de pila y la ciudad.
              Se borran a los {DIAS_RETENCION} días.
            </p>
            <ul className="night-scrollbar max-h-[520px] space-y-4 overflow-y-auto px-1 pt-3 pb-2">
              {recientes.cartas.map((item, indice) => (
                <SobreReciente
                  key={item.id}
                  indice={indice}
                  carta={item}
                  abierta={postalActual?.id === item.id}
                  onVer={() => onAbrirPostal(item)}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
