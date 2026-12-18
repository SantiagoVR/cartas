"use client";

import { useEffect, useState } from "react";
import type { CambioOrtografia, RevisionOrtografia as Revision } from "@/lib/ortografia";

type Estado =
  | { tipo: "inicial" }
  | { tipo: "revisando" }
  | { tipo: "con_cambios"; texto: string; corregida: string; cambios: CambioOrtografia[] }
  | { tipo: "sin_cambios"; texto: string }
  | { tipo: "no_espanol"; texto: string }
  | { tipo: "aplicada"; texto: string }
  | { tipo: "error"; texto: string; mensaje: string };

const TIEMPO_MAXIMO_MS = 30_000;

/**
 * Botón "Revisar ortografía" y resultado. Solo revisa cartas en español; la
 * persona decide si aplica las correcciones. Si edita la carta, el resultado
 * anterior desaparece.
 */
export function RevisionOrtografia({
  carta,
  onAplicar,
  deshabilitado,
}: {
  carta: string;
  onAplicar: (corregida: string) => void;
  deshabilitado: boolean;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "inicial" });

  // Si la carta cambió desde la revisión, el resultado ya no aplica.
  useEffect(() => {
    setEstado((e) => ("texto" in e && e.texto !== carta ? { tipo: "inicial" } : e));
  }, [carta]);

  async function revisar() {
    const texto = carta;
    setEstado({ tipo: "revisando" });
    try {
      const res = await fetch("/api/ortografia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ carta: texto }),
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
      const datos = (await res.json().catch(() => null)) as (Revision & { error?: string }) | null;
      if (!res.ok || !datos) {
        setEstado({
          tipo: "error",
          texto,
          mensaje: datos?.error ?? "No pudimos revisar tu carta. Intenta de nuevo.",
        });
        return;
      }
      if (!datos.espanol) setEstado({ tipo: "no_espanol", texto });
      else if (datos.corregida === texto.trim()) setEstado({ tipo: "sin_cambios", texto });
      else setEstado({ tipo: "con_cambios", texto, corregida: datos.corregida, cambios: datos.cambios });
    } catch {
      setEstado({
        tipo: "error",
        texto,
        mensaje: "La revisión tardó demasiado o no hay conexión. Intenta de nuevo.",
      });
    }
  }

  function aplicar(corregida: string) {
    setEstado({ tipo: "aplicada", texto: corregida });
    onAplicar(corregida);
  }

  const revisando = estado.tipo === "revisando";

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={revisar}
        disabled={deshabilitado || revisando || !carta.trim()}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:border-amber-300/70 hover:bg-amber-400/20 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-hidden="true">{revisando ? "⏳" : "✏️"}</span>
        {revisando ? "Revisando ortografía…" : "Revisar ortografía"}
      </button>
      <span className="ml-2 text-[11px] text-slate-400">Solo cartas en español</span>

      <div aria-live="polite">
        {estado.tipo === "sin_cambios" && (
          <p className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            ✨ ¡Tu carta no tiene faltas de ortografía!
          </p>
        )}
        {estado.tipo === "aplicada" && (
          <p className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            ✅ Listo, apliqué las correcciones a tu carta.
          </p>
        )}
        {estado.tipo === "no_espanol" && (
          <p className="mt-2 rounded-lg bg-slate-500/15 px-3 py-2 text-sm text-slate-200">
            Por ahora solo revisamos la ortografía de cartas escritas en español.
          </p>
        )}
        {estado.tipo === "error" && (
          <p className="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">{estado.mensaje}</p>
        )}
        {estado.tipo === "con_cambios" && (
          <div className="mt-2 rounded-xl border border-amber-300/25 bg-[#0B1730] p-3 text-sm text-slate-200">
            <p className="font-semibold text-amber-100">
              {estado.cambios.length === 1
                ? "Encontramos 1 corrección:"
                : estado.cambios.length > 1
                  ? `Encontramos ${estado.cambios.length} correcciones:`
                  : "Encontramos algunas correcciones."}
            </p>
            {estado.cambios.length > 0 && (
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1">
                {estado.cambios.map((c, i) => (
                  <li key={i}>
                    <del className="text-red-300/90">{c.original}</del>
                    <span aria-hidden="true"> → </span>
                    <span className="sr-only"> se corrige como </span>
                    <ins className="font-semibold text-emerald-300 no-underline">{c.correccion}</ins>
                    {c.motivo && <span className="text-slate-400"> · {c.motivo}</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => aplicar(estado.corregida)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
              >
                Aplicar correcciones
              </button>
              <button
                type="button"
                onClick={() => setEstado({ tipo: "inicial" })}
                className="rounded-lg border border-slate-500/50 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
              >
                Dejar como está
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
