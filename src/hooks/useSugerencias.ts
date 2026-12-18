"use client";

import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";
import { MAX_CARTA_LENGTH } from "@/lib/cartas";
import { enviarEvento, etiquetaSinEmoji } from "@/lib/eventos";
import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";

/**
 * Sugerencias rápidas de la carta: la sugerencia reemplaza el texto y se
 * escribe sola letra por letra; si había texto propio, se puede deshacer.
 * También prepara el aviso para lectores de pantalla.
 */
export function useSugerencias({
  carta,
  setCarta,
  cartaRef,
  alAplicar,
}: {
  carta: string;
  setCarta: Dispatch<SetStateAction<string>>;
  cartaRef: RefObject<HTMLTextAreaElement | null>;
  /** Se llama al elegir una sugerencia (por ejemplo, para limpiar errores). */
  alAplicar?: () => void;
}) {
  /** Última sugerencia elegida; `n` reinicia la animación de chispas en cada clic. */
  const [chispa, setChispa] = useState<{ etiqueta: string | null; n: number }>({ etiqueta: null, n: 0 });
  /** Texto que había antes de elegir una sugerencia, para poder deshacer. */
  const [textoAnterior, setTextoAnterior] = useState<string | null>(null);
  /** true mientras la sugerencia se "escribe" sola en la carta. */
  const [escribiendo, setEscribiendo] = useState(false);
  /** Aviso para lectores de pantalla al aplicar o deshacer una sugerencia. */
  const [anuncio, setAnuncio] = useState("");
  const escrituraRef = useRef<number | null>(null);

  function detenerEscritura() {
    if (escrituraRef.current !== null) {
      window.cancelAnimationFrame(escrituraRef.current);
      escrituraRef.current = null;
    }
  }

  useEffect(() => () => detenerEscritura(), []);

  /** Escribe el texto en la carta letra por letra (o de golpe con movimiento reducido). */
  function escribirEnCarta(texto: string) {
    detenerEscritura();
    if (prefiereMenosMovimiento()) {
      setEscribiendo(false);
      setCarta(texto);
      return;
    }
    const duracion = Math.min(900, Math.max(350, texto.length * 9));
    const inicio = performance.now();
    setEscribiendo(true);
    const paso = (ahora: number) => {
      const avance = Math.min(1, (ahora - inicio) / duracion);
      setCarta(texto.slice(0, Math.ceil(texto.length * avance)));
      if (avance < 1) {
        escrituraRef.current = window.requestAnimationFrame(paso);
      } else {
        escrituraRef.current = null;
        setEscribiendo(false);
      }
    };
    setCarta("");
    escrituraRef.current = window.requestAnimationFrame(paso);
  }

  function aplicar(indice: number) {
    const { etiqueta, texto: textoSugerido } = SUGERENCIAS_RAPIDAS[indice];
    enviarEvento("sugerencia_usada", indice);
    setChispa((prev) => ({ etiqueta, n: prev.n + 1 }));
    if (!prefiereMenosMovimiento()) {
      cartaRef.current?.animate(
        [
          { boxShadow: "0 0 0 0 rgba(251, 191, 36, 0.65)" },
          { boxShadow: "0 0 0 14px rgba(251, 191, 36, 0)" },
        ],
        { duration: 700, easing: "ease-out" }
      );
    }
    alAplicar?.();
    // La sugerencia reemplaza el texto. Si la persona había escrito algo propio
    // (no otra sugerencia), se guarda para poder deshacer.
    // Mientras otra sugerencia se escribe, o si ya había una, se conserva lo guardado.
    const actual = carta.trim();
    const eraSugerencia = escribiendo || SUGERENCIAS_RAPIDAS.some((s) => s.texto === actual);
    const reemplaza = eraSugerencia ? textoAnterior !== null : Boolean(actual);
    if (!eraSugerencia) setTextoAnterior(actual ? carta : null);
    setAnuncio(
      `Se escribió en tu carta la sugerencia «${etiquetaSinEmoji(etiqueta)}».` +
        (reemplaza ? " Reemplazó tu texto; puedes recuperarlo con el botón Deshacer." : "")
    );
    escribirEnCarta(textoSugerido.slice(0, MAX_CARTA_LENGTH));
  }

  function deshacer() {
    if (textoAnterior === null) return;
    detenerEscritura();
    setEscribiendo(false);
    setCarta(textoAnterior);
    setTextoAnterior(null);
    setChispa((prev) => ({ etiqueta: null, n: prev.n }));
    setAnuncio("Se recuperó el texto que habías escrito.");
    cartaRef.current?.focus();
  }

  /** Ya no se ofrece deshacer (la persona editó la carta, la corrigió o la envió). */
  function olvidarTextoAnterior() {
    setTextoAnterior(null);
  }

  return { chispa, textoAnterior, escribiendo, anuncio, aplicar, deshacer, olvidarTextoAnterior };
}
