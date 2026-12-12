"use client";

import { useEffect } from "react";

/**
 * Respaldo para errores en el layout raíz (src/app/layout.tsx).
 * Reemplaza todo el documento, así que debe incluir <html> y <body>
 * y no puede depender de las fuentes ni de los estilos globales.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error en el layout raíz:", error);
  }, [error]);

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "48px 16px",
          background: "#071024",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 12 }}>
            🛷
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 24, color: "#fde68a", margin: 0 }}>
            ¡Ups! El buzón del Polo Norte no pudo abrirse
          </h1>
          <p style={{ fontSize: 14, color: "#cbd5e1", marginTop: 8 }}>
            Ocurrió un error inesperado al cargar la página. Intenta de nuevo en unos segundos.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              padding: "10px 20px",
              border: "none",
              borderRadius: 12,
              background: "linear-gradient(to right, #b91c1c, #d97706)",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Volver a intentar
          </button>
        </div>
      </body>
    </html>
  );
}
