"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { cargarMusica } from "@/components/BotonMusica";
import { ControlesFlotantes } from "@/components/ControlesFlotantes";
import { CorreoPoloNorte, cargarEscenaEnvio, type Pestana } from "@/components/CorreoPoloNorte";
import { Encabezado } from "@/components/Encabezado";
import { Aurora, Paisaje } from "@/components/Escenario";
import { FormularioCarta } from "@/components/FormularioCarta";
import { TiraDeLuces, useModoLuces } from "@/components/Luces";
import { Snowfall } from "@/components/Snowfall";
import { useCartasRecientes } from "@/hooks/useCartasRecientes";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";
import type { CartaInput, CartaPublica } from "@/lib/cartas";
import { enviarCarta, type ResultadoEnvio } from "@/lib/peticiones";
import { precargarAlEstarLibre } from "@/lib/precarga";
import { guardarPreferenciaSonido, leerPreferenciaSonido, tocarCascabeles } from "@/lib/sonido";

// El taller del pie de página queda abajo de la pantalla: se descarga aparte.
const cargarTaller = () => import("@/components/TallerSanta");
const PieDePagina = dynamic(() => cargarTaller().then((m) => m.PieDePagina), { ssr: false });

/** Duración mínima de la escena de envío, para que el sobre alcance a cerrarse y volar. */
const DURACION_MINIMA_ENVIO_MS = 2600;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Página del buzón: une el formulario (FormularioCarta), el correo del Polo
 * Norte (CorreoPoloNorte) y la ambientación. Aquí vive el estado que comparten:
 * el envío en curso, la postal abierta, la pestaña y las cartas recientes.
 */
export default function HomePage() {
  const [enviando, setEnviando] = useState(false);
  const [ciudadEnvio, setCiudadEnvio] = useState("");
  const [tabActiva, setTabActiva] = useState<Pestana>("postal");
  const [postalActual, setPostalActual] = useState<CartaPublica | null>(null);
  /** true si la postal actual es una respuesta recién llegada (se anima al abrirla). */
  const [postalNueva, setPostalNueva] = useState(false);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  const { modo: modoLuces, siguiente: siguienteModoLuces } = useModoLuces();
  const recientes = useCartasRecientes();

  useEffect(() => {
    setSonidoActivo(leerPreferenciaSonido());
  }, []);

  // Lo que no hace falta para mostrar la página se descarga cuando el navegador queda libre.
  useEffect(
    () =>
      precargarAlEstarLibre([
        cargarMusica,
        cargarEscenaEnvio,
        cargarTaller,
        () => import("@/lib/postalImagen"),
      ]),
    []
  );

  function alternarSonido() {
    const activo = !sonidoActivo;
    setSonidoActivo(activo);
    guardarPreferenciaSonido(activo);
    if (activo) tocarCascabeles();
  }

  function abrirPostal(item: CartaPublica) {
    setPostalActual(item);
    setPostalNueva(false);
    setTabActiva("postal");
  }

  function seleccionarPestana(pestana: Pestana) {
    setTabActiva(pestana);
    if (pestana === "recientes") void recientes.recargar();
  }

  async function enviar(datos: CartaInput): Promise<ResultadoEnvio> {
    setEnviando(true);
    setCiudadEnvio(datos.ciudad);
    setTabActiva("postal");
    if (sonidoActivo) tocarCascabeles();
    const minimo = esperar(prefiereMenosMovimiento() ? 0 : DURACION_MINIMA_ENVIO_MS);

    const resultado = await enviarCarta(datos);
    if (resultado.ok) {
      await minimo;
      setPostalActual(resultado.carta);
      setPostalNueva(true);
      recientes.agregar(resultado.carta);
    }
    setEnviando(false);
    return resultado;
  }

  return (
    <div data-luces={modoLuces} className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#071024] via-[#0D1B38] to-[#13264A]">
      <Snowfall />
      <Aurora />
      {/* Barra superior festiva */}
      <div
        aria-hidden="true"
        className="print-hide pointer-events-none relative z-10 inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#9B1C1C] via-[#F59E0B] to-[#15803D]"
      />
      <TiraDeLuces />

      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-12 pb-56 sm:px-6 sm:pb-72 lg:px-8 lg:pt-14 lg:pb-80">
        <Encabezado />

        {/* Diseño en dos paneles */}
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
          <FormularioCarta enviando={enviando} onEnviar={enviar} />
          <CorreoPoloNorte
            tabActiva={tabActiva}
            onSeleccionarPestana={seleccionarPestana}
            enviando={enviando}
            ciudadEnvio={ciudadEnvio}
            postalActual={postalActual}
            postalNueva={postalNueva}
            recientes={recientes}
            onAbrirPostal={abrirPostal}
          />
        </div>
      </main>

      <Paisaje />
      <PieDePagina />

      {/* Villancicos, luces y cascabeles (en celular, plegados en un botón) */}
      <ControlesFlotantes
        modoLuces={modoLuces}
        onCambiarLuces={siguienteModoLuces}
        sonidoActivo={sonidoActivo}
        onAlternarSonido={alternarSonido}
      />
    </div>
  );
}
