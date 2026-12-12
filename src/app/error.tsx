"use client";

import { useEffect } from "react";

/** Respaldo para errores dentro de las páginas (debajo del layout raíz). */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error al mostrar la página:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#071024] via-[#0D1B38] to-[#13264A] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-amber-300/20 bg-[#0F1E3A]/95 p-6 text-center shadow-2xl shadow-black/40">
        <span aria-hidden="true" className="mb-3 inline-block text-4xl">
          🛷
        </span>
        <h1 className="font-serif text-2xl font-bold text-amber-200">
          ¡Ups! Hubo un tropiezo en el Polo Norte
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Ocurrió un error inesperado al mostrar el buzón. Tus datos no se
          perdieron; puedes intentar recargar esta vista.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#B91C1C] to-[#D97706] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          Volver a intentar
        </button>
      </div>
    </div>
  );
}
