#!/usr/bin/env node
/**
 * Resumen de métricas del buzón publicado en Cloud Run.
 *
 * Uso:  npm run metricas            (últimos 7 días)
 *       npm run metricas -- 30      (últimos 30 días)
 *
 * Requiere gcloud con sesión iniciada y permiso de lectura de registros
 * (roles/logging.viewer) en el proyecto donde está el servicio.
 */

import { spawnSync } from "node:child_process";
import { resumirMetricas } from "./resumenMetricas.mjs";

const SERVICIO = process.env.SERVICIO ?? "buzon-de-santa";
const dias = Number.parseInt(process.argv[2] ?? "7", 10);

if (!/^[a-z][a-z0-9-]{0,62}$/.test(SERVICIO)) {
  console.error(`Nombre de servicio inválido: ${SERVICIO}`);
  process.exit(1);
}

if (!Number.isInteger(dias) || dias < 1 || dias > 30) {
  console.error("Indica un número de días entre 1 y 30, por ejemplo: npm run metricas -- 14");
  process.exit(1);
}

const filtro = [
  'resource.type="cloud_run_revision"',
  `resource.labels.service_name="${SERVICIO}"`,
  "jsonPayload.metrica:*",
].join(" AND ");

const args = ["logging", "read", filtro, `--freshness=${dias}d`, "--format=json", "--limit=50000"];
const opciones = { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 };

// En Windows gcloud es un .cmd y solo se puede lanzar con shell: hay que entrecomillar a mano.
const resultado =
  process.platform === "win32"
    ? spawnSync(
        ["gcloud", ...args].map((x) => (/[\s"]/.test(x) ? `"${x.replace(/"/g, '\\"')}"` : x)).join(" "),
        { ...opciones, shell: true }
      )
    : spawnSync("gcloud", args, opciones);

if (resultado.status !== 0) {
  console.error("No se pudieron leer los registros de Cloud Logging:");
  console.error(resultado.stderr || resultado.error?.message);
  process.exit(1);
}

const r = resumirMetricas(JSON.parse(resultado.stdout || "[]"));

function tabla(titulo, mapa) {
  const filas = Object.entries(mapa);
  console.log(`\n${titulo}`);
  if (filas.length === 0) {
    console.log("  (sin datos)");
    return;
  }
  const ancho = Math.max(...filas.map(([k]) => k.length));
  for (const [clave, valor] of filas) console.log(`  ${clave.padEnd(ancho)}  ${valor}`);
}

console.log(`📮 Métricas de ${SERVICIO} — últimos ${dias} días`);
console.log(`\nCartas enviadas: ${r.cartas}`);
console.log(`Postales descargadas: ${r.descargas}`);
console.log(`Postales compartidas: ${r.compartidas}`);
tabla("Cartas por día", r.porDia);
tabla("Temas (una carta puede tener hasta 2)", r.porTema);
tabla("Santa que firmó", r.porSanta);
tabla("Quién escribió la respuesta (ia = Gemini)", r.porOrigen);
tabla("Por qué se usó la plantilla", r.porRespaldo);
tabla("Dispositivo", r.porDispositivo);
tabla("Longitud de la carta", r.porLongitud);
tabla("Sugerencias rápidas usadas", r.sugerencias);
console.log(`\nPublicadas en "Cartas recientes": ${r.publicadas} de ${r.cartas}`);
tabla("Moderación (apta = se publica; error, tiempo y tope_diario = no se revisó)", r.porModeracion);
tabla("Revisión de ortografía", r.ortografia);
console.log(`\nCartas que no se pudieron guardar en Firestore: ${r.noGuardadas}`);

const segundos = (ms) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)} s`);
console.log("\nLatencia de Gemini (por uso · ubicación; sin contar las canceladas)");
const grupos = Object.entries(r.latencia);
if (grupos.length === 0) console.log("  (sin datos)");
for (const [clave, l] of grupos) {
  const estados = Object.entries(l.porEstado).map(([e, n]) => `${e} ${n}`).join(", ");
  console.log(
    `  ${clave}: ${l.llamadas} llamadas · p50 ${segundos(l.p50)} · p90 ${segundos(l.p90)} · p95 ${segundos(l.p95)} · máx ${segundos(l.max)}`
  );
  console.log(`      segundos intentos: ${l.segundosIntentos} · ${estados}`);
}
tabla("Envíos rechazados", r.rechazos);
