"use client";

import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { CuentaRegresiva } from "@/components/CuentaRegresiva";
import { EscenaEnvio } from "@/components/EscenaEnvio";
import { Aurora, Paisaje } from "@/components/Escenario";
import { HeaderGarland, SnowCap } from "@/components/FestiveIcons";
import { BotonLuces, MarcoDeLuces, TiraDeLuces, useModoLuces } from "@/components/Luces";
import { Postal } from "@/components/Postal";
import { Snowfall } from "@/components/Snowfall";
import { SobreReciente } from "@/components/SobreReciente";
import { prefiereMenosMovimiento } from "@/hooks/useReducedMotion";
import {
  MAX_CARTA_LENGTH,
  MAX_CARTAS_RECIENTES,
  MAX_NOMBRE_CIUDAD_LENGTH,
  validarCarta,
  type CartaFieldErrors,
  type CartaRegistro,
} from "@/lib/cartas";
import {
  guardarPreferenciaSonido,
  leerPreferenciaSonido,
  tocarCascabeles,
} from "@/lib/sonido";

const REQUEST_TIMEOUT_MS = 15000;
/** Duración mínima de la escena de envío, para que el sobre alcance a cerrarse y volar. */
const DURACION_MINIMA_ENVIO_MS = 2600;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Une dos listas de cartas sin duplicados, de la más reciente a la más antigua. */
function combinarCartas(
  a: CartaRegistro[],
  b: CartaRegistro[]
): CartaRegistro[] {
  const porId = new Map<string, CartaRegistro>();
  for (const carta of [...a, ...b]) {
    if (!porId.has(carta.id)) porId.set(carta.id, carta);
  }
  return [...porId.values()]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .slice(0, MAX_CARTAS_RECIENTES);
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const SUGERENCIAS_RAPIDAS = [
  {
    etiqueta: "🩺 Que alguien se recupere",
    texto: "Santa, mi deseo es que mi hermana se recupere pronto y vuelva a estar sana.",
  },
  {
    etiqueta: "👨‍👩‍👧 Tiempo en familia",
    texto: "Santa, esta Navidad quiero pasar mucho tiempo con mi mamá, mi papá y mis hermanos.",
  },
  {
    etiqueta: "🦌 Preguntar por Rodolfo",
    texto: "Santa, ¿cómo está Rodolfo? Me encantaría saber si su nariz ya brilla para volar en el trineo.",
  },
  {
    etiqueta: "💛 Mis buenas acciones",
    texto: "Santa, este año ayudé a mis vecinos y siempre traté de ser amable con todos.",
  },
  {
    etiqueta: "🍪 Galletas para Santa",
    texto: "Santa, te dejaré galletas de jengibre y un vaso de leche junto al árbol.",
  },
  {
    etiqueta: "🧸 Lista de juguetes",
    texto:
      "Querido Santa, en mi lista de deseos hay una bicicleta, un rompecabezas y un peluche muy suave.",
  },
  {
    etiqueta: "🐶 Mi mascota",
    texto:
      "Santa, te presento a mi perrito: es mi mejor amigo y también quiere conocer a Rodolfo.",
  },
  {
    etiqueta: "📚 Logros en la escuela",
    texto:
      "Santa, este año estudié mucho y saqué buenas calificaciones en la escuela.",
  },
  {
    etiqueta: "🕯️ Alguien que extraño",
    texto:
      "Santa, esta Navidad extraño mucho a mi abuelito; ojalá pueda sentir mi cariño desde el cielo.",
  },
  {
    etiqueta: "🌍 Deseo para el mundo",
    texto:
      "Santa, mi deseo más grande es que haya paz en el mundo y que ningún niño pase frío esta Navidad.",
  },
  {
    etiqueta: "💌 Gracias, Santa",
    texto: "Querido Santa, solo quería darte las gracias por toda la magia que traes cada Navidad.",
  },
];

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
  const [postalActual, setPostalActual] = useState<CartaRegistro | null>(null);
  /** true si la postal actual es una respuesta recién llegada (se anima al abrirla). */
  const [postalNueva, setPostalNueva] = useState(false);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  const { modo: modoLuces, siguiente: siguienteModoLuces } = useModoLuces();
  /** Última sugerencia elegida; `n` reinicia la animación de chispas en cada clic. */
  const [chispa, setChispa] = useState<{ etiqueta: string | null; n: number }>({ etiqueta: null, n: 0 });
  const cartaRef = useRef<HTMLTextAreaElement>(null);

  const [cartasRecientes, setCartasRecientes] = useState<CartaRegistro[]>([]);
  const [cargandoRecientes, setCargandoRecientes] = useState(false);
  const [errorRecientes, setErrorRecientes] = useState<string | null>(null);

  const cargarCartasRecientes = useCallback(async () => {
    setCargandoRecientes(true);
    setErrorRecientes(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch("/api/carta", {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await parseJsonSafe<{
        cartas?: CartaRegistro[];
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
        // Se combinan con las ya conocidas: si la consulta llega a otra instancia
        // del servidor (memoria distinta), las cartas recién enviadas no desaparecen.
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
  }, []);

  function alternarSonido() {
    const activo = !sonidoActivo;
    setSonidoActivo(activo);
    guardarPreferenciaSonido(activo);
    if (activo) tocarCascabeles();
  }

  function abrirPostal(item: CartaRegistro) {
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

  function aplicarSugerencia(etiqueta: string, textoSugerido: string) {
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
    setCarta((actual) => {
      const limpio = actual.trim();
      if (!limpio) {
        return textoSugerido.slice(0, MAX_CARTA_LENGTH);
      }
      const combinado = `${limpio} ${textoSugerido}`;
      return combinado.slice(0, MAX_CARTA_LENGTH);
    });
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
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
        carta?: CartaRegistro;
      }>(res);

      if (!res.ok || !data?.carta) {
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

      const nueva = data.carta;
      await minimo;
      setPostalActual(nueva);
      setPostalNueva(true);
      setCartasRecientes((prev) => combinarCartas([nueva], prev));
      setErrorRecientes(null);
      setCarta("");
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

      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-12 pb-48 sm:px-6 sm:pb-60 lg:px-8 lg:pt-14 lg:pb-72">
        {/* Encabezado */}
        <header className="animate-fade-up print-hide mb-8 text-center lg:mb-10">
          <HeaderGarland />
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase backdrop-blur-xs">
            <span aria-hidden="true">✨</span>
            Entrega garantizada en Nochebuena
          </div>
          <h1 className="titulo-brillo font-serif text-3xl font-bold tracking-tight text-amber-100 drop-shadow-[0_2px_12px_rgba(245,158,11,0.22)] sm:text-4xl lg:text-5xl">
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
                  className="font-serif text-xl font-bold text-amber-100 sm:text-2xl"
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

            <form onSubmit={manejarEnvio} className="space-y-4" noValidate>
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
                  aria-invalid={Boolean(fieldErrors.carta)}
                  aria-describedby={fieldErrors.carta ? "error-carta" : undefined}
                  value={carta}
                  onChange={(e) => {
                    setCarta(e.target.value);
                    if (error) setError(null);
                    if (fieldErrors.carta) {
                      setFieldErrors((prev) => ({ ...prev, carta: undefined }));
                    }
                  }}
                  placeholder="Querido Santa, este año quiero contarte..."
                  disabled={enviando}
                  className={`papel-carta block w-full resize-y rounded-xl border-2 py-3 pr-4 pl-12 font-hand text-[22px] shadow-inner transition focus:ring-4 focus:outline-none disabled:opacity-60 ${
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
              </div>

              {/* Chips de sugerencias rápidas */}
              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-amber-200/80 uppercase">
                  Sugerencias rápidas
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGERENCIAS_RAPIDAS.map((sug) => (
                    <button
                      key={sug.etiqueta}
                      type="button"
                      disabled={enviando}
                      onClick={() => aplicarSugerencia(sug.etiqueta, sug.texto)}
                      className="adorno relative inline-flex items-center rounded-full border border-amber-300/25 bg-[#16294D] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:border-amber-300/60 hover:bg-[#1E3663] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none disabled:opacity-50"
                    >
                      {sug.etiqueta}
                      {chispa.etiqueta === sug.etiqueta && (
                        <span key={chispa.n} aria-hidden="true" className="chispas" />
                      )}
                    </button>
                  ))}
                </div>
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
                disabled={enviando}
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
                className="font-serif text-xl font-bold text-amber-100 sm:text-2xl"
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
                <EscenaEnvio />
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
                <ul className="night-scrollbar max-h-[520px] space-y-4 overflow-y-auto px-1 pt-1 pb-2">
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
              )}
            </div>
          </section>
        </div>
      </main>

      <Paisaje />

      {/* Cambia la animación de las luces */}
      <BotonLuces modo={modoLuces} onCambiar={siguienteModoLuces} />

      {/* Sonido de cascabeles (apagado por defecto) */}
      <button
        type="button"
        onClick={alternarSonido}
        aria-pressed={sonidoActivo}
        aria-label={sonidoActivo ? "Desactivar sonido de cascabeles" : "Activar sonido de cascabeles"}
        title={sonidoActivo ? "Sonido activado" : "Sonido desactivado"}
        className="print-hide fixed right-3 bottom-3 z-30 flex h-10 w-10 sm:right-4 sm:bottom-4 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-amber-300/40 bg-[#0F1E3A]/90 text-xl shadow-lg shadow-black/40 backdrop-blur-md transition hover:scale-105 hover:border-amber-300/70 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <span
          key={sonidoActivo ? "on" : "off"}
          aria-hidden="true"
          className={sonidoActivo ? "campana-suena" : undefined}
        >
          {sonidoActivo ? "🔔" : "🔕"}
        </span>
      </button>
    </div>
  );
}
