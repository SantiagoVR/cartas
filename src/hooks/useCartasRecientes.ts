"use client";

import { useCallback, useEffect, useState } from "react";
import type { CartaPublica } from "@/lib/cartas";
import { combinarCartas, leerCartasRecientes } from "@/lib/peticiones";

/** Lista de "Cartas recientes": la carga al montar y permite recargarla o agregar una carta nueva. */
export function useCartasRecientes() {
  const [cartas, setCartas] = useState<CartaPublica[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    const resultado = await leerCartasRecientes();
    if (resultado.ok) {
      // Se combinan con las ya conocidas: si la carta recién enviada no se pudo
      // guardar en Firestore, sigue apareciendo en esta sesión.
      setCartas((prev) => combinarCartas(resultado.cartas, prev));
    } else {
      setError(resultado.error);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  /** Agrega la carta recién enviada al principio de la lista. */
  const agregar = useCallback((carta: CartaPublica) => {
    setCartas((prev) => combinarCartas([carta], prev));
    setError(null);
  }, []);

  return { cartas, cargando, error, recargar, agregar };
}
