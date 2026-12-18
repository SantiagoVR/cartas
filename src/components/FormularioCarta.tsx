"use client";

import { useRef, useState, type FormEvent } from "react";
import { SnowCap } from "@/components/FestiveIcons";
import { MarcoDeLuces } from "@/components/Luces";
import { RevisionOrtografia } from "@/components/RevisionOrtografia";
import { useSugerencias } from "@/hooks/useSugerencias";
import {
  DIAS_RETENCION,
  MAX_CARTA_LENGTH,
  MAX_NOMBRE_CIUDAD_LENGTH,
  validarCarta,
  type CartaFieldErrors,
  type CartaInput,
} from "@/lib/cartas";
import type { ResultadoEnvio } from "@/lib/peticiones";
import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";

/**
 * Panel izquierdo: nombre, ciudad y carta, con revisión de ortografía y
 * sugerencias rápidas. Valida antes de enviar; el envío lo hace la página
 * (`onEnviar`), que muestra la escena de envío y la postal.
 */
export function FormularioCarta({
  enviando,
  onEnviar,
}: {
  enviando: boolean;
  /** Envía la carta ya validada; si sale bien, el formulario se vacía. */
  onEnviar: (datos: CartaInput) => Promise<ResultadoEnvio>;
}) {
  const [nombre, setNombre] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [carta, setCarta] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<CartaFieldErrors>({});
  const cartaRef = useRef<HTMLTextAreaElement>(null);

  const sugerencias = useSugerencias({
    carta,
    setCarta,
    cartaRef,
    alAplicar: () => {
      setError(null);
      setFieldErrors((prev) => ({ ...prev, carta: undefined }));
    },
  });

  async function manejarEnvio(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const validacion = validarCarta({ nombre, ciudad, carta });
    if (!validacion.ok) {
      setFieldErrors(validacion.errores);
      setError("Revisa los campos marcados antes de enviar tu carta.");
      return;
    }

    const resultado = await onEnviar(validacion.datos);
    if (resultado.ok) {
      setCarta("");
      sugerencias.olvidarTextoAnterior();
    } else {
      if (resultado.fieldErrors) setFieldErrors(resultado.fieldErrors);
      setError(resultado.error);
    }
  }

  const caracteresRestantes = MAX_CARTA_LENGTH - carta.length;

  return (
    <section
      aria-labelledby="titulo-formulario"
      style={{ animationDelay: "80ms" }}
      className="animate-fade-up print-hide relative rounded-2xl border border-amber-300/20 bg-[#0F1E3A]/90 p-5 shadow-2xl shadow-black/35 backdrop-blur-md sm:p-7 lg:col-span-6"
    >
      <SnowCap />
      <MarcoDeLuces />
      <div className="mb-5 flex items-center justify-between border-b border-amber-200/15 pb-4">
        <div>
          <h2
            id="titulo-formulario"
            className="subrayado-dibuja font-serif text-xl font-bold text-amber-100 sm:text-2xl"
          >
            Escribe tu carta
          </h2>
          <p className="mt-0.5 text-sm text-slate-300">
            Completa tus datos para recibir tu postal personalizada.
          </p>
        </div>
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-2xl ring-1 ring-amber-300/30"
        >
          <span className="jojo">🎅</span>
        </span>
      </div>

      <form onSubmit={manejarEnvio} className="escalonado space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="nombre"
              className="mb-1.5 block text-sm font-semibold text-amber-100"
            >
              Tu nombre
            </label>
            <input
              id="nombre"
              name="nombre"
              type="text"
              required
              maxLength={MAX_NOMBRE_CIUDAD_LENGTH}
              aria-invalid={Boolean(fieldErrors.nombre)}
              aria-describedby={fieldErrors.nombre ? "error-nombre" : undefined}
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                if (error) setError(null);
                if (fieldErrors.nombre) {
                  setFieldErrors((prev) => ({ ...prev, nombre: undefined }));
                }
              }}
              placeholder="Ej. Sofía"
              disabled={enviando}
              className={`w-full rounded-xl border bg-[#091328] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 transition focus:ring-2 focus:outline-none disabled:opacity-60 ${
                fieldErrors.nombre
                  ? "border-red-400 focus:border-red-400 focus:ring-red-400/25"
                  : "border-amber-200/25 focus:border-amber-400 focus:ring-amber-400/25"
              }`}
            />
            {fieldErrors.nombre && (
              <p id="error-nombre" className="mt-1 text-xs font-medium text-red-300">
                {fieldErrors.nombre}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ciudad"
              className="mb-1.5 block text-sm font-semibold text-amber-100"
            >
              Tu ciudad
            </label>
            <input
              id="ciudad"
              name="ciudad"
              type="text"
              required
              maxLength={MAX_NOMBRE_CIUDAD_LENGTH}
              aria-invalid={Boolean(fieldErrors.ciudad)}
              aria-describedby={fieldErrors.ciudad ? "error-ciudad" : undefined}
              value={ciudad}
              onChange={(e) => {
                setCiudad(e.target.value);
                if (error) setError(null);
                if (fieldErrors.ciudad) {
                  setFieldErrors((prev) => ({ ...prev, ciudad: undefined }));
                }
              }}
              placeholder="Ej. Guadalajara"
              disabled={enviando}
              className={`w-full rounded-xl border bg-[#091328] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 transition focus:ring-2 focus:outline-none disabled:opacity-60 ${
                fieldErrors.ciudad
                  ? "border-red-400 focus:border-red-400 focus:ring-red-400/25"
                  : "border-amber-200/25 focus:border-amber-400 focus:ring-amber-400/25"
              }`}
            />
            {fieldErrors.ciudad && (
              <p id="error-ciudad" className="mt-1 text-xs font-medium text-red-300">
                {fieldErrors.ciudad}
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label
              htmlFor="carta"
              className="block text-sm font-semibold text-amber-100"
            >
              Tu carta para Santa
            </label>
            <span
              className={`text-xs font-medium tabular-nums ${
                caracteresRestantes <= 40
                  ? "text-amber-300"
                  : "text-slate-300"
              }`}
            >
              {carta.length} / {MAX_CARTA_LENGTH}
            </span>
          </div>
          <textarea
            ref={cartaRef}
            id="carta"
            name="carta"
            required
            rows={6}
            maxLength={MAX_CARTA_LENGTH}
            lang="es"
            spellCheck
            aria-invalid={Boolean(fieldErrors.carta)}
            aria-describedby={fieldErrors.carta ? "error-carta" : undefined}
            value={carta}
            readOnly={sugerencias.escribiendo}
            aria-busy={sugerencias.escribiendo}
            onChange={(e) => {
              setCarta(e.target.value);
              if (sugerencias.textoAnterior !== null) sugerencias.olvidarTextoAnterior();
              if (error) setError(null);
              if (fieldErrors.carta) {
                setFieldErrors((prev) => ({ ...prev, carta: undefined }));
              }
            }}
            placeholder="Querido Santa, este año quiero contarte..."
            disabled={enviando}
            className={`papel-carta ${sugerencias.escribiendo ? "carta-escribiendo " : ""}block w-full resize-y rounded-xl border-2 py-3 pr-4 pl-12 font-hand text-[22px] shadow-inner transition focus:ring-4 focus:outline-none disabled:opacity-60 ${
              fieldErrors.carta
                ? "border-red-400 focus:ring-red-400/30"
                : "border-[#e9dcc5] focus:border-amber-400 focus:ring-amber-400/30"
            }`}
          />
          {fieldErrors.carta && (
            <p id="error-carta" className="mt-1 text-xs font-medium text-red-300">
              {fieldErrors.carta}
            </p>
          )}
          <div
            aria-hidden="true"
            className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className={`h-full transition-all duration-200 ${
                caracteresRestantes <= 40 ? "bg-red-400" : "bg-amber-400"
              }`}
              style={{
                width: `${Math.min(100, (carta.length / MAX_CARTA_LENGTH) * 100)}%`,
              }}
            />
          </div>
          <RevisionOrtografia
            carta={carta}
            deshabilitado={enviando}
            onAplicar={(corregida) => {
              setCarta(corregida.slice(0, MAX_CARTA_LENGTH));
              sugerencias.olvidarTextoAnterior();
              setFieldErrors((prev) => ({ ...prev, carta: undefined }));
            }}
          />
        </div>

        {/* Chips de sugerencias rápidas */}
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-amber-200/80 uppercase">
            Sugerencias rápidas
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGERENCIAS_RAPIDAS.map((sug, indice) => (
              <button
                key={sug.etiqueta}
                type="button"
                disabled={enviando}
                onClick={() => sugerencias.aplicar(indice)}
                className="adorno relative inline-flex items-center rounded-full border border-amber-300/25 bg-[#16294D] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:border-amber-300/60 hover:bg-[#1E3663] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none disabled:opacity-50"
              >
                {sug.etiqueta}
                {sugerencias.chispa.etiqueta === sug.etiqueta && (
                  <span key={sugerencias.chispa.n} aria-hidden="true" className="chispas" />
                )}
              </button>
            ))}
          </div>
          {/* Siempre presente: así el lector de pantalla anuncia cada cambio de texto. */}
          <p role="status" className="sr-only">
            {sugerencias.anuncio}
          </p>
          {sugerencias.textoAnterior !== null && (
            <p className="aparecer mt-2 flex items-center gap-2 text-xs text-slate-300">
              La sugerencia reemplazó tu texto.
              <button
                type="button"
                onClick={sugerencias.deshacer}
                className="rounded font-semibold text-amber-300 underline decoration-amber-300/50 underline-offset-2 hover:text-amber-200 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
              >
                Deshacer
              </button>
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm font-medium text-red-200"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={enviando || sugerencias.escribiendo}
          className="boton-brillo flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#D97706] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-amber-950/40 ring-1 ring-amber-300/30 transition hover:brightness-110 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F1E3A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70 sm:text-base"
        >
          {enviando ? (
            <>
              <span
                aria-hidden="true"
                className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
              />
              Los elfos están entregando tu carta...
            </>
          ) : (
            <>
              <span aria-hidden="true" className="trineo-boton">🛷</span>
              Enviar carta al Polo Norte
            </>
          )}
        </button>
        <p className="text-center text-xs leading-5 text-slate-400">
          <span aria-hidden="true">🔒 </span>
          Guardamos tu carta {DIAS_RETENCION} días y después se borra. Si los elfos la
          revisan y es apta, aparece en «Cartas recientes» solo con tu nombre de pila y tu
          ciudad.
        </p>
      </form>
    </section>
  );
}
