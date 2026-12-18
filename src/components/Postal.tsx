"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SantaIlustrado } from "@/components/Santas";
import { Matasellos, SelloPostal } from "@/components/Sellos";
import { Sobre } from "@/components/Sobre";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { CartaPublica } from "@/lib/cartas";
import { enviarEvento } from "@/lib/eventos";
import { estiloDe, formatearFecha, santaDe, selloDe } from "@/lib/postal";

type Fase = "sobre" | "escribiendo" | "lista";

const DURACION_APERTURA_MS = 1650;
const PASO_ESCRITURA_MS = 22;
const CARACTERES_POR_PASO = 3;
const FIRMA = "Santa Claus";

function puedeCompartirArchivos(): boolean {
  try {
    const prueba = new File([""], "postal.png", { type: "image/png" });
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [prueba] });
  } catch {
    return false;
  }
}

/**
 * Postal de respuesta de Santa. Si `animar` es true (carta recién enviada),
 * primero se abre el sobre, luego el texto se escribe solo y al final se dibuja la firma.
 */
export function Postal({ carta, animar }: { carta: CartaPublica; animar: boolean }) {
  const menosMovimiento = useReducedMotion();
  const animado = animar && !menosMovimiento;
  const total = carta.respuesta.length;

  const [fase, setFase] = useState<Fase>(animado ? "sobre" : "lista");
  const [visibles, setVisibles] = useState(animado ? 0 : total);
  const [ocupado, setOcupado] = useState<null | "descargar" | "compartir">(null);
  const [errorImagen, setErrorImagen] = useState<string | null>(null);
  const [compartible, setCompartible] = useState(false);
  const tarjetaRef = useRef<HTMLElement>(null);

  const estilo = estiloDe(carta);
  const sello = selloDe(carta);
  const santa = santaDe(carta);

  useEffect(() => {
    setCompartible(puedeCompartirArchivos());
  }, []);

  useEffect(() => {
    if (fase !== "sobre") return;
    const t = window.setTimeout(() => setFase("escribiendo"), DURACION_APERTURA_MS);
    return () => window.clearTimeout(t);
  }, [fase]);

  useEffect(() => {
    if (fase !== "escribiendo") return;
    const intervalo = window.setInterval(() => {
      setVisibles((v) => Math.min(total, v + CARACTERES_POR_PASO));
    }, PASO_ESCRITURA_MS);
    return () => window.clearInterval(intervalo);
  }, [fase, total]);

  useEffect(() => {
    if (fase === "escribiendo" && visibles >= total) setFase("lista");
  }, [fase, visibles, total]);

  function mostrarTodo() {
    setVisibles(total);
    setFase("lista");
  }

  /** La imagen se dibuja con postalImagen.ts, que se carga aparte (solo hace falta al descargar o compartir). */
  async function obtenerImagen(): Promise<{ blob: Blob; nombre: string }> {
    const { generarImagenPostal, nombreArchivoPostal } = await import("@/lib/postalImagen");
    return { blob: await generarImagenPostal(carta, tarjetaRef.current), nombre: nombreArchivoPostal(carta) };
  }

  async function descargar() {
    setOcupado("descargar");
    setErrorImagen(null);
    try {
      const { blob, nombre } = await obtenerImagen();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = nombre;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      enviarEvento("postal_descargada");
    } catch {
      setErrorImagen("No pudimos crear la imagen. Prueba con «Imprimir» o desde otro navegador.");
    } finally {
      setOcupado(null);
    }
  }

  async function compartir() {
    setOcupado("compartir");
    setErrorImagen(null);
    try {
      const { blob, nombre } = await obtenerImagen();
      const archivo = new File([blob], nombre, { type: "image/png" });
      await navigator.share({
        files: [archivo],
        title: "Mi postal de Santa",
        text: "¡Santa me respondió desde el Polo Norte! 🎅✨",
      });
      enviarEvento("postal_compartida");
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setErrorImagen("No se pudo compartir. Puedes descargar la imagen y enviarla tú.");
      }
    } finally {
      setOcupado(null);
    }
  }

  if (fase === "sobre") {
    return (
      <div
        role="status"
        className="abrir-escena relative flex min-h-[380px] items-end justify-center overflow-hidden rounded-xl border border-dashed border-amber-300/30 bg-[radial-gradient(ellipse_at_center,rgba(251,191,36,0.14),transparent_65%)] p-6"
      >
        <Sobre colorSello={estilo.acento} />
        <p className="relative z-10 font-serif text-lg font-bold text-amber-200">
          ¡Llegó la respuesta de Santa!
        </p>
      </div>
    );
  }

  const escribiendo = fase === "escribiendo";
  const variables = {
    "--franja-a": estilo.franjaA,
    "--franja-b": estilo.franjaB,
    "--papel": estilo.papel,
    "--lineas": estilo.lineas,
  } as CSSProperties;

  const claseBoton =
    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60";
  const estiloBoton: CSSProperties = {
    borderColor: estilo.lineas,
    color: estilo.tinta,
    backgroundColor: "rgba(255,255,255,0.6)",
  };

  return (
    <div className={animado ? "postcard-enter" : undefined}>
      <article
        ref={tarjetaRef}
        aria-label={`Postal de Santa para ${carta.nombre}`}
        style={variables}
        className="airmail-border rounded-2xl p-2 shadow-sm"
      >
        <div className="postcard-paper rounded-xl p-5 sm:p-6">
          {/* Cabecera */}
          <div className="flex items-start justify-between gap-4 border-b pb-4" style={{ borderColor: estilo.lineas }}>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-widest uppercase" style={{ color: estilo.franjaB }}>
                {estilo.etiqueta}
              </p>
              <h3 className="mt-1 font-serif text-lg font-bold break-words sm:text-xl" style={{ color: estilo.tinta }}>
                Para: {carta.nombre}
              </h3>
              <p className="text-xs font-medium" style={{ color: estilo.tintaSuave }}>
                Destino: {carta.ciudad} · {formatearFecha(carta.createdAt)}
              </p>
            </div>
            <div className="stamp-pop relative flex shrink-0 items-center">
              <Matasellos ciudad={carta.ciudad} fecha={carta.createdAt} className="relative z-10 -mr-6 h-16 w-16 -rotate-12" />
              <SelloPostal diseno={sello} className="h-20 w-[68px] drop-shadow-xs" />
            </div>
          </div>

          {/* Respuesta de Santa */}
          <div className="py-5">
            <p className="sr-only">{carta.respuesta}</p>
            <div
              aria-hidden="true"
              className="grid text-sm leading-8 whitespace-pre-line sm:text-base"
              style={{ color: estilo.tinta }}
            >
              {/* El texto completo invisible reserva el espacio y evita saltos mientras se escribe */}
              <p className="invisible col-start-1 row-start-1">{carta.respuesta}</p>
              <p className="col-start-1 row-start-1">
                {carta.respuesta.slice(0, visibles)}
                {escribiendo && <span className="cursor-escritura" style={{ color: estilo.acento }} />}
              </p>
            </div>
            {escribiendo && (
              <button
                type="button"
                onClick={mostrarTodo}
                className="print-hide mt-2 text-xs font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 focus-visible:ring-2 focus-visible:outline-none"
                style={{ color: estilo.acento }}
              >
                Mostrar toda la respuesta
              </button>
            )}
          </div>

          {/* Pie: sello de cera, firma y acciones */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-t pt-4" style={{ borderColor: estilo.lineas }}>
            <div className="flex items-center gap-2">
              <SantaIlustrado santa={santa} className="santa-tematico stamp-pop h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
              <div>
                <span className="block text-xs font-medium" style={{ color: estilo.tintaSuave }}>
                  Con cariño,
                </span>
                <svg
                  viewBox="0 0 250 58"
                  role="img"
                  aria-label={FIRMA}
                  className={`-mt-1 h-10 w-40 sm:h-12 sm:w-52 ${escribiendo ? "opacity-0" : animado ? "firma-animada" : ""}`}
                >
                  <text
                    x="2"
                    y="44"
                    className="font-hand"
                    fontSize="46"
                    fontWeight="700"
                    fill={estilo.acento}
                    stroke={estilo.acento}
                    strokeWidth="1.1"
                    style={{ whiteSpace: "pre" }}
                  >
                    {FIRMA.split("").map((letra, i) => (
                      <tspan
                        key={i}
                        className="firma-trazo"
                        style={{ animationDelay: `${i * 0.11}s, ${i * 0.11 + 0.8}s` }}
                      >
                        {letra}
                      </tspan>
                    ))}
                  </text>
                </svg>
                {santa.variante !== "clasico" && (
                  <span
                    className="-mt-1 block text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: estilo.tintaSuave }}
                  >
                    {santa.titulo}
                  </span>
                )}
              </div>
            </div>

            {fase === "lista" && (
              <div className="print-hide aparecer flex flex-wrap gap-2">
                <button type="button" onClick={() => window.print()} className={claseBoton} style={estiloBoton}>
                  <span aria-hidden="true">🖨️</span>
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={descargar}
                  disabled={ocupado !== null}
                  className={claseBoton}
                  style={estiloBoton}
                >
                  <span aria-hidden="true">🖼️</span>
                  {ocupado === "descargar" ? "Creando imagen…" : "Descargar imagen"}
                </button>
                {compartible && (
                  <button
                    type="button"
                    onClick={compartir}
                    disabled={ocupado !== null}
                    className={claseBoton}
                    style={{ ...estiloBoton, backgroundColor: estilo.acento, borderColor: estilo.acento, color: "#fff" }}
                  >
                    <span aria-hidden="true">📤</span>
                    {ocupado === "compartir" ? "Preparando…" : "Compartir"}
                  </button>
                )}
              </div>
            )}
          </div>
          {errorImagen && (
            <p role="alert" className="print-hide mt-3 text-xs font-medium text-red-700">
              {errorImagen}
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
