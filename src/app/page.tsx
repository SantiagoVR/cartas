"use client";

import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { CuentaRegresiva } from "@/components/CuentaRegresiva";
import { ControlesFlotantes } from "@/components/ControlesFlotantes";
import { Aurora, Paisaje } from "@/components/Escenario";
import { SnowCap } from "@/components/FestiveIcons";
import { MarcoDeLuces, TiraDeLuces, useModoLuces } from "@/components/Luces";
import { Postal } from "@/components/Postal";
import { RevisionOrtografia } from "@/components/RevisionOrtografia";
import { ETIQUETA_TEMPORADA, temporadaLocal, type Temporada } from "@/lib/temporada";
import { Snowfall } from "@/components/Snowfall";
import { SobreReciente } from "@/components/SobreReciente";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";
import {
  MAX_CARTA_LENGTH,
  DIAS_RETENCION,
  MAX_CARTAS_RECIENTES,
  MAX_NOMBRE_CIUDAD_LENGTH,
  validarCarta,
  type CartaFieldErrors,
  type CartaPublica,
} from "@/lib/cartas";
import { cargarMusica } from "@/components/BotonMusica";
import { enviarEvento, etiquetaSinEmoji } from "@/lib/eventos";
import { precargarAlEstarLibre } from "@/lib/precarga";
import { SUGERENCIAS_RAPIDAS } from "@/lib/sugerencias";
import {
  guardarPreferenciaSonido,
  leerPreferenciaSonido,
  tocarCascabeles,
} from "@/lib/sonido";
// Partes que no hacen falta para mostrar la página: se descargan aparte y se
// precargan en cuanto el navegador queda libre (ver el efecto de precarga).
const cargarEscenaEnvio = () => import("@/components/EscenaEnvio");
const cargarTaller = () => import("@/components/TallerSanta");
const EscenaEnvio = dynamic(() => cargarEscenaEnvio().then((m) => m.EscenaEnvio), {
  ssr: false,
  loading: () => <div className="min-h-[380px] rounded-xl border border-dashed border-amber-300/30" />,
});
const PieDePagina = dynamic(() => cargarTaller().then((m) => m.PieDePagina), { ssr: false });

/** Tiempo máximo para leer las cartas recientes. */
const REQUEST_TIMEOUT_MS = 30000;
/**
 * Tiempo máximo para enviar la carta. El servidor tarda como mucho ~35 s con
 * Gemini (dos intentos) más el guardado, y entonces responde con una
 * plantilla: hay que esperar más que eso para recibirla siempre.
 */
const ENVIO_TIMEOUT_MS = 50000;
/** Duración mínima de la escena de envío, para que el sobre alcance a cerrarse y volar. */
const DURACION_MINIMA_ENVIO_MS = 2600;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Une dos listas de cartas sin duplicados, de la más reciente a la más antigua. */
function combinarCartas(
  a: CartaPublica[],
  b: CartaPublica[]
): CartaPublica[] {
  const porId = new Map<string, CartaPublica>();
  for (const carta of [...a, ...b]) {
    if (!porId.has(carta.id)) porId.set(carta.id, carta);
  }
  return [...porId.values()]
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    .slice(0, MAX_CARTAS_RECIENTES);
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type TabActiva = "postal" | "recientes";

const PESTANAS: TabActiva[] = ["postal", "recientes"];

export default function HomePage() {
  const [nombre, setNombre] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [carta, setCarta] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<CartaFieldErrors>({});
  const [tabActiva, setTabActiva] = useState<TabActiva>("postal");
  const [postalActual, setPostalActual] = useState<CartaPublica | null>(null);
  /** true si la postal actual es una respuesta recién llegada (se anima al abrirla). */
  const [postalNueva, setPostalNueva] = useState(false);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  /** Se calcula en el navegador, con la fecha local, después de montar. */
  const [temporada, setTemporada] = useState<Temporada | null>(null);
  const { modo: modoLuces, siguiente: siguienteModoLuces } = useModoLuces();
  /** Última sugerencia elegida; `n` reinicia la animación de chispas en cada clic. */
  const [chispa, setChispa] = useState<{ etiqueta: string | null; n: number }>({ etiqueta: null, n: 0 });
  const cartaRef = useRef<HTMLTextAreaElement>(null);
  /** Texto que había antes de elegir una sugerencia, para poder deshacer. */
  const [textoAnterior, setTextoAnterior] = useState<string | null>(null);
  /** true mientras la sugerencia se "escribe" sola en la carta. */
  const [escribiendo, setEscribiendo] = useState(false);
  /** Aviso para lectores de pantalla al aplicar o deshacer una sugerencia. */
  const [anuncioSugerencia, setAnuncioSugerencia] = useState("");
  const escrituraRef = useRef<number | null>(null);

  useEffect(() => () => detenerEscritura(), []);

  function detenerEscritura() {
    if (escrituraRef.current !== null) {
      window.cancelAnimationFrame(escrituraRef.current);
      escrituraRef.current = null;
    }
  }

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

  const [cartasRecientes, setCartasRecientes] = useState<CartaPublica[]>([]);
  const [cargandoRecientes, setCargandoRecientes] = useState(false);
  const [errorRecientes, setErrorRecientes] = useState<string | null>(null);

  const cargarCartasRecientes = useCallback(async () => {
    setCargandoRecientes(true);
    setErrorRecientes(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch("/api/cartas", {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await parseJsonSafe<{
        cartas?: CartaPublica[];
        error?: string;
      }>(res);

      if (!res.ok) {
        setErrorRecientes(
          data?.error ||
            "No pudimos abrir el archivo de cartas recientes. Intenta de nuevo."
        );
        return;
      }

      if (data && Array.isArray(data.cartas)) {
        const delServidor = data.cartas;
        // Se combinan con las ya conocidas: si la carta recién enviada no se pudo
        // guardar en Firestore, sigue apareciendo en esta sesión.
        setCartasRecientes((prev) => combinarCartas(delServidor, prev));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorRecientes(
          "La consulta al buzón tardó demasiado. Intenta recargar."
        );
      } else {
        setErrorRecientes(
          "Sin conexión con el Polo Norte al consultar las cartas recientes."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setCargandoRecientes(false);
    }
  }, []);

  useEffect(() => {
    cargarCartasRecientes();
  }, [cargarCartasRecientes]);

  useEffect(() => {
    setSonidoActivo(leerPreferenciaSonido());
    setTemporada(temporadaLocal());
  }, []);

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

  function seleccionarPestana(pestana: TabActiva, enfocar = false) {
    setTabActiva(pestana);
    if (pestana === "recientes") cargarCartasRecientes();
    if (enfocar) document.getElementById(`tab-${pestana}`)?.focus();
  }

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
    seleccionarPestana(PESTANAS[siguiente], true);
  }

  function aplicarSugerencia(indice: number) {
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
    setError(null);
    setFieldErrors((prev) => ({ ...prev, carta: undefined }));
    // La sugerencia reemplaza el texto. Si la persona había escrito algo propio
    // (no otra sugerencia), se guarda para poder deshacer.
    // Mientras otra sugerencia se escribe, o si ya había una, se conserva lo guardado.
    const actual = carta.trim();
    const eraSugerencia = escribiendo || SUGERENCIAS_RAPIDAS.some((s) => s.texto === actual);
    const reemplaza = eraSugerencia ? textoAnterior !== null : Boolean(actual);
    if (!eraSugerencia) setTextoAnterior(actual ? carta : null);
    setAnuncioSugerencia(
      `Se escribió en tu carta la sugerencia «${etiquetaSinEmoji(etiqueta)}».` +
        (reemplaza ? " Reemplazó tu texto; puedes recuperarlo con el botón Deshacer." : "")
    );
    escribirEnCarta(textoSugerido.slice(0, MAX_CARTA_LENGTH));
  }

  function deshacerSugerencia() {
    if (textoAnterior === null) return;
    detenerEscritura();
    setEscribiendo(false);
    setCarta(textoAnterior);
    setTextoAnterior(null);
    setChispa((prev) => ({ etiqueta: null, n: prev.n }));
    setAnuncioSugerencia("Se recuperó el texto que habías escrito.");
    cartaRef.current?.focus();
  }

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

    setEnviando(true);
    setTabActiva("postal");
    if (sonidoActivo) tocarCascabeles();
    const minimo = esperar(prefiereMenosMovimiento() ? 0 : DURACION_MINIMA_ENVIO_MS);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), ENVIO_TIMEOUT_MS);

    try {
      const res = await fetch("/api/carta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(validacion.datos),
      });

      const data = await parseJsonSafe<{
        error?: string;
        fieldErrors?: CartaFieldErrors;
        respuesta?: string;
        carta?: CartaPublica;
      }>(res);

      if (!res.ok || !data?.carta || !data.respuesta) {
        if (data?.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        if (res.status >= 500) {
          setError(
            data?.error ||
              "El taller del Polo Norte está saturado en este momento. Intenta de nuevo en unos segundos."
          );
        } else {
          setError(
            data?.error ||
              "Hubo un contratiempo al validar tu carta. Revisa los datos e intenta de nuevo."
          );
        }
        return;
      }

      // La postal muestra el campo «respuesta» que escribió Santa (Gemini o plantilla).
      const nueva: CartaPublica = { ...data.carta, respuesta: data.respuesta };
      await minimo;
      setPostalActual(nueva);
      setPostalNueva(true);
      setCartasRecientes((prev) => combinarCartas([nueva], prev));
      setErrorRecientes(null);
      setCarta("");
      setTextoAnterior(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError(
          "El trineo tardó demasiado en responder. Tu carta sigue intacta; intenta enviarla de nuevo."
        );
      } else {
        setError(
          "No pudimos conectar con el Polo Norte. Verifica tu conexión e inténtalo nuevamente."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setEnviando(false);
    }
  }

  const caracteresRestantes = MAX_CARTA_LENGTH - carta.length;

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
        {/* Encabezado */}
        <header className="animate-fade-up print-hide mb-8 text-center lg:mb-10">
          <div
            className={`mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase backdrop-blur-xs ${
              temporada ? "" : "invisible"
            }`}
          >
            <span aria-hidden="true">✨</span>
            {ETIQUETA_TEMPORADA[temporada ?? "preparativos"]}
          </div>
          <h1 className="titulo-brillo titulo-entra mx-auto block w-fit font-serif text-3xl font-bold tracking-tight text-amber-100 drop-shadow-[0_2px_12px_rgba(245,158,11,0.22)] sm:text-4xl lg:text-5xl">
            El Buzón de Santa
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Escribe tu carta con tus deseos y saludos navideños bajo las estrellas
            del Polo Norte. Los elfos la llevarán directo al escritorio de Santa
            para enviarte una postal de regreso.
          </p>
          <CuentaRegresiva />
        </header>

        {/* Diseño en dos paneles */}
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Panel izquierdo: Formulario */}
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
                  readOnly={escribiendo}
                  aria-busy={escribiendo}
                  onChange={(e) => {
                    setCarta(e.target.value);
                    if (textoAnterior !== null) setTextoAnterior(null);
                    if (error) setError(null);
                    if (fieldErrors.carta) {
                      setFieldErrors((prev) => ({ ...prev, carta: undefined }));
                    }
                  }}
                  placeholder="Querido Santa, este año quiero contarte..."
                  disabled={enviando}
                  className={`papel-carta ${escribiendo ? "carta-escribiendo " : ""}block w-full resize-y rounded-xl border-2 py-3 pr-4 pl-12 font-hand text-[22px] shadow-inner transition focus:ring-4 focus:outline-none disabled:opacity-60 ${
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
                </div>                <RevisionOrtografia
                  carta={carta}
                  deshabilitado={enviando}
                  onAplicar={(corregida) => {
                    setCarta(corregida.slice(0, MAX_CARTA_LENGTH));
                    setTextoAnterior(null);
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
                      onClick={() => aplicarSugerencia(indice)}
                      className="adorno relative inline-flex items-center rounded-full border border-amber-300/25 bg-[#16294D] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:border-amber-300/60 hover:bg-[#1E3663] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none disabled:opacity-50"
                    >
                      {sug.etiqueta}
                      {chispa.etiqueta === sug.etiqueta && (
                        <span key={chispa.n} aria-hidden="true" className="chispas" />
                      )}
                    </button>
                  ))}
                </div>
                {/* Siempre presente: así el lector de pantalla anuncia cada cambio de texto. */}
                <p role="status" className="sr-only">
                  {anuncioSugerencia}
                </p>
                {textoAnterior !== null && (
                  <p className="aparecer mt-2 flex items-center gap-2 text-xs text-slate-300">
                    La sugerencia reemplazó tu texto.
                    <button
                      type="button"
                      onClick={deshacerSugerencia}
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
                disabled={enviando || escribiendo}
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

          {/* Panel derecho: Correo del Polo Norte */}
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
                      onClick={() => seleccionarPestana(pestana)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none sm:text-sm ${
                        activa
                          ? "bg-amber-400 text-[#091328] shadow-xs"
                          : "text-slate-300 hover:text-amber-100"
                      }`}
                    >
                      {pestana === "postal"
                        ? "Postal de Santa"
                        : `Cartas recientes (${cartasRecientes.length})`}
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
                <EscenaEnvio ciudad={ciudad} />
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
              {errorRecientes ? (
                <div
                  role="alert"
                  className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-red-400/40 bg-red-950/40 p-6 text-center"
                >
                  <p className="text-sm font-semibold text-red-200">
                    {errorRecientes}
                  </p>
                  <button
                    type="button"
                    onClick={cargarCartasRecientes}
                    disabled={cargandoRecientes}
                    className="mt-4 inline-flex items-center rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-[#091328] transition hover:bg-amber-300 disabled:opacity-60"
                  >
                    {cargandoRecientes ? "Reintentando..." : "Reintentar"}
                  </button>
                </div>
              ) : cargandoRecientes && cartasRecientes.length === 0 ? (
                <div className="flex min-h-[320px] items-center justify-center text-sm text-slate-300">
                  Consultando el archivo del buzón...
                </div>
              ) : cartasRecientes.length === 0 ? (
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
                  {cartasRecientes.map((item, indice) => (
                    <SobreReciente
                      key={item.id}
                      indice={indice}
                      carta={item}
                      abierta={postalActual?.id === item.id}
                      onVer={() => abrirPostal(item)}
                    />
                  ))}
                </ul>
                </>
              )}
            </div>
          </section>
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
      />    </div>
  );
}
