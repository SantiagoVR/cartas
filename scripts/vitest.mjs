#!/usr/bin/env node
/**
 * Lanza Vitest con la letra de unidad en mayúscula (solo importa en Windows).
 *
 * Si Vitest arranca desde una ruta "c:\..." (por ejemplo, la terminal de VS Code),
 * sus procesos de prueba cargan Vitest como "file:///c:/..." mientras que las
 * pruebas lo importan como "file:///C:/...". Node los trata como dos módulos
 * distintos y todas las pruebas fallan con "Vitest failed to find the runner".
 *
 * Uso: node scripts/vitest.mjs run   (lo hace `npm test`)
 */

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const conUnidadMayuscula = (ruta) => ruta.replace(/^([a-z]):/, (_, letra) => `${letra.toUpperCase()}:`);

const raiz = conUnidadMayuscula(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const vitest = path.join(raiz, "node_modules", "vitest", "vitest.mjs");

const resultado = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: raiz,
  stdio: "inherit",
});

if (resultado.error) {
  console.error(resultado.error.message);
  process.exit(1);
}
process.exit(resultado.status ?? 1);
