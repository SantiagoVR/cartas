/**
 * Convierte las entradas de Cloud Logging (salida de `gcloud logging read --format=json`)
 * en un resumen de métricas. Función pura: la prueban tests/resumenMetricas.test.ts.
 */

function contar(mapa, clave) {
  mapa[clave] = (mapa[clave] ?? 0) + 1;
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
  };
}
