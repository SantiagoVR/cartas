# 📮 El Buzón de Santa

Aplicación web navideña: escribes una carta a Santa con tu nombre y tu ciudad, y Santa te responde con una postal personalizada escrita por **Gemini**. Las cartas que pasan una revisión automática aparecen en «Cartas recientes» durante 10 días, solo con el nombre de pila y la ciudad.

Hecha con Next.js 15, React 19 y Tailwind CSS v4. Corre en Google Cloud Run, con Vertex AI y Firestore.

## Qué hace

- **Respuestas de Santa con Gemini** (`gemini-3.8-flash` en Vertex AI): responden a lo que dice cada carta, cuidan los temas delicados y siempre están en español. Si Gemini tarda, se lanza un segundo intento en paralelo; si aun así no responde, se usa una plantilla.
- **Moderación antes de publicar:** Gemini revisa cada carta. Si tiene groserías, datos personales o temas delicados, no se publica.
- **Privacidad:** las cartas se borran solas a los 10 días (TTL de Firestore). Las métricas son anónimas: nunca registran nombre, ciudad, texto ni IP.
- **Revisión de ortografía** opcional, solo para cartas en español.
- **Postal ilustrada** con 11 Santas temáticos, sellos y matasellos. Se puede descargar como imagen o compartir.
- **Ambientación:** nieve, luces navideñas, aurora boreal, el taller de Santa animado y villancicos sintetizados con Web Audio, sin archivos de audio.
- **Accesible:** respeta «reducir movimiento» y funciona con lectores de pantalla (revisado con axe-core).

## Requisitos

- Node.js 22
- Un proyecto de Google Cloud con:
  - **Vertex AI** activado;
  - una base de datos de **Firestore** en modo nativo con id `cartas`, con políticas TTL en el campo `expiraEn` de las colecciones `cartas` y `contadores`.
- [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) con credenciales locales:

  ```bash
  gcloud auth application-default login
  ```

No hay llaves de API: la app usa las credenciales predeterminadas (ADC) en local y la cuenta de servicio en Cloud Run.

Para usar tu propio proyecto, define estas variables de entorno (en local, en `.env.local`; en Cloud Run, con `--set-env-vars`):

| Variable | Por defecto |
| --- | --- |
| `GCP_PROYECTO` | `carta-santa-026` |
| `FIRESTORE_BASE_DE_DATOS` | `cartas` |
| `GEMINI_MODELO` | `gemini-3.8-flash` |
| `GEMINI_UBICACION` | `global` |

## En local

```bash
npm install
npm run dev        # http://localhost:3000
```

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Build de producción y servidor |
| `npm run lint` | ESLint |
| `npm test` | Pruebas (Vitest). Simulan Gemini y Firestore; no necesitan credenciales |
| `npm run eval:santa` | Manda 11 cartas de prueba a Gemini real y revisa las respuestas con criterios automáticos |
| `npm run metricas` | Resumen de métricas del servicio desde Cloud Logging (últimos 7 días; `-- 30` para 30) |

## Despliegue en Cloud Run

```bash
gcloud run deploy buzon-de-santa \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --max-instances 3
```

La cuenta de servicio de Cloud Run necesita `roles/aiplatform.user` y `roles/datastore.user`.

## Estructura

```
src/
├── app/            # Página principal y rutas /api/carta, /api/cartas, /api/ortografia, /api/evento
├── components/     # FormularioCarta, CorreoPoloNorte, Postal, Santas, taller, luces, nieve…
├── hooks/          # useSugerencias, useCartasRecientes, useReducedMotion
├── styles/         # CSS por tema, importado en orden desde app/globals.css
└── lib/            # Lógica: configuración, Gemini, Firestore, moderación, prompt de Santa, métricas, música…
tests/              # Pruebas con Vitest
evals/              # Evaluación del prompt con Gemini real
scripts/            # Resumen de métricas y lanzador de Vitest
infra/              # Métrica de registros y alertas de Cloud Monitoring
```

Los módulos de `src/lib` que solo deben correr en el servidor (Gemini, Firestore, contadores, métricas e instrucciones) importan `server-only`: si alguno se importara desde el navegador, el build fallaría.

La especificación completa, con las decisiones tomadas, está en [SPEC.md](SPEC.md).

## Licencia

[MIT](LICENSE)
