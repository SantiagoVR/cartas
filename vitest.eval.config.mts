import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Evaluaciones con Gemini real (npm run eval:santa). No forman parte de npm test. */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["evals/**/*.eval.ts"],
    environment: "node",
    testTimeout: 120_000,
    // Muestra el texto de cada respuesta aunque la prueba pase.
    silent: false,
    maxConcurrency: 6,
  },
});
