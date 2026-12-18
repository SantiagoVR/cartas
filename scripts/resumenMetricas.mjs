/**
 * Convierte las entradas de Cloud Logging (salida de `gcloud logging read --format=json`)
 * en un resumen de métricas. Función pura: la prueban tests/resumenMetricas.test.ts.
 */

function contar(mapa, clave) {
  mapa[clave] = (mapa[clave] ?? 0) + 1;
}

/** Percentil por el método del rango más cercano, sobre una lista ya ordenada. */
export function percentil(ordenados, p) {
  if (ordenados.length === 0) return null;
  const rango = Math.ceil((p / 100) * ordenados.length);
  return ordenados[Math.min(ordenados.length, Math.max(1, rango)) - 1];
}

/**
 * Resume la latencia de un grupo de llamadas a Gemini. Las canceladas (el otro
 * intento llegó antes) no entran en los percentiles, porque no terminaron.
 */
function resumirLatencia({ ms, estados, segundos }) {
  const ordenados = [...ms].sort((a, b) => a - b);
  const total = Object.values(estados).reduce((a, b) => a + b, 0);
  return {
    llamadas: total,
    p50: percentil(ordenados, 50),
    p90: percentil(ordenados, 90),
    p95: percentil(ordenados, 95),
    max: ordenados.at(-1) ?? null,
    segundosIntentos: segundos,
    porEstado: ordenar(estados),
  };
}

function ordenar(mapa) {
  return Object.fromEntries(Object.entries(mapa).sort((a, b) => b[1] - a[1]));
}

/**
 * @param {Array<{ timestamp?: string, jsonPayload?: Record<string, unknown> }>} entradas
 * @param {string} [zonaHoraria] zona IANA para agrupar por día (por defecto, la del sistema)
 */
export function resumirMetricas(entradas, zonaHoraria) {
  const formatoDia = new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaHoraria,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const resumen = {
    cartas: 0,
    porTema: {},
    porSanta: {},
    porOrigen: {},
    porRespaldo: {},
    porDispositivo: {},
    porLongitud: {},
    porDia: {},
    rechazos: {},
    descargas: 0,
    compartidas: 0,
    sugerencias: {},
    publicadas: 0,
    porModeracion: {},
    ortografia: {},
    noGuardadas: 0,
    latencia: {},
  };

  for (const entrada of entradas) {
    const datos = entrada?.jsonPayload;
    if (!datos || typeof datos.metrica !== "string") continue;

    switch (datos.metrica) {
      case "carta_enviada": {
        resumen.cartas += 1;
        const temas = Array.isArray(datos.temas) && datos.temas.length > 0 ? datos.temas : ["ninguno"];
        for (const tema of temas) contar(resumen.porTema, String(tema));
        contar(resumen.porSanta, String(datos.santa ?? "desconocido"));
        contar(resumen.porOrigen, String(datos.origen ?? "plantilla"));
        if (datos.origen === "plantilla" && datos.respaldo) contar(resumen.porRespaldo, String(datos.respaldo));
        contar(resumen.porDispositivo, String(datos.dispositivo ?? "desconocido"));
        contar(resumen.porLongitud, String(datos.longitud ?? "desconocida"));
        if (datos.publicable === true) resumen.publicadas += 1;
        if (datos.moderacion) contar(resumen.porModeracion, String(datos.moderacion));
        if (entrada.timestamp) {
          const fecha = new Date(entrada.timestamp);
          if (!Number.isNaN(fecha.getTime())) contar(resumen.porDia, formatoDia.format(fecha));
        }
        break;
      }
      case "carta_rechazada":
        contar(resumen.rechazos, String(datos.motivo ?? "desconocido"));
        break;
      case "postal_descargada":
        resumen.descargas += 1;
        break;
      case "postal_compartida":
        resumen.compartidas += 1;
        break;
      case "ortografia_revisada":
        contar(resumen.ortografia, String(datos.resultado ?? "desconocido"));
        break;
      case "carta_no_guardada":
        resumen.noGuardadas += 1;
        break;
      case "gemini_llamada": {
        const clave = `${datos.uso ?? "desconocido"} · ${datos.ubicacion ?? "desconocida"}`;
        const grupo = (resumen.latencia[clave] ??= { ms: [], estados: {}, segundos: 0 });
        const estado = String(datos.estado ?? "desconocido");
        contar(grupo.estados, estado);
        if (Number(datos.intento) > 1) grupo.segundos += 1;
        if (estado !== "cancelada" && typeof datos.ms === "number") grupo.ms.push(datos.ms);
        break;
      }
      case "sugerencia_usada":
        contar(resumen.sugerencias, String(datos.sugerencia ?? "desconocida"));
        break;
    }
  }

  return {
    ...resumen,
    porTema: ordenar(resumen.porTema),
    porSanta: ordenar(resumen.porSanta),
    porOrigen: ordenar(resumen.porOrigen),
    porRespaldo: ordenar(resumen.porRespaldo),
    porDispositivo: ordenar(resumen.porDispositivo),
    porLongitud: ordenar(resumen.porLongitud),
    porDia: Object.fromEntries(Object.entries(resumen.porDia).sort(([a], [b]) => a.localeCompare(b))),
    rechazos: ordenar(resumen.rechazos),
    sugerencias: ordenar(resumen.sugerencias),
    porModeracion: ordenar(resumen.porModeracion),
    ortografia: ordenar(resumen.ortografia),
    latencia: Object.fromEntries(
      Object.entries(resumen.latencia)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([clave, grupo]) => [clave, resumirLatencia(grupo)])
    ),
  };
}
