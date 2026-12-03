# AGENT.md — Bitácora del proyecto

> Registro de progreso de la API, catálogo JSON y aplicación Astro servida por Fastify.
> Las tareas pendientes y su estado viven en **[`INSTRUCCIONES.md`](./INSTRUCCIONES.md)**.
> Este archivo responde *qué se hizo, con qué y qué se midió*.

Formato de actualización: cada entrada nueva va **arriba**, con fecha, qué se hizo y evidencia (comando o medición).
Nada se borra: lo resuelto se marca `(hecho)`, no se elimina.

---

## 2026-12-01 · Modo oscuro accesible y persistente

- Se añadió un toggle **Oscuro/Claro** para desktop y móvil en `Header.astro`.
- La primera visita sigue `prefers-color-scheme`; al cambiar, guarda `uma-theme` en `localStorage` y mantiene la preferencia al navegar entre páginas.
- Los tokens de Tailwind v4 (`brand-ink`, `brand-white`, `uma-blue`, rosa y oro) se adaptan al tema; se reemplazaron los fondos blancos fijos por tokens semánticos.
- `meta[name="theme-color"]` se actualiza al alternar tema.
- Lighthouse en modo oscuro (home, ficha de personaje, Party Dash y anime): **Accesibilidad 1.00 · Best Practices 1.00 · SEO 1.00**, sin fallos ni errores de consola.
- El modo oscuro quedó visible en la pestaña del navegador.

---

## 2026-12-01 · Manga: tarjetas tipo “contenido” con mosaico de color por protagonistas

- Tarjetas rectangulares tipo carpeta “Contenido” de Windows 10: mosaico a la izquierda y sinopsis al lado.
- El **mosaico** mezcla los colores representativos de las umamusume protagonistas de cada obra, en franjas diagonales, con el título superpuesto.
- Cada protagonista es un chip con punto de color que **enlaza a su ficha** `/personajes/<slug>/`.
- Paleta en `data/manual/character_colors.json` (**17 colores**), registrada como curaduría manual en `sources.json`.
- Si un personaje no tuviera color curado se usa uno derivado del identificador; la obra sin protagonistas avisa en la verificación.
- `data:verify` ahora **falla** si un protagonista no existe en el roster (se comprobó introduciendo un id inválido a propósito) y avisa si falta el color.
- Se corrigió un id inválido en *Star Blossom* (`line-craft` → `fuji-kiseki`).
- Lighthouse en `/manga/` claro y oscuro: **1.00** en accesibilidad, buenas prácticas y SEO; sin errores de consola ni desbordamiento.
- Queda indicado en la propia página que el mosaico **no es la portada oficial**, sino una identificación visual.

---

## 2026-12-01 · Apartado de manga y cómic

- Nueva sección **`/manga/`** accesible desde la navegación y la portada del sitio.
- `data/media/manga.json`: **6 publicaciones** con título ES/JA, papel en la franquicia, autoría, publicación/plataforma, inicio, sinopsis en español y texto original, licencia y URL de la ficha consultada.
- Obra principal identificada como *Umamusume: Cinderella Gray* (Weekly Young Jump, Shueisha), con bloque destacado de sinopsis y ficha lateral.
- API: `GET /v1/media/manga` y `GET /v1/media/manga?id=<id>`.
- Verificación: `data:verify` exige entradas completas y **exactamente una obra principal**; `smoke` incluye la ruta y el endpoint (**43 OK · 0 fallos**).
- Lighthouse sobre `/manga/`: **Accesibilidad 1.00 · Best Practices 1.00 · SEO 1.00**, sin errores de consola ni desbordamiento; comprobado en claro y oscuro.
- Fuente registrada en `data/sources.json` como `manga-publisher-pages`, con enlaces a las fichas editoriales y la nota de que el portal no es alcanzable desde este entorno.

---

## 2026-12-01 · Rúbrica de Entrega Final WebApp

### Criterios de implementación

1. **Arquitectura Astro — implementado**
   - Astro 7.4.12 + layouts/componentes modulares.
   - **141 páginas estáticas**: seis rutas principales más 135 detalles por slug.
   - Fastify sirve el build publicado; `GET /` conserva negociación HTML/JSON y `GET /ui` conserva su alias.
2. **Datos dinámicos e interconectados — implementado**
   - JSON unificado de 135 personajes (71 Global + 64 solo JP), anime/episodios y Party Dash.
    - Vistas relacionadas: home → catálogo con búsqueda/filtro → ficha con resumen comunitario atribuido → anime/Party Dash → fuentes.
   - API: `/v1/characters`, `/v1/characters/:idOrCardId`, `/v1/media/anime`, `/v1/media/characters/:id`, `/v1/party-dash`.
3. **Tailwind v4.3 — implementado**
   - `tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`, Vite 8.4.0.
   - `@import "tailwindcss"` y tokens de diseño `@theme`; estilos compartidos, sin CSS scoped redundante.
4. **Visual y accesibilidad — medido**
   - Identidad Cygames/Uma Musume, responsive, contraste y navegación por teclado.
   - Lighthouse en las 7 páginas principales: **Accesibilidad 1.00 · Best Practices 1.00 · SEO 1.00**, sin fallos ni errores de consola.
5. **Responsive — medido**
   - Viewports iframe **360 / 768 / 1440 px**: sin overflow horizontal; menú móvil nativo.
6. **GitHub y entrega — pendiente externo**
   - El workspace no tiene `.git` ni ejecutable `git`; tampoco remoto GitHub o planilla Excel configurados.
   - Workflow listo en `.github/workflows/quality.yml`; falta repo **público**, commits progresivos y registrar la URL.
   - Por esta condición de la rúbrica no se puede garantizar el puntaje máximo (y la cláusula de entrega puede invalidar la nota). No publicaré sin autorización.

### Validación técnica final

- `npm run web:build`: **141 pages built**.
- `npm run typecheck`: limpio.
- `npm run data:verify`: hashes/esquemas correctos; roster 135, anime 133 episodios + 69 perfiles, Party Dash 1 confirmado + 41 sin confirmar (aviso de IDs compartidos no bloqueante).
- `npm run smoke`: **41 OK · 0 fallos**, incluidos endpoints nuevos, 6 rutas web, favicon y PNG/WebP.
- `npm run openapi`: **21 rutas documentadas**.
- Responsive: catálogo 135; filtros probados; scroll 24 → 48 → 72 → 96 → 120 → 135.
- `web:publish` mantiene el build en `api/public/site`; esa carpeta y `web/dist` se regeneran, no se versionan.

---

## 2026-11-17 · Scroll infinito de personajes en la página de inicio

**Hecho**

1. Todas las **71 umamusume siguen en el HTML**; el infinite scroll decide *cuándo* mostrarlas.
   Primer lote visible: 24; cada lote nuevo: 24.
2. `UmaCard` acepta `oculto`; la página oculta desde la tarjeta 25 con la clase `.oculto`.
3. `Base.astro` marca `<html class="js">` con un script en línea **antes de pintar**: sin
   JavaScript (o si el script no corre) las tarjetas ocultas no se ocultan, así que
   **nunca se pierden personajes**.
4. `IntersectionObserver` sobre un centinela con `rootMargin: 600px`, contador
   «Mostrando X de 71» con `aria-live` y retirada del centinela al terminar.
   - ⚠️ Incidencia resuelta: el observador sólo avisa al *cambiar* de intersección, así que si el
     centinela seguía visible tras revelar un lote, se quedaba en 48. Se fuerza la reevaluación
     con `unobserve` + `observe` del centinela después de cada lote.

**Verificación** (`:4321` con scroll simulado)

- Estado inicial: **24** visibles de 71.
- Tras desplazar: 24 → 24 → 48 → **71**.
- Final: 0 ocultas, contador «Mostrando 71 de 71», centinela retirado.
- Producción: `web/dist` de 47,8 KB con las **71 rutas de imagen**, script del observador y la
  marca `js` en línea.

---

## 2026-11-17 · La página de inicio muestra todos los personajes

**Hecho** (la de inicio queda como página de presentación; otras pestañas vendrán después):

1. **`web/src/lib/umamusume.ts`** — carga **en tiempo de build** lo mismo que sirve la API:
   `data/dist/umamusume.json` + `api/public/umas/manifest.json`. No hay ninguna petición en el
   navegador: los personajes están en el HTML desde el principio.
   - ⚠️ Incidencia resuelta: Vite empaqueta este módulo al construir y `import.meta.url` deja de
     apuntar a `web/src/lib`, así que el build salía vacío. Ahora la raíz se resuelve por
     candidatos (`WEB_DATA_ROOT` → `cwd` → superior → `import.meta.url`) comprobando que exista
     `data/dist/umamusume.json`.
2. **`web/src/components/UmaCard.astro`** — tarjeta: ilustración oficial con `loading="lazy"`,
   nombre, nombre en japonés, nº de variantes y aptitudes de superficie; enlaza a su ficha
   (`/v1/umamusume/<id>`). Si no hay ilustración, muestra un marcador en vez de una imagen rota.
3. **`web/src/pages/index.astro`** — presentación (título, descripción de trazabilidad y cifras:
   71 umamusume · 115 variantes · 71 ilustraciones · fecha de generación) + rejilla completa.

**Verificación**

- Desarrollo (`:4321`): **71 tarjetas**, **71 imágenes** con `loading="lazy"`, todas con `alt`.
- Producción (`web/dist`): 46 KB, **71 rutas `/umas/*.png`**, sin mensaje de fallback.
- 0 errores de consola.

---

## 2026-11-23 · Base de datos: roster unificado (Global + JP) y carpeta de Party Dash

**1. Rostero unificado de personajes (JSON)**

- Nueva entidad **`data/dist/characters.json` — 135 personajes** que unifica las dos
  versiones del juego en un solo archivo JSON:
  - **71 en Global** (y también en JP), con los datos ricos del cliente: objetivos,
    aptitudes de distancia/superficie, carreras obligatorias y resultados.
  - **64 solo JP** (`servers.global: false`), con variantes, aptitudes, rareza, habilidad
    única y fecha de lanzamiento en JP.
  - Cada personaje trae `versions: ['jp','global'] | ['jp']`, `servers`, y **cada variante**
    declara también sus `servers` y fechas: así se ve qué variante es exclusiva de JP
    (64 personajes tienen variantes aún no llegadas a Global).
  - Procedencia por registro: `fuentes: ['steve1316','umamusumedb']` o `['umamusumedb']`.
- Se mantienen `umamusume.json` (71, canónico) y `jpCharacters.json` (64) sin cambios:
  la unificación es una capa nueva, no sustituye lo que ya servía la API.

**2. Carpeta `data/party-dash/` para *Uma Musume Pretty Derby — Party Dash***

- `raw/wikipedia-main.json` y `raw/wikipedia-characters.json`: páginas de Wikipedia (EN)
  **ancladas por `revid`** (1386769171 y 1385890173) con su `oldidUrl`.
- `party-dash.json`: ficha del juego + personajes:
  - Ficha: título (EN/JA), tipo, **plataformas (Steam, Nintendo Switch, PlayStation 4)** y
    fecha derivada (**27 de abril de 2025**, marcada como *derivada*, confianza media).
  - **1 personaje con presencia confirmada** (con evidencia textual y `oldidUrl`).
  - **41 posibles** (aparecen en el juego, sin confirmación explícita en Party Dash).
- Scripts nuevos: `npm run party:sync` (descarga y ancla) y `npm run party:build` (deriva).
- Fuente registrada en `data/sources.json` como `wikipedia-party-dash` (CC BY-SA 4.0).

**Límites declarados**
- El roster de Party Dash que da Wikipedia es **muy pobre (1 confirmado)**; no hay fuente
  mejor alcanzable: Fandom y Wikipedia JA no devuelven nada de Party Dash, y los dominios
  oficiales de Cygames siguen inaccesibles salvo `anime-umamusume.jp`.
- **Roomie** y **ilustración de cuerpo completo** siguen **sin dato verificable** (lo de
  "room" en el volcado son títulos de eventos; el espejo sólo expone `<cardId>.webp`).

**Verificación**: `data:build` → 1.965 registros (characters 135) · `typecheck` limpio ·
`data/party-dash/` con 4 archivos.

---

## 2026-11-17 · Publicación de la página nueva + JSON de las umas faltantes

**1. `:3000/ui` ya sirve la página nueva**

- Nuevo paso explícito `npm run web:publish` (`api/tools/publish-web.mjs`): copia
  `web/dist` → `api/public/site` y borra lo anterior. Nunca escribe en `data/`.
- `store.ts` lee primero `api/public/site/index.html` y, si no existe, cae a la página
  anterior: la API nunca se queda sin interfaz.
- Verificado: `GET /ui` devuelve 82,9 KB con la página nueva (cabecera azul pastel, las 135
  tarjetas y el contador «Mostrando 24 de 135»).

**2. JSON con las umamusume que faltaban**

- Fuente nueva registrada en `data/sources.json`: **umamusumedb** (`shiyuzi-ship-it`), MIT,
  anclada al commit `a156a44e…`. Cubre **los dos servidores**: 273 variantes, con `server`,
  `release_date_jp` y `release_date_global`. Descargada con `npm run data:sync`.
- `data:build` genera **`data/dist/jpCharacters.json`**: **64 personajes** que no están en la
  base canónica (todo lo que hoy es exclusivo de JP), cada uno con nombre EN/JP, variantes con
  aptitudes, rareza, habilidad única, fechas de lanzamiento y su `_meta` (commit y URL).
  No se mezclan con `/v1/umamusume`: son otra entidad con su propia procedencia y confianza *media*.
- La página de inicio combina ambos: **135 personajes** (71 con ilustración + 64 marcados
  «Solo JP», con borde discontinuo y sin enlace porque aún no tienen ficha en la API).

**Nota de honestidad:** estas 64 vienen de una fuente comunitaria (importa los datos públicos
de GameTora), no del volcado del cliente; el portal oficial sigue inalcanzable desde aquí.
Por eso van separadas y etiquetadas, nunca mezcladas con los datos verificados del `master.mdb`.

**Verificación**

- `data:build`: umamusume 71 · **jpCharacters 64** · supportCards 267 · skills 697 ·
  races 402 · epithets 255 · scenarios 4 · horses 70 (**1.830 registros**).
- Página: 135 tarjetas, 64 con insignia «Solo JP», «Mostrando 24 de 135».
- `npm run typecheck` limpio; 0 errores de consola.

---

## 2026-11-17 · Cabecera azul pastel, logo como botón de inicio y sin accesos

**Hecho** en `web/src/components/Header.astro` (`web/src/styles/global.css` para los tokens):

1. **Fondo azul pastel**: nuevo token `--azul-pastel: #cfe8ff` (más `--azul-pastel-borde` y
   `--gris-fuerte`), aplicado a `.cabecera`. Se conserva la franja rosa→oro superior.
2. **El logo es un botón**: `.logo-boton` envuelve la imagen oficial con `href="/"`,
   `aria-label="Volver al inicio"`, superficie blanca redondeada, borde y hover con sombra rosa.
   El título y el descriptor quedan como texto, ya no dentro del enlace.
3. **Se eliminaron los cuatro accesos** del header (`Docs`, `Spec`, `Estado`, `Fuentes`) y
   sus estilos de píldoras: tendrán un nuevo uso en otro bloque. Sólo queda el `<nav>` del pie.

**Verificación** (servidor de desarrollo en `:4321` y `web/dist` reconstruido):

- Fondo medido `rgb(207, 232, 255)`; **0 enlaces** en la cabecera; botón con `href="/"`.
- Contraste: título **13,7:1**, descriptor **6,98:1** (antes la bajada usaba `--gris`, que no
  llegaba al mínimo sobre el azul; ahora usa `--gris-fuerte`).
- **0 incidencias** de contraste en cabecera y pie; `npm run web:build` correcto.

---

### Entorno levantado (2026-11-17)
- API en `:3000` y servidor de desarrollo de Astro en `:4321` (sólo responde por `localhost`,
  no por `127.0.0.1`: enlaza a IPv6).
- `:3000/ui` ya sirve **la página nueva** (publicada con `npm run web:publish`); `:4321` es la
  misma en modo desarrollo, con recarga al guardar.
- `devToolbar.enabled = false` en `web/astro.config.mjs`: la barra de desarrollo de Astro
  cargaba un módulo que aquí falla y tumbaba el servidor.

---

## 2026-11-16 · Header y footer en Astro con paleta Cygames

**Investigación de marca (fuentes oficiales)**

- Identidad corporativa de **Cygames**: monocroma **blanco / negro**, con gris claro
  (`#f5f5f5`) y borde `#dddddd` como superficies, y acciones en negro. Confirmado en el
  comunicado del logo corporativo (10.º aniversario, 2021-05-10) y en el propio sitio.
- La franquicia aporta los acentos: **rosa** (`#e2557a`) y **oro** (`#c08a2e`).
- ⚠️ **No se pudo descargar nada de los portales oficiales desde esta máquina**: `fetch` y
  `Invoke-WebRequest` fallan a `umamusume.jp`, `www.cygames.co.jp` y `umamusume.com`
  (error de SSL/conexión). Por eso **no se incorporó ningún logo nuevo**: se reutiliza el
  **logo oficial ya presente** en `api/public/logo.png`, descargado previamente del portal
  (`https://umamusume.jp/_nuxt/images/logo_umamusume-n9Ls3QRE.png`), igual que las 71
  ilustraciones (`api/public/umas/`, fuente declarada: `https://umamusume.jp/character/`).

**Componentes creados en `web/src`**

- `components/Header.astro`: franja rosa→oro de 4 px, base blanca, logo oficial (54 px),
  marca con título y descriptor, y acceso en **píldoras** con la acción «Docs» en **negro**
  (el CTA corporativo), hover en rosa. Rejilla que colapsa a ancho completo en móvil.
- `components/Footer.astro`: superficie gris corporativa (`#f5f5f5`) con filete rosa→oro,
  logo pequeño, cinco accesos (incluido **Portal oficial** → `umamusume.jp`) y una línea de
  atribución `© … Cygames, Inc.` con el aviso de API no oficial.
- `styles/global.css`: tokens corporativos (`--negro`, `--tinta`, `--gris`,
  `--superficie-suave`, `--borde`) más los acentos (`--rosa`, `--rosa-profundo`, `--oro`),
  conservando los nombres antiguos para no romper lo que venga después.
- `layouts/Base.astro` ahora envuelve la página con `Header` + `Footer`.
- `web/astro.config.mjs`: proxy en desarrollo de `/logo.png`, `/umas`, `/health`, `/v1`,
  `/docs`, `/openapi.json` y `/robots.txt` hacia `API_ORIGIN` (por defecto `:3000`), para
  ver la página igual que servida por Fastify.

**Verificación**

- Con `astro preview` (`web/dist`): **accesibilidad 1,00**, **buenas prácticas 1,00**,
  **SEO 0,83** (sólo `robots.txt`, que en modo preview no existe: detrás de Fastify sí,
  comprobado en `:3001`).
- **0 incidencias de contraste** en cabecera y pie; **0 errores** de consola.
- Logo oficial servido correctamente (visto con naturalWidth 328 en el proxy de desarrollo).

---

## 2026-11-16 · Reorganización de carpetas (api / web / data)

**Objetivo:** que el build de Astro **no pueda tocar los datos** y que cada capa tenga su raíz.

**Estructura nueva**

```
api/      src/ (Fastify) · tools/ (datos) · public/ (logo, umas/, index.html heredado)
web/      astro.config.mjs · src/{pages,layouts,components,styles} · dist/ (salida)
data/     intocable salvo por `npm run data:*`
```

**Cambios aplicados**

1. Movido: `src/`→`api/src/`, `tools/`→`api/tools/`, `public/`→`api/public/`,
   `tsconfig.json`→`api/tsconfig.json` (ahora con `noEmit`).
2. Rutas recalculadas al nuevo nivel de profundidad: `ROOT` en `store.ts`, `meta.ts` y las
   seis herramientas de datos; lectura de `index.html`, `logo.png` y `umas/` ya apuntan a
   `api/public`; `sync-art.mjs` escribe en `api/public/umas`.
3. `package.json`: scripts de datos/API con prefijo `api/` y nuevos `web:dev`, `web:build`,
   `web:preview` (`astro --root web`).
4. `web/astro.config.mjs`: `outDir: './dist'` **dentro de `web/`**, estilos en línea
   (una sola página servida por Fastify, sin depender de `/_astro/*`).
5. `.gitignore`: se ignoran `web/dist/` y `web/.astro/`.
6. Base mínima de Astro: `Base.astro` (con `<meta name="description">` y `theme-color`),
   `styles/global.css` con los tokens de color y una `index.astro` de transición.

**Verificación tras mover todo**

- `npm run typecheck` → limpio.
- `npm run web:build` → `1 page(s) built`, salida en `web/dist/index.html`.
- `npm run smoke` (`BASE=:3001`) → **28 OK · 0 fallos**.
- `npm run data:verify` → md5 OK (8 archivos) y esquemas OK (71/267/697/402/255/4).

---

## 2026-11-16 · Se instala el tooling de Astro para reestructurar la interfaz

**Hecho**

1. `npm install -D astro` → **astro 7.4.12** (173 paquetes) como dependencia de desarrollo.
   `npx astro --version` funciona.
2. npm bloqueó los *install scripts* de **esbuild** (lo usa Astro/Vite internamente); sin el binario
   el build fallaría. Se aprobaron con `npm install-scripts approve esbuild` (esbuild 0.28.2 y 0.21.5).
3. `npm audit` reporta avisos **previos** (no introducidos por Astro): `@fastify/static` vía
   `@fastify/swagger-ui`, `vitest`/`vite` y el `esbuild` anidado de Vite. Se deja anotado; el arreglo
   implica cambios rompientes (`npm audit fix --force`).

**Pendiente:** las instrucciones de diseño del usuario. Todavía no se crea `astro.config.mjs`,
ni `src/pages`, ni se tocó la página actual: la API y `public/index.html` siguen intactos.

**Implicación para el despliegue de la página:** con Astro la página pasa a tener **build**
(`astro build` → salida estática que Fastify tendrá que servir). Habrá que decidir dónde se
escribe esa salida sin romper `/logo.png`, `/umas/<slug>.png` ni la negociación `Accept` de `GET /`.

---

## 2026-11-15 · T-05, T-12 y cabecera estática

**Hecho**

1. **T-05 · `<meta name="description">`** en el `<head>` (descripción en español con entidades,
   volumen de registros y trazabilidad) + `theme-color` en rosa de la franquicia.
2. **T-12 · `GET /robots.txt`** añadido en `src/api/meta.ts` (oculto en la documentación):
   `User-agent: * / Allow: / / Disallow: /v1/search` — el buscador interno queda fuera del rastreo,
   el resto de la página y `/docs` son indexables. Responde `200` como `text/plain`.
3. **Cabecera estática:** se retiró `position: sticky` (y su `z-index`). La cabecera ya no persigue
   el desplazamiento; se mantiene el resto del rediseño (franja rosa→oro, degradados y píldoras).
4. **Corrección previa que bloqueaba `typecheck`:** `src/store.ts` tenía la clave `horses`
   duplicada en `byId` (error TS1117). Eliminada la repetición → `npm run typecheck` limpio.

**Medición tras los cambios** (Lighthouse sobre `/ui`, servidor en `:3001`)

| Categoría | Antes del rediseño | Ahora |
|---|---|---|
| Accesibilidad | 0,93 | **1,00** |
| Buenas prácticas | 1,00 | **1,00** |
| SEO | 0,80 | **1,00** |

**0 fallos** en Lighthouse, **0 errores** de consola. Cabecera `position: static` verificada en el DOM.
`npm run smoke` con `BASE=http://localhost:3001`: **28 OK · 0 fallos**. Rejilla de umamusume con
sus **71 tarjetas e imágenes** cargadas.

---

## 2026-11-15 · Cabecera y pie rediseñados (enfoque B)

**Hecho** (todo sobre `public/index.html`, sin build ni dependencias nuevas)

**Cabecera**
- Franja superior de 4 px con degradado rosa → oro (acentos de la franquicia).
- Fondo con dos degradados radiales muy suaves sobre blanco: da profundidad sin recargar.
- Marca (logo + título + subtítulo con el total de registros) agrupada en un enlace a `/ui`.
- Enlaces de navegación como **píldoras** con borde; «Docs» destacado en color sólido.
- Cabecera **pegajosa** (`position: sticky`) y anillo de foco visible para navegación por teclado.

**Pie**
- Dos bloques: marca a la izquierda (logo + `Versión de datos del juego` + nota de `_meta`)
  y enlaces a la derecha (Documentación, Especificación, Estado, Fuentes).
- Atribución a Cygames en una franja inferior separada, en texto pequeño: se mantiene, no satura.
- Degradado blanco → rosa suave como cierre de la página.

**Accesibilidad / color**
- `--muted` oscurecido a `#554a60` (≈8,3:1 sobre blanco).
- Superficies con texto blanco pasan de `--accent` a `--accent-deep` (`#c9436a`, ≈4,7:1):
  botones, píldora «Docs», `.ver-mas`, enlaces y `.tag`.
- **`color-contrast` ya no aparece como fallo**: 0 incidencias al auditar todo el cuerpo.

**Corrección de datos (bloquea la página)**
- `GET /v1/umamusume` devolvía **500** («"realHorse" is required!»): a 1 de 71 personajes
  (sin ficha de caballo real) le faltaba la clave y el esquema rechazaba la respuesta completa.
- Arreglo en `tools/build.mjs`: tras el cruce con los caballos,
  `realHorse` se rellena con `null` si no hay ficha. Reconstruido con `npm run data:build`
  (71 umamusume / 1766 registros totales) y verificado: la petición ahora responde **200**.

**Truco operativo:** la página se lee **una sola vez** al arrancar (`src/store.ts` → `readFile`),
así que para ver cambios hay que **reiniciar el servidor**. Para no tocar el servidor que ya
estaba en el puerto 3000, se verificó en una instancia aparte (`PORT=3001`).

---

## 2026-11-15 · Inventario de skills y dev tools + creación de la bitácora

**Hecho**

1. Relevamiento de las **skills disponibles** en este entorno y su utilidad real para la página (ver [Skills](#1-skills-disponibles)).
2. Relevamiento de **dev tools** en cinco familias: herramientas del agente, renderizadores OpenAPI,
   generadores de sitio, estilos/build y control de calidad (ver [Dev tools](#2-dev-tools)).
3. Verificación de la página en vivo con herramientas del navegador:
   - `http://localhost:3000/ui` carga sin errores de consola.
   - Peticiones correctas: `/health`, `/v1/umamusume?limit=100`, `/umas/manifest.json`, `/logo.png` → todas `200`.
   - ⚠️ Se cargan **71 ilustraciones** al abrir la página (una por umamusume), sin carga diferida.
4. Medición base con **Lighthouse** (ver [Baseline](#3-baseline-medido)).
5. Creación de `AGENT.md` (este archivo) y `INSTRUCCIONES.md`.

**Hallazgo operativo:** el puerto 3000 ya estaba ocupado por un servidor en marcha, así que `npm start` falla
con `EADDRINUSE` mientras otra instancia siga viva. Antes de arrancar: comprobar qué proceso usa el puerto.

---

## 1. Skills disponibles

Inventariadas en este entorno (`skill` invocables por el agente). Se indica qué aporta cada una **a la página de la API**.

| Skill | Para qué sirve | ¿Aporta a la página? |
|---|---|---|
| **`browser`** | Manejar Chromium integrado: snapshots de accesibilidad, clicks, capturas, consola, red, trazas de rendimiento, perfiles de CPU, snapshots de heap y **auditoría Lighthouse**. | **Sí — es la principal.** Permite ver y auditar la página real servida por Fastify, no una maqueta. |
| **`opencode`** | Documentación y configuración del propio OpenCode (sesiones, worktrees, modelos, MCP, plugins). | Uso indirecto: sirve para crear una **skill propia del proyecto** si una tarea se repite (p. ej. "auditar la página"). |
| **`report`** | Empaquetar y publicar un informe de bug de OpenCode en GitHub. | No. Solo si algo del entorno falla. |
| **`hospital-rebranding`** | Rebranding/accesibilidad del sitio `hospitalcastro.gob.cl`. | No (proyecto ajeno). Se descarta. |

**Nota:** no hay ningún *marketplace* de skills instalado ni carpeta de skills configurada
(`~/.config/opencode/skills`, `~/.opencode/skills` no existen). Las skills nuevas se pueden añadir
localmente al proyecto; conviene hacerlo cuando una tarea se repita (ver `INSTRUCCIONES.md`, tarea **T-09**).

**Servidores MCP:** ninguno configurado en este momento (listado de recursos MCP vacío). Es una opción abierta
para más adelante (p. ej. un MCP que exponga el OpenAPI o los datasets al agente).

---

## 2. Dev tools

### A. Herramientas del agente (ya disponibles, sin instalar nada)

| Herramienta | Uso para la página |
|---|---|
| `browser.snapshot` / `browser.find` | Leer la página como árbol de accesibilidad: detectar encabezados mal anidados o enlaces sin texto. |
| `browser.screenshot` + `browser.preview` | Ver y **mostrar al usuario** el resultado visual de cada cambio. |
| `browser.console` | Errores JS sin salir del editor. |
| `browser.network.list` / `.get` | Ver qué pide la página, códigos de estado y cuerpos (útil para imágenes 404). |
| `browser.lighthouse` | Accesibilidad, SEO y buenas prácticas sobre el servidor real. |
| `browser.trace.*` / `browser.cpu.*` / `browser.heap.*` | Rendimiento: carga, funciones calientes y fugas de memoria del JS de la página. |
| `browser.fill` / `click` / `press` / `wait` | Probar el buscador en vivo y filtros sin hacerlo a mano. |
| `shell` + scripts npm | Ejecutar `npm run typecheck`, `smoke`, `data:all`, servidor, compresión de imágenes. |
| `websearch` / `webfetch` | Contraste de opciones y documentación oficial antes de decidir. |
| `subagent` | Paralelizar trabajo que no se pisa (p. ej. CSS vs. documentación). |

### B. Renderizadores de la referencia OpenAPI (el contrato ya existe: `/openapi.json`)

El proyecto hoy usa **Swagger UI** vía `@fastify/swagger-ui`. Opciones contrastadas:

| Opción | Licencia | "Try it" | Temas | OpenAPI 3.1 | Comentario para este proyecto |
|---|---|---|---|---|---|
| **Swagger UI** *(actual)* | Apache-2.0 | ✅ | Limitado | Parcial | Ya instalado y funcionando en `/docs`. |
| **Scalar** | MIT | ✅ | 9 temas + variables CSS | ✅ completo | Sustituto directo del Swagger UI con mejor aspecto y generación de ejemplos en varios lenguajes. `@scalar/api-reference` o `@scalar/fastify-api-reference`. |
| **Redoc** | MIT | ❌ (solo de lectura) | ✅ | ✅ | Referencia limpia de tres paneles; ideal para specs grandes; sin consola de pruebas. |
| **Stoplight Elements** | Apache-2.0 | ✅ | Limitado | ✅ | Componente web/React para incrustar la referencia dentro de nuestra propia página. |
| **RapiDoc** | MIT | ✅ | Por atributos HTML | ✅ | Un solo *custom element* sin build; mantenimiento lento. |

### C. Generadores de sitio / portal (si la página crece a documentación navegable)

| Opción | Base | Cuándo conviene |
|---|---|---|
| **Sin generador** *(actual: un único `index.html` + CSS embebido)* | — | Mientras la página sea una portada + buscador. Coste cero, sin build. |
| **Astro Starlight** | Astro | Documentación estática rápida, i18n y búsqueda Pagefind integradas, accesibilidad por defecto. |
| **VitePress** | Vue/Vite | Sitio markdown ligero con recarga instantánea. |
| **Docusaurus** | React | Versionado de documentación y ecosistema de plugins. |
| **Nextra** | Next.js | Documentación por sistema de archivos dentro de una app Next. |

### D. Estilos y build

| Opción | Nota |
|---|---|
| **CSS a mano con variables** *(actual)* | `:root` ya define `--ink`, `--accent`, etc. Facilita añadir tema oscuro con `prefers-color-scheme`. |
| **CSS moderno (`:has`, container queries, `light-dark()`)** | Sin dependencias; útil para rejillas y temas. |
| **Vite + TypeScript** | Build mínimo para pasar la página a módulos tipados sin adoptar un framework pesado. |
| **Tailwind CSS** | Rápido de iterar; añade paso de build y dependencias. |
| **HTMX / Alpine.js** | Interactividad (búsqueda, filtros, paginación) sin SPA. |
| **Web Components / lit** | Encapsular tarjetas y buscador reutilizables. |

### E. Control de calidad (a instalar solo si se decide)

| Herramienta | Para qué |
|---|---|
| `vitest` *(ya en `devDependencies`)* | Tests unitarios del ranking de búsqueda. |
| `@axe-core/cli` o `pa11y-ci` | Accesibilidad en CI (complementa Lighthouse). |
| `lighthouse` CLI | Auditoría automática con umbrales en cada cambio. |
| `playwright` | Pruebas de extremo a extremo del buscador y las tarjetas. |
| `eslint` + `prettier` + `stylelint` + `html-validate` | Consistencia de JS/CSS/HTML. |
| `sharp` | Convertir las 71 ilustraciones a WebP/AVIF y generar miniaturas. |
| `bundlesize` / `size-limit` | Vigilar el peso servido por la página. |

---

## 3. Baseline medido (2026-11-15)

Auditoría Lighthouse sobre `http://localhost:3000/ui` con el servidor en marcha:

### 3.1 Baseline inicial (2026-11-15, antes del rediseño)

| Categoría | Puntuación |
|---|---|
| Accesibilidad | **0,93** |
| Buenas prácticas | **1,00** |
| SEO | **0,80** |

Fallos: `color-contrast` y falta de `meta-description`. Además, 71 ilustraciones se descargaban de golpe.

### 3.2 Tras el rediseño de cabecera y pie (2026-11-15)

| Categoría | Antes | Después |
|---|---|---|
| Accesibilidad | 0,93 | **1,00** ✅ |
| Buenas prácticas | 1,00 | **1,00** |
| SEO | 0,80 | 0,67 ⚠️ |

- `color-contrast`: **resuelto** (0 elementos por debajo del umbral en todo el cuerpo).
- SEO bajó a 0,67 en este punto porque Lighthouse empezó a marcar `robots-txt` (no existía)
  y seguía faltando `meta-description` → **resuelto en el ciclo siguiente (SEO 1,00)**.
- Sin errores de consola; `/health`, `/umas/manifest.json` y `/v1/umamusume?limit=100` responden `200`.

**Observación adicional:** 71 imágenes se descargan de golpe al cargar; candidato claro a carga diferida
(`loading="lazy"`) y a formato moderno.

Objetivo mínimo para el siguiente ciclo: **accesibilidad 1,00 · SEO 1,00 · 0 fallos** manteniendo la página
como archivo único y sin romper `GET /` para clientes que no son navegador.

---


---

## 2026-12-01 · Tema claro vibrante + cards tipo ficha oficial

**Hecho** (pedido del usuario; referencia: portal oficial de Uma Musume).

1. **Paleta clara más vibrante** en `web/src/styles/global.css` (sin inventar colores de marca; mismos tokens, reforzando el celeste pastel):
   - `--azul-pastel: #cfe8ff` (antes `#dceeff`); `--azul-pastel-borde: #9cc9f0`; `--color-uma-blue: #cfe8ff`.
   - Conservados: `--rosa: #ff2f74`, `--rosa-profundo: #c31e58`, `--oro: #f2a83c`, `--rosa-suave: #ffe3ec`, `--bg: #fff6fa`, tinta `#241528`, `--muted`/`--color-brand-muted: #4b3d55`, dorado tinta `#8a5208`. Modo oscuro intacto.
2. **`web/src/components/UmaCard.astro`** recreada en estilo ficha oficial, **sin cambiar tamaño ni proporción** (`rounded-2xl`, `aspect-[3/4]`, `p-3 sm:p-4`, misma rejilla; arte `object-cover object-top`):
   - franja superior vibrante `bg-gradient-to-r from-uma-pink via-fuchsia-400 to-uma-blue`;
   - borde rosa más grueso `border-2 border-uma-pink-soft` → `hover:border-uma-pink`, `ring-1 ring-black/5`, `shadow-sm`;
   - chip superpuesto en la esquina `«Global · JP»` / `«Solo JP»`;
   - nombre `font-black`, nombre en japonés, chip de variantes, aptitudes de superficie `Césped/Dirt + grado`;
   - hover: `-translate-y-1`, `hover:shadow-xl hover:shadow-uma-pink/20`, `group-hover:scale-[1.03]`; `motion-reduce` respetado globalmente.
3. **Contraste WCAG AA corregido**: chip blanco sobre `#c31e58` (**5,76:1**; antes `#ff2f74`+blanco **3,55:1**, fallo `color-contrast`). Nuevo token **no invertible en oscuro** `--color-uma-pink-chip: #c31e58`.
4. **Honestidad**: se pidió referencia de la página oficial y captura adjunta; **este entorno no permite ver imágenes adjuntas**, así que el estilo se recrea desde lo conocido del portal oficial; si hay detalles concretos (colores exactos, franja, bordes) indicarlos para ajustar. **No se inventan datos** ni se toca ninguna fuente JSON.

**Verificación** (servidor real `:3000`, `npm run web:publish` + reinicio):

- `npm run typecheck` limpio; `npm run data:verify` ✓ (roster 135 = 71 Global + 64 solo JP; sin cambios de datos).
- `npm run web:build`: **142 páginas**; `npm run smoke`: **45 OK · 0 fallos**.
- `browser.lighthouse` (claro y oscuro): **accesibilidad 1,00 · buenas prácticas 1,00 · SEO 1,00**, sin `color-contrast`. Escáner de contraste WCAG propio: 0 incidencias (excluyendo velos `::before`/`background-image`).
- Medido en `/personajes/`: `--azul-pastel` `#cfe8ff`; `header` `rgb(207,232,255)`; fondo `rgb(255,246,250)`; arte **ratio 0,75 (3:4)**; tamaño de card inalterado. Captura PNG generada (no visualizable por este modelo sin entrada de imagen).
## 4. Decisiones registradas

| # | Decisión | Estado |
|---|---|---|
| D-1 | La página pasa a construirse con **Astro** (2026-11-16): sustituye al "archivo único sin build" de la decisión B. Las correcciones ya hechas (contraste, `meta description`, `robots.txt`) se conservan. | Decidido |
| D-1b | **Renderizador elegido (2026-11-15):** sustituir **Swagger UI por Scalar** en `/docs`. | Decidido — pendiente de ejecutar (T-02) |
| D-2 | El contrato OpenAPI (`/openapi.json`) continúa siendo la única fuente de verdad; cualquier cambio de documentación se apoya en él. | Firme. |
| D-3 | Todo cambio se mide antes y después con `browser.lighthouse` sobre el servidor real. | Firme. |
| D-4 | Formatos gráficos propios de Cygames: se mantienen locales, con atribución en el pie. | Firme. |
| D-5 | **Cabecera estática** (2026-11-15): se descarta el `position: sticky`; la navegación no persigue el desplazamiento. | Firme. |
| D-6 | `robots.txt` se sirve desde código (`src/api/meta.ts`), no como archivo estático: el proyecto no usa `@fastify/static`. | Firme. |
| D-7 | Separación en tres raíces: la web (Astro) sólo escribe dentro de `web/`; `data/` es intocable salvo `npm run data:*`; la API vive en `api/`. La publicación de `web/dist` hacia la API será un paso explícito. | Firme. |

