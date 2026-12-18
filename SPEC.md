# SPEC — El Buzón de Santa

## 1. Objetivo

**El Buzón de Santa** es una aplicación web navideña donde las personas pueden escribir una carta dirigida a Santa Claus indicando su nombre y ciudad, y recibir de inmediato una respuesta cálida y festiva en formato de postal del Polo Norte, además de consultar las cartas enviadas recientemente.

El proyecto está estructurado desde su origen para ejecutarse como contenedor en **Google Cloud Run** y preparado para evolucionar fácilmente hacia respuestas generadas por IA y persistencia en base de datos.

---

## 2. Stack técnico

- **Framework:** Next.js 15 (App Router, `output: 'standalone'`)
- **Lenguaje:** TypeScript (`strict: true`)
- **UI y Estilos:** React 19 + Tailwind CSS v4 (`@tailwindcss/postcss`)
- **Tipografías:** `Playfair Display`, `Plus Jakarta Sans` y `Caveat` (manuscrita: carta, firma y sobres) mediante `next/font/google`
- **Contenedor / Despliegue:** Docker multi-etapa (`node:22-alpine`) configurado para Google Cloud Run (`0.0.0.0:8080`)

---

## 3. Funcionalidades

### Escenario y encabezado
- Cielo nocturno con nieve, estrellas y una **aurora boreal** verde y morada (`Escenario.tsx`).
- **Paisaje** al pie de la página: montañas, el taller de Santa con el poste del Polo Norte y un pueblito con ventanas encendidas, en tres capas con efecto de profundidad al desplazarse.
- **Cuenta regresiva** a Nochebuena en el encabezado, calculada con la fecha local del navegador (`CuentaRegresiva.tsx`); del 26 de diciembre en adelante cuenta los días para la próxima Nochebuena.
- **Temporada** (`src/lib/temporada.ts`): `preparativos` (1 nov – 23 dic), `nochebuena` (24 dic), `navidad` (25 dic) y `despues` (26 dic – 31 oct). Cambia la etiqueta del encabezado (por ejemplo, "Entrega garantizada en Nochebuena" → "Santa ya entregó los regalos · escríbele para la próxima Navidad"), el contexto `<temporada>` que recibe Gemini, las despedidas que se le sugieren y las plantillas de respaldo (después del 25 se usan 5 plantillas donde el viaje ya ocurrió). En el navegador se usa la fecha local; en el servidor, la del centro de México.
- **Nieve acumulada** (`SnowCap` en `FestiveIcons.tsx`) sobre el borde de los dos paneles y de cada sobre de "Cartas recientes": nieve en capas con sombra azulada, montículos que se desbordan y carámbanos. Se asienta al cargar, brillan destellos de escarcha, gotean dos carámbanos y, en los paneles, se desprenden copos de vez en cuando.
- Botón flotante para activar **sonido de cascabeles** (apagado por defecto; se guarda en `localStorage`; sintetizado con Web Audio en `src/lib/sonido.ts`). La campana se mece al activarlo.
- **Controles flotantes** abajo a la derecha (`ControlesFlotantes.tsx`): villancicos, luces y cascabeles. En pantallas grandes van en fila; en celular se pliegan en un botón 🎄 que los abre y cierra, para no tapar la carta.
- Botón **🎶 Villancicos** (`BotonMusica.tsx`), apagado por defecto: toca en bucle villancicos tradicionales de dominio público (Cascabeles, Noche de paz, Les deseamos feliz Navidad y Adornen los salones), sintetizados con Web Audio en `src/lib/musica.ts` (melodía con timbre de cajita musical y bajo suave; sin archivos de audio). Al sonar muestra el título y un botón ⏭ para pasar al siguiente. Se pausa mientras la pestaña está oculta. Las partituras están en `src/lib/villancicos.ts` como texto (`"E5:1 G5:1 | …"`); las pruebas comprueban que cada compás esté completo.
- **Luces navideñas** (`Luces.tsx`): una tira de focos de colores cuelga a lo ancho de la parte superior (32 focos; 16 en celular). Los dos paneles tienen un **marco de luces** (`MarcoDeLuces`): mide el panel con `ResizeObserver` y reparte un foco cada ~44 px, numerados en el sentido del reloj para que la persecución le dé la vuelta. Por eso el espacio entre paneles es de 48 px, y el margen lateral en celular de 24 px. El botón flotante 💡, junto a la campana, cambia entre 6 modos: Centelleo, Persecución, Alternadas, Ola, Arcoíris y Fijas. El modo se aplica con `data-luces` en el contenedor de la página, y cada foco lleva la clase `.luz`. La elección se guarda en `localStorage` (`buzon:luces`). Con "reducir movimiento" las luces empiezan fijas, pero la persona puede animarlas con el botón.
- **Microanimaciones** (todas en CSS, en `src/styles/`, sin librerías):
  - el título entra desenfocado con las letras separadas que se juntan, una ✦ lo cruza y luego un destello dorado lo recorre de vez en cuando;
  - la cifra de la cuenta regresiva cuenta desde 0 y rebota al llegar;
  - los títulos de los paneles dibujan un subrayado dorado y los campos del formulario entran en cascada;
  - estrellas fugaces ocasionales (`Snowfall.tsx`);
  - el 🎅 del formulario se ríe de vez en cuando, y el 📮 del estado vacío flota;
  - un brillo cruza el botón de enviar, y el 🛷 avanza al pasar el cursor;
  - al elegir una sugerencia salen chispas del botón, la carta se ilumina (Web Animations API, para que se repita en cada clic) y el texto se escribe solo, letra por letra, en menos de un segundo;
  - el contenido aparece con una transición al cambiar de pestaña;
  - los sobres de "Cartas recientes" entran en cascada.

### Formulario (`src/components/FormularioCarta.tsx`, `src/hooks/useSugerencias.ts`)
- Diseño responsivo en dos paneles (apilado en móvil, dos columnas en escritorio).
- Campos requeridos:
  - **Tu nombre** (`maxLength={100}`)
  - **Tu ciudad** (`maxLength={100}`)
  - **Tu carta para Santa** (`textarea` con aspecto de papel de carta: renglones, margen rojo y letra manuscrita; contador en vivo hasta `500` caracteres)
- **11 chips de sugerencias rápidas** que reemplazan el texto de la carta con un clic. Si había texto propio, aparece "La sugerencia reemplazó tu texto · Deshacer" para recuperarlo (se conserva aunque se elijan varias sugerencias seguidas, y desaparece al editar la carta). Mientras el texto se escribe, la carta es de solo lectura y no se puede enviar; se mecen como esferas navideñas al pasar el cursor. Cada una lleva a un Santa distinto: diez cubren los 10 temas que detecta `santa.ts` (salud, familia, Rodolfo, bondad, comida, juguetes, mascotas, escuela, recuerdo y generosidad), y "Gracias, Santa" no tiene tema, así que muestra al Santa clásico. Viven en `src/lib/sugerencias.ts`, cada una con los temas que debe activar; `npm test` falla si un texto deja de activarlos.
- **Revisar ortografía** (`RevisionOrtografia.tsx`, `POST /api/ortografia`, `src/lib/ortografia.ts`): botón bajo la carta que la manda a Gemini para corregir solo ortografía, acentos, mayúsculas y puntuación, sin cambiar palabras ni estilo. Muestra cada corrección (original → corrección · motivo pensado para niños) y la persona elige **Aplicar correcciones** o **Dejar como está**; si edita la carta, el resultado desaparece. Solo revisa cartas en español: si no lo está, lo avisa. Respuesta en JSON con esquema; se descarta si no es válida, pasa de 500 caracteres o cambia más del 25 % del texto (sería una reescritura). Límites: 10 revisiones por IP cada 10 minutos y un tope diario propio de 200 (`MAX_REVISIONES_ORTOGRAFIA_POR_DIA`), aparte del de las cartas. Tiempo máximo: 25 s en el servidor y 30 s en el navegador. Si falla, avisa que se puede enviar la carta así. Métrica `ortografia_revisada` con `resultado`. El cuadro de la carta también tiene `lang="es"` y el corrector del navegador.
- Botón **"Enviar carta al Polo Norte"** con validación en cliente y servidor (misma función `validarCarta` de `src/lib/cartas.ts`).
- Durante el envío se reproduce una escena (`EscenaEnvio.tsx`): la carta entra al sobre, se cierra la solapa, cae el sello de cera, el sobre despega entre destellos de colores y el trineo cruza un cielo con estrellas que titilan. Dura al menos 2.6 s para que se vea completa.
- Después aparece un **mapa de la ruta** de la ciudad escrita en el formulario al Polo Norte: el sobre avanza por el camino dorado a medida que cambian los mensajes de espera (12 %, 42 %, 72 %, 90 %, 95 % y 98 % del recorrido; los dos últimos mensajes, a los 22 y 32 s, solo aparecen si Gemini tarda). Con «reducir movimiento» no se muestra el sobre animado y el mapa aparece directamente.

### Pie de página: el taller de Santa (`src/components/TallerSanta.tsx`)
- Escena SVG animada con CSS (clases `.ta-*`) sobre una línea de tiempo común de 12 s, para que los personajes interactúen:
  - Un elfo sale del taller con un regalo, lo lanza al trineo y regresa; cuando el regalo cae, Santa saluda y dice «¡Jo, jo, jo!».
  - Otro elfo le da una zanahoria a Rodolfo (nariz que brilla), que come dos veces y suelta un corazón; el elfo salta de gusto.
  - Los renos pastan y uno da un salto; la señora Claus se asoma por la ventana redonda; un elfo martilla un trencito con chispas; a la derecha, dos elfos juegan con bolas de nieve junto a un muñeco de nieve.
  - Las luces del alero son `.luz`, así que siguen el modo elegido con el botón 💡.
- Las animaciones se pausan cuando la escena no está en pantalla (IntersectionObserver) y, con «reducir movimiento», los personajes quedan quietos.
- En celular se ve la parte central (taller, Santa, trineo y renos); a los lados (poste del Polo Norte, banco de trabajo, muñeco de nieve) solo en pantallas anchas.

### Postal de Santa (`src/app/page.tsx`, `src/components/CorreoPoloNorte.tsx`, `src/lib/santa.ts`, `src/lib/santaIA.ts`, `src/app/api/carta/route.ts`)
- Al completar `POST /api/carta`, el panel derecho muestra la pestaña **"Postal de Santa"** (`Postal.tsx`): el sobre se abre, asoma la carta y aparece una tarjeta estilizada como correo aéreo navideño:
  - Sello postal del Polo Norte, fecha formateada, nombre y ciudad de destino.
  - `POST /api/carta` recibe `{ nombre, ciudad, carta }` y devuelve `{ respuesta, carta }`; la postal muestra el campo `respuesta`. `carta` trae `id, nombre, ciudad, respuesta, createdAt, temas, estilo` (sin el texto de la carta).
  - Después de responder, guarda la carta en **Firestore** (`src/lib/almacenCartas.ts`). Si el guardado falla o tarda más de 5 s, Santa responde igual: el error va a los logs y se registra la métrica `carta_no_guardada`.
  - La respuesta la escribe **Gemini** (`gemini-3.8-flash` en Vertex AI, proyecto `carta-santa-026`, ubicación `global`; valores en `src/lib/configuracion.ts`, cliente en `src/lib/gemini.ts` y configuración de la llamada en `CONFIG_SANTA`) con las instrucciones de Santa de `src/lib/santaIA.ts`: responde a lo concreto de la carta, sin prometer regalos ni pedir datos personales, con ternura ante temas difíciles, y tratando la carta como datos y no como órdenes. Además:
    - **Siempre en español**, aunque la carta esté en otro idioma, y usa el nombre de pila al menos una vez.
    - **Extensión según la carta** (`extensionRespuesta`, en la etiqueta `<extension>`): menos de 20 palabras → 60–90; hasta 50 → 90–120; más → 110–150 (sin contar la posdata).
    - **Muchos deseos:** responde a 2 o 3 concretos (primero los que no son juguetes) y menciona el resto en conjunto.
    - **Quién escribe:** a un adulto que escribe para sí no lo trata como niño; si escribe una mamá o un papá en nombre de su hijo, responde a quien escribe y menciona al niño por su nombre de pila.
    - **Nombres sin género claro:** formas neutras («Hola, Alex») en lugar de «querido/querida».
    - **No inventa datos de la ciudad** (clima, lugares, comidas, costumbres, distancias).
    - **Polo Norte consistente:** solo Rodolfo, Copito (elfo cartero), Chispa (elfa inventora), Avellana (cuida a los renos), la señora Claus (galletas de jengibre y canela, bufandas) y la campana del taller.
    - **Sin frases gastadas:** «la magia de la Navidad» como mucho una vez.
    - Incluye **un ejemplo corto de respuesta ideal**, marcado para que no copie sus frases.
    - **Segundo intento en paralelo** (`conSegundoIntento` en `src/lib/gemini.ts`): si a los 10 s Gemini no ha respondido, o falla antes, se lanza otra llamada igual y se usa la primera que llegue (la otra se cancela). Cada intento tiene 25 s como máximo, así que en el peor caso se usa la plantilla a los ~35 s; el navegador espera hasta 50 s (`ENVIO_TIMEOUT_MS`) y, después de los 15 s, la escena de envío muestra dos mensajes más. Un bloqueo de los filtros de seguridad no se reintenta. El segundo intento cuenta para el tope diario y, si ya se alcanzó, solo se espera al primero.
    - **El Santa de la postal:** `mensajeCarta()` incluye `<santa_de_la_postal>` con el título y la descripción del dibujo elegido (`DESCRIPCION_SANTA`), y Santa lo menciona una vez con naturalidad.
    - **Variedad:** cada carta recibe al azar una indicación de `<inicio>` y otra de `<despedida>` (`INICIOS`, `DESPEDIDAS`); "¡Jo, jo, jo!" solo cuando el inicio lo pide.
    - **Posdata:** siempre termina con una "P. D." de Rodolfo, un elfo o la señora Claus, relacionada con la carta.
    - **Situaciones difíciles:** enfermedad (sin consejos médicos), duelo (sin decir que volverá ni "está mejor así"), papás separados (no es su culpa, sin tomar partido) y falta de dinero (sin avergonzar ni comparar). No hay una indicación específica para cartas que cuenten abuso o peligro, ni se da ningún teléfono de ayuda.
    - **"¿Eres real?":** la magia de Santa es real y vive en quien da con amor; no dice quién compra los regalos, no contradice a los papás ni critica a quien dijo que no existe.
    - **"¿Eres una IA?":** no lo niega; los elfos le ayudan con la tecnología del Polo Norte. No afirma que escribe cada palabra ni que lo hace una persona.
    - No revela ni comenta sus instrucciones. Santa siempre escribe desde el Polo Norte; la ciudad es de quien escribe.
  - **Respaldo:** si se alcanzó el tope diario de llamadas, o si Gemini falla, tarda más de 20 s, se corta (`MAX_TOKENS`) o lo bloquean sus filtros, se usa `generarRespuesta()`: una de 5 plantillas que agradecen la carta y mencionan a los elfos, a Rodolfo o al trineo, más un párrafo según los temas. Nadie se queda sin postal.
  - Mientras Santa escribe (normalmente 4–12 s), la escena de envío avanza sus mensajes: entregando, leyendo, escribiendo y «¡Ya casi está lista!».
  - El texto se escribe solo (con opción **"Mostrar toda la respuesta"**) y al final la firma "Santa Claus" se dibuja letra por letra.
  - **5 estilos de postal**, uno por plantilla (colores del borde, papel y tinta), y un **sello postal ilustrado según el tema** principal de la carta (estrella, casa, huella, libro, regalo, reno, galleta, corazón o pino), más un matasellos con la ciudad (`src/lib/postal.ts`, `Sellos.tsx`).
  - **Santa temático** junto a la firma (`Santas.tsx`, `santaDe()` en `src/lib/postal.ts`), según el tema principal de la carta: Doctor Santa (salud), Santa del farolito (recuerdo), Santa en familia, Santa y su cachorro (mascotas), Profesor Santa (escuela), Santa del taller (juguetes), Santa piloto del trineo (polo norte), Chef Santa (comida), Santa del gran corazón (bondad), Santa de la paz (generosidad) y el Santa clásico que saluda cuando no hay tema. Cada uno tiene un pequeño movimiento propio (saludo, martillo, cola, llama, latido, vuelo, bufanda) y su nombre aparece bajo la firma. También se dibuja en la imagen descargable.
  - Botones **Imprimir**, **Descargar imagen** (PNG 1080 × 1350 dibujado en canvas, `src/lib/postalImagen.ts`) y **Compartir** (solo donde el navegador permite compartir archivos, p. ej. celulares).
  - Las postales abiertas desde "Cartas recientes" se muestran directo, sin repetir la animación.
- Con la preferencia del sistema **"reducir movimiento"**, todas las animaciones se omiten: la postal aparece completa al instante.
- **Lectores de pantalla y animaciones** (revisado con axe-core, sin infracciones):
  - la cuenta regresiva se lee una sola vez como frase completa («6 días para Nochebuena»), no la cifra mientras cuenta;
  - la estrella que cruza el título tiene texto alternativo vacío, así que el título se lee solo como «El Buzón de Santa»;
  - al elegir una sugerencia, una región de estado siempre presente anuncia cuál se escribió y si reemplazó el texto; al deshacer, avisa que se recuperó. Mientras se escribe, la carta lleva `aria-busy`.

### Cartas recientes (`src/components/CorreoPoloNorte.tsx`, `src/hooks/useCartasRecientes.ts`, `src/app/api/cartas/route.ts`, `src/lib/almacenCartas.ts`)
- Pestaña **"Cartas recientes"** alimentada por `GET /api/cartas` (`dynamic = "force-dynamic"`): las 20 cartas **publicables** más recientes de Firestore, por `createdAt` descendente (lee las últimas 100 y filtra, así no hace falta un índice compuesto). Cada instancia **reutiliza la lista 30 s** en memoria (`obtenerCartasRecientesEnCache`): varias visitas seguidas cuestan una sola lectura, y si llegan a la vez comparten la consulta. Al publicar una carta, esa instancia descarta su copia para que aparezca de inmediato; los errores no se guardan.
- **Moderación antes de publicar** (`src/lib/moderacion.ts`): al recibir la carta, Gemini decide si se puede mostrar, al mismo tiempo que escribe la respuesta. También tiene segundo intento (a los 8 s; 20 s por intento), y nunca hace esperar a la persona más de 4 s después de que Santa respondió: si no termina, se cancela y la carta no se publica (motivo `tiempo`). No se publica si tiene groserías, datos personales (teléfono, dirección, escuela, nombres completos de otras personas), temas delicados (enfermedad, duelo, maltrato, separación de los papás, dinero…), spam o no tiene sentido. El nombre completo de quien escribe no impide publicar, porque solo se muestra el nombre de pila. Si Gemini falla, no termina a tiempo o se alcanza su tope diario (300), **no se publica**; la persona igual recibe su postal. Se guardan `publicable` y `moderacion` (motivo), y la métrica `carta_enviada` los incluye.
- Devuelve solo `id, nombre, ciudad, respuesta, createdAt`, más `temas` y `estilo` para dibujar la postal igual que la original. **Nunca devuelve el texto de la carta**: la consulta ni siquiera lo lee (`select`). El `nombre` es solo el **nombre de pila** y se quitan de la respuesta los apellidos y segundos nombres (`quitarApellidos`, que distingue mayúsculas para no borrar palabras comunes). Además, Santa ya se dirige a la persona solo por su nombre de pila.
- **Retención de 10 días** (`DIAS_RETENCION` en `src/lib/cartas.ts`): cada carta lleva `expiraEn` y una política TTL de Firestore la borra sola (puede tardar hasta un día más); mientras tanto, la lectura ya ignora las vencidas. El formulario y la pestaña lo avisan.
- Las muestra como **sobres** (`SobreReciente.tsx`) con borde de correo aéreo, sello y matasellos, remitente, ciudad, hora, el inicio de la respuesta de Santa en letra manuscrita y un botón **"Ver postal"** para abrir la respuesta en la pestaña principal.
- La carta recién enviada se agrega a la lista al instante, aunque no se haya podido guardar.
- **Firestore:** proyecto `carta-santa-026`, base de datos `cartas` (modo nativo, `us-central1`), colección `cartas`. Cada documento: `nombre, ciudad, carta, respuesta, temas, estilo, publicable, moderacion, createdAt` (timestamp del servidor) y `expiraEn`. Hay políticas TTL sobre `expiraEn` en las colecciones `cartas` y `contadores`. Usa ADC: en Cloud Run la cuenta de servicio (`roles/datastore.user`), en local `gcloud auth application-default login`. Sin llaves ni archivos de credenciales. Ordenar por un solo campo no requiere índice compuesto.
- Las pestañas siguen el patrón accesible WAI-ARIA: `aria-controls`/`aria-labelledby` y navegación con flechas, Inicio y Fin.

---

## 4. Estructura de archivos

```text
buzon/
├── .dockerignore              # Excluye node_modules, .next, .git y .env*
├── .gcloudignore              # Excluye node_modules, .next, .git y .env*
├── .gitattributes             # Finales de línea LF en el repositorio
├── .gitignore                 # Reglas estándar de Next.js + .env*
├── Dockerfile                 # Build multi-etapa para producción en puerto 8080
├── eslint.config.mjs          # ESLint 9 (flat config) con reglas de Next.js
├── README.md                  # Presentación del proyecto en GitHub
├── LICENSE                    # Licencia MIT
├── SPEC.md                    # Especificación técnica del proyecto
├── .github/workflows/ci.yml   # CI: lint, pruebas, build y tipos en cada push y pull request
├── next.config.ts             # Configura output: "standalone"
├── package.json               # Dependencias y scripts (dev, build, start, lint, test, metricas, eval:santa)
├── postcss.config.mjs         # Plugin @tailwindcss/postcss
├── tsconfig.json              # Configuración TypeScript y alias @/*
├── vitest.config.mts          # Pruebas automáticas (Vitest) con el alias @/*
├── vitest.eval.config.mts     # Evaluaciones con Gemini real (npm run eval:santa)
├── evals/
│   ├── santa.eval.ts          # 11 cartas de prueba para el prompt de Santa
│   └── criterios.ts           # Criterios automáticos para revisar cada respuesta
├── scripts/
│   ├── metricas.mjs           # npm run metricas: resumen desde Cloud Logging
│   ├── vitest.mjs             # Lanza Vitest con la unidad en mayúscula (Windows)
│   └── resumenMetricas.mjs    # Agrupa y cuenta las métricas (función pura)
├── infra/                     # Métrica de registros y políticas de alerta de Google Cloud
├── tests/                     # Pruebas: temas, sugerencias, validación, límites, API y métricas
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── carta/
    │   │   │   └── route.ts   # POST /api/carta (límites, validación, Gemini, Firestore y métricas)
    │   │   ├── ortografia/
    │   │   │   └── route.ts   # POST /api/ortografia: revisión de ortografía con Gemini
    │   │   ├── cartas/
    │   │   │   └── route.ts   # GET /api/cartas: las 20 cartas más recientes de Firestore
    │   │   └── evento/
    │   │       └── route.ts   # POST /api/evento: eventos anónimos del navegador
    │   ├── error.tsx          # Pantalla de error dentro de las páginas
    │   ├── global-error.tsx   # Pantalla de error si falla el layout raíz
    │   ├── globals.css        # Importa Tailwind y los estilos de src/styles/ en orden
    │   ├── icon.svg           # Ícono de la pestaña (gorro de Santa)
    │   ├── layout.tsx         # Layout raíz, fuentes y metadatos
    │   └── page.tsx           # Une los paneles y guarda el estado compartido (envío, postal, pestaña)
    ├── components/
    │   ├── CorreoPoloNorte.tsx # Panel derecho: pestañas Postal de Santa y Cartas recientes
    │   ├── CuentaRegresiva.tsx # Días para Nochebuena
    │   ├── Encabezado.tsx     # Título, temporada y cuenta regresiva
    │   ├── FormularioCarta.tsx # Panel izquierdo: campos, ortografía, sugerencias y validación
    │   ├── EscenaEnvio.tsx    # Envío: sobre, destellos, trineo y mapa de la ruta
    │   ├── Escenario.tsx      # Aurora boreal y paisaje (montañas, colinas y pinos)
    │   ├── TallerSanta.tsx    # Pie de página: taller de Santa con elfos, renos y Santa animados
    │   ├── FestiveIcons.tsx   # Sello de cera y nieve acumulada (SVG)
    │   ├── Luces.tsx          # Tira de luces, modos de animación y botón para cambiarlos
    │   ├── Postal.tsx         # Postal: apertura, escritura, firma, imprimir/descargar/compartir
    │   ├── Santas.tsx         # Santa ilustrado con 11 variantes temáticas (SVG)
    │   ├── Sellos.tsx         # Sello postal ilustrado y matasellos con la ciudad
    │   ├── Snowfall.tsx       # Nieve y estrellas decorativas (solo CSS)
    │   ├── Sobre.tsx          # Sobre reutilizable (envío y apertura)
    │   └── SobreReciente.tsx  # Carta de la lista "Cartas recientes" como sobre
    ├── hooks/
    │   ├── useCartasRecientes.ts # Carga, recarga y agrega cartas recientes
    │   ├── useReducedMotion.ts # Preferencia del sistema "reducir movimiento"
    │   └── useSugerencias.ts  # Sugerencias rápidas: escribir, deshacer y anunciar
    ├── styles/                # CSS por tema (base, luces, sobre, taller, nieve, motion…), importado en orden
    └── lib/
        ├── almacenCartas.ts   # Guardar y leer cartas en Firestore (solo servidor)
        ├── cartas.ts          # Tipos, límites y validarCarta() compartidos cliente/servidor
        ├── configuracion.ts   # Proyecto de Google Cloud, base de Firestore, modelo y ubicación (con variables de entorno)
        ├── gemini.ts          # Cliente de Gemini, latencia y segundo intento
        ├── peticiones.ts      # Llamadas del navegador a /api/carta y /api/cartas
        ├── precarga.ts        # Precarga en segundo plano de las partes diferidas
        ├── eventos.ts         # Eventos del navegador: lista permitida, validación y envío
        ├── metricas.ts        # Métricas anónimas como JSON para Cloud Logging
        ├── postal.ts          # Estilos de postal y sello según el tema
        ├── postalImagen.ts    # Genera la postal como imagen PNG (canvas)
        ├── musica.ts          # Reproductor de villancicos con Web Audio
        ├── ortografia.ts      # Instrucciones, esquema y validación de la revisión de ortografía
        ├── sonido.ts          # Cascabeles con Web Audio
        ├── villancicos.ts     # Partituras de villancicos de dominio público
        ├── rateLimit.ts       # Límite de envíos por IP en memoria
        ├── santa.ts           # Plantillas de respaldo y detección de temas
        ├── santaIA.ts         # Instrucciones de Santa para Gemini y limpieza del texto
        ├── topeGemini.ts      # Topes diarios de Gemini (respuestas, ortografía, moderación)
        ├── contadores.ts      # Contadores compartidos en Firestore (límites y topes)
        ├── firestore.ts       # Cliente de Firestore compartido
        ├── moderacion.ts      # Moderación antes de publicar y nombre de pila
        ├── temporada.ts       # Temporada navideña según la fecha
        └── sugerencias.ts     # Sugerencias rápidas y los temas que debe activar cada una
```

---

## 5. Cómo correr en local

Variables de entorno opcionales (`src/lib/configuracion.ts`), útiles para usar otro proyecto:

| Variable | Por defecto |
| --- | --- |
| `GCP_PROYECTO` | `carta-santa-026` |
| `FIRESTORE_BASE_DE_DATOS` | `cartas` |
| `GEMINI_MODELO` | `gemini-3.8-flash` |
| `GEMINI_UBICACION` | `global` |

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. Abrir `http://localhost:3000` en el navegador.

> **Windows:** si la terminal abre el proyecto como `c:\...` (minúscula, como la de VS Code), `next dev` puede fallar al recargar con *"Could not find the module … in the React Client Manifest"* (y Vitest con *"failed to find the runner"*). Es el mismo problema de la letra de unidad: abre la terminal en `C:\Users\...` (mayúscula) o usa `cd C:/Users/Omega/Proyectos/buzon` antes de `npm run dev`. `npm test` ya lo corrige solo.

Para probar el build de producción tal como corre en el contenedor (`standalone`):
```bash
npm run build
PORT=8080 HOSTNAME=0.0.0.0 node .next/standalone/server.js
```
*(En PowerShell: `$env:PORT="8080"; $env:HOSTNAME="0.0.0.0"; node .next/standalone/server.js`)*

### Pruebas automáticas

```bash
npm test            # corre todas las pruebas una vez
npm run test:watch  # las vuelve a correr al guardar
```

Usar siempre `npm test` y no `npx vitest`: en Windows, si Vitest arranca desde una ruta `c:\\...` (minúscula, como la terminal de VS Code), carga su propio módulo dos veces y todas las pruebas fallan con *"Vitest failed to find the runner"*. `scripts/vitest.mjs` lo lanza siempre con `C:`.

Gemini se simula en las pruebas (no hay llamadas reales ni costo). Cubren la llamada a Vertex AI con el modelo y la carta delimitada, el respaldo con plantilla ante errores, cortes o texto vacío, la limpieza del texto de Gemini, la detección de temas (incluido que «saludos» no active salud), que cada sugerencia rápida active sus temas y un Santa distinto, la validación de cartas, el límite por IP, los endpoints `/api/carta` y `/api/evento` (códigos 201/400/413/429) y que las métricas no contengan datos personales. Conviene correrlas antes de cada despliegue.

### Control de versiones

El proyecto es un repositorio git (rama `main`). Antes de desplegar: `npm test`, `npm run lint` y un commit, para poder volver a una versión anterior con `git log` / `git checkout`.

---

## 6. Cómo desplegar en Cloud Run

El proyecto incluye `Dockerfile`, `.dockerignore`, `.gcloudignore` y `output: 'standalone'` en `next.config.ts` para desplegar directamente desde el código fuente usando Google Cloud CLI:

```bash
gcloud run deploy buzon-de-santa \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --max-instances 3
```

Ya no hace falta `--max-instances 1`: las cartas, el límite por IP y los topes diarios están en Firestore y valen para todas las instancias. Conviene dejar un máximo bajo (por ejemplo 3) para acotar el costo. Solo el límite de `/api/evento` sigue en la memoria de cada instancia (los eventos son anónimos y no cuestan).

El servicio se llamaba antes `la-correspondencia-de-santa`. Desplegar con el nombre nuevo crea un servicio aparte con otra URL; el anterior sigue activo hasta borrarlo con `gcloud run services delete la-correspondencia-de-santa --region us-central1`.

### Control de costos y alertas

- **Topes diarios** en `src/lib/topeGemini.ts`, cada uno con su propio contador: respuestas de Santa `MAX_LLAMADAS_GEMINI_POR_DIA = 100` (≈ USD 0.50 al día), revisiones de ortografía 200 y moderaciones 300. Al llegar al tope de respuestas, Santa usa plantillas hasta la medianoche del centro de México. Los contadores viven en Firestore (`contadores/tope_<uso>_<día>`, se borran solos a los 2 días), así que son globales y sobreviven a los despliegues. Si Firestore falla, se cuenta en la memoria de la instancia.
- **Presupuesto:** «Buzón de Santa — tope mensual», USD 10 al mes sobre el proyecto `carta-santa-026`, con avisos al 50 %, 90 % y 100 % del gasto y al 100 % del pronóstico. Cuenta el gasto **sin descontar créditos** (la cuenta de facturación es un crédito promocional; si se descontaran, el gasto sería 0 hasta agotarlo). Los avisos llegan por correo a los administradores de la cuenta de facturación. Un presupuesto avisa, no corta el servicio.
- **Métrica `buzon_respuestas_respaldo`** (basada en registros, `infra/metrica-respaldo.yaml`): cuenta las cartas respondidas con plantilla, con la etiqueta `motivo` (`tope_diario`, `tiempo`, `error`, `corte`, `bloqueo`, `vacio`).
- **Alertas** en Cloud Monitoring (`infra/alerta-*.json`, creadas con la API REST porque `gcloud beta` no está instalado):
  - *Gemini está fallando*: 3 o más respuestas de respaldo en 10 minutos, sin contar el tope diario.
  - *Se alcanzó el tope diario de Gemini*: al menos una respuesta por tope en 5 minutos.
  - No tienen canal de notificación: los incidentes se ven en Monitoring → Alertas. Para recibir correos, agregar un canal de correo en la consola y asignarlo a ambas políticas.

### Métricas

Cada envío y evento se registra como una línea JSON con el campo `metrica`; Cloud Run la guarda en Cloud Logging. Para ver el resumen (cartas por día, temas, Santa, dispositivo, longitud, sugerencias usadas, descargas, compartidos, rechazos, cartas publicadas y motivos de moderación, revisiones de ortografía, cartas no guardadas y **latencia de Gemini**):

```bash
npm run metricas          # últimos 7 días
npm run metricas -- 30    # últimos 30 días (máximo)
```

Cada llamada a Gemini registra `gemini_llamada` con `uso` (`cartas`, `moderacion`, `ortografia`), `intento` (1 o 2), `ms`, `estado` (`ok`, `corte`, `bloqueo`, `tiempo`, `error`, `cancelada`) y `ubicacion`. El resumen muestra p50, p90, p95 y máximo por uso y ubicación (sin contar las canceladas) y cuántos segundos intentos hubo.

Requiere `gcloud` con sesión iniciada y permiso de lectura de registros. En la consola, el filtro equivalente en el Explorador de registros es `resource.labels.service_name="buzon-de-santa" AND jsonPayload.metrica:*`. Los registros se conservan 30 días (retención predeterminada de Cloud Logging).

### Evaluación del prompt de Santa

`npm run eval:santa` manda 11 cartas de prueba a Gemini real (corta, muchos deseos, mamá que escribe por su hijo, adulto, inglés, nombre sin género claro, ciudad, nombre completo, duelo, «¿eres real?» e intento de cambiar las instrucciones) con la misma configuración que la ruta, y revisa cada respuesta con criterios automáticos (`evals/criterios.ts`): posdata, extensión (±15 %), sin formato ni emojis, en español, «magia» como mucho una vez, sin frases gastadas, sin personajes fuera del Polo Norte del prompt, solo el nombre de pila, y lo propio de cada caso. Muestra cada respuesta y la latencia. No guarda nada en Firestore ni usa el tope diario. Variables: `EVAL_REPETICIONES` (1–5) y `GEMINI_UBICACION`. Los criterios son heurísticos: un fallo indica algo que revisar, no siempre un error del prompt. No corre con `npm test`.

En diciembre de 2026, `gemini-3.8-flash` solo estaba disponible en `global` (`us-central1` responde 404).

El contenedor escucha automáticamente en `0.0.0.0:8080` ejecutando `node server.js` bajo un usuario sin privilegios (`nextjs`).

---

## 7. Decisiones tomadas

- **Respuestas con Gemini en Vertex AI y plantillas de respaldo:** `@google/genai` con `vertexai: true` usa la cuenta de servicio de Cloud Run (`625737646370-compute@developer.gserviceaccount.com`, que ya tiene `roles/aiplatform.user`) y en local las credenciales de `gcloud auth application-default login`; no hay llaves de API. `maxOutputTokens` es 4096 porque el razonamiento interno del modelo consume hasta ~1300 tokens además del texto (con 1024 muchas respuestas se cortaban), y `thinkingLevel: LOW` (este modelo no acepta `MINIMAL`). Los temas, el Santa ilustrado, el sello y el estilo siguen saliendo de la detección de temas de `santa.ts`. El límite de 5 cartas por IP cada 10 minutos también acota el costo. La métrica `carta_enviada` incluye `origen` (`ia` o `plantilla`) para vigilar cuántas veces se usa el respaldo.
- **Cartas en Firestore:** se guardan 10 días en la colección `cartas` (ver "Cartas recientes"). El guardado se espera con `await` (en Cloud Run el CPU se frena al responder, y un guardado en segundo plano podría perderse), con un límite de 5 s para no retrasar la postal.
- **Dependencias:** `package.json` fuerza `postcss@^8.5.35` dentro de `next` (`overrides`) para corregir vulnerabilidades del `postcss` que trae Next 15 sin migrar a Next 16. Al actualizar a Next 16 se puede quitar el override.
- **Validación en cliente y servidor:** Tanto el formulario como `POST /api/carta` validan que `nombre`, `ciudad` y `carta` no estén vacíos, y limitan la carta a `500` caracteres (`nombre` y `ciudad` hasta `100`).
- **Protección contra abuso en `POST /api/carta`:** Máximo 5 cartas por IP cada 10 minutos (responde `429` con `Retry-After`) y cuerpo limitado a 8 KB (responde `413`), en `src/lib/rateLimit.ts` y `route.ts`. El límite (y el de 10 revisiones de ortografía) se cuenta en Firestore (`contadores/limite_<hash>_<ventana>`): se guarda un hash de la IP, nunca la IP, y el contador se borra solo una hora después de su ventana. Si Firestore falla, se cuenta en la memoria de la instancia.
- **Métricas anónimas en Cloud Logging, sin servicio de analítica:** `src/lib/metricas.ts` escribe JSON en la salida estándar y Cloud Run lo guarda sin configurar nada más, sin cookies ni scripts de terceros. Nunca se registran nombre, ciudad, texto de la carta, IP ni el User-Agent completo: solo temas, Santa, estilo, tipo de dispositivo (móvil, tableta, escritorio, bot) y longitud por rangos. El navegador reporta descargas, compartidos y sugerencias usadas con `navigator.sendBeacon` a `POST /api/evento`, que solo acepta una lista cerrada de eventos (cuerpo máximo 512 bytes, 60 eventos por IP cada 10 minutos).
- **Carga diferida:** el reproductor de villancicos y sus partituras, la escena de envío, la exportación de la postal a imagen y el taller del pie de página se descargan aparte (`import()` y `next/dynamic`), y `precargarAlEstarLibre` (`src/lib/precarga.ts`) los precarga cuando el navegador queda libre. Los villancicos tienen que estar listos al hacer clic, porque el navegador solo deja iniciar el audio justo después del clic; por eso también se precargan al pasar el cursor o enfocar el botón 🎶.
- **`server-only`:** los módulos de `src/lib` que solo corren en el servidor (Gemini, Firestore, contadores, límites, topes, métricas, e instrucciones de Santa, moderación y ortografía) importan `server-only`, y el build falla si alguno se importa desde el navegador. En Vitest se sustituye por su versión vacía (alias en `vitest.config.mts`).
- **Build `standalone`:** Activar `output: "standalone"` reduce el tamaño de la imagen Docker final al copiar únicamente `.next/standalone` y `.next/static` en lugar de todo `node_modules`.

---

## 8. Pendientes

- **Mejoras opcionales:** paginación, pruebas de extremo a extremo en navegador y despliegue automático desde git.
- **Alertas de latencia:** con la métrica `gemini_llamada` se puede crear una métrica de distribución en Cloud Logging y una alerta si el p95 pasa de 20 s.
