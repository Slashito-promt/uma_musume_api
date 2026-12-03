# INSTRUCCIONES.md — Tareas y pendientes de la página de la API

> Registro de tareas. El progreso y las mediciones se anotan en **[`AGENT.md`](./AGENT.md)**.
> Alcance: API, catálogo JSON y aplicación Astro servida por Fastify.

## Rúbrica de Entrega Final WebApp · estado 2026-12-01

| Criterio | Máximo | Estado y evidencia |
|---|---:|---|
| Astro, componentes/layouts y ≥5 páginas | 20 | `[x]` Astro 7.4.12; 6 rutas principales + 135 fichas estáticas. `npm run web:build`: 141 páginas. |
| Datos dinámicos interconectados | 25 | `[x]` JSON unificado (135 personajes), filtros, páginas detalle, anime↔personajes, Party Dash y fuentes. API `/v1/characters`, `/v1/media/anime`, `/v1/party-dash`. |
| Tailwind CSS v4.3 | 15 | `[x]` Tailwind 4.3.5 + `@tailwindcss/vite`, `@import "tailwindcss"` y `@theme`. Estilos de componentes en utilidades; tokens compartidos. |
| Visual 2026 / coherencia / accesibilidad | 20 | `[x]` Identidad Cygames + acentos Uma Musume, responsive, sin errores de consola; Lighthouse: accesibilidad/SEO/best practices 1.00 en las 7 rutas revisadas. |
| Responsive 360 / 768 / 1440 | 10 | `[x]` Probado con viewports iframe: scrollWidth == clientWidth en 360, 768 y 1440; menú móvil nativo. |
| Git/GitHub, commits y entrega en Excel | 10 | `[ ]` **Bloqueo de entorno/entrega:** no existe `.git` y `git` no está instalado; no hay remoto GitHub configurado ni acceso a la planilla Excel. Requiere crear/conectar un repo público, commits progresivos y registrar su URL. No publicaré nada sin autorización. |

**Estado:** criterios de implementación web/API listos y validados; la calificación máxima **no se puede asegurar** hasta resolver el criterio de GitHub/planilla (10 pts y condición de tolerancia cero).

**Validación actual:** `npm run typecheck` · `npm run web:build` (141 páginas) · `npm run data:verify` · `npm run smoke` (**41 OK · 0 fallos**) · Lighthouse en las 7 páginas (todas 1.00 en las tres categorías, en claro y oscuro).

### T-30 · Modo oscuro accesible — **P1** `[x]`
**Hecho el 2026-12-01.** Toggle en cabecera de escritorio y móvil; sigue el tema del sistema en la primera visita, recuerda la elección en `localStorage` y actualiza `theme-color`. Lighthouse también da 1.00 en las páginas probadas en oscuro.

## Cómo usar este archivo

| Estado | Significado |
|---|---|
| `[ ]` | Pendiente |
| `[~]` | En curso |
| `[x]` | Hecho (se anota fecha y evidencia en `AGENT.md`) |
| `[-]` | Descartado (se indica por qué) |

Al empezar una tarea: pasarla a `[~]`, decir el número (`T-04`) y añadir quién la pide si aplica.
Al terminar: marcar `[x]`, registrar la evidencia en `AGENT.md` y ejecutar la [lista de comprobación](#lista-de-comprobación-antes-de-cerrar-una-tarea).

Prioridades: **P1** impide o ensucia el uso · **P2** mejora clara · **P3** opcional.

## Lista de comprobación antes de cerrar una tarea

1. `npm run typecheck` sin errores (si se tocó `src/`).
2. `npm run smoke` pasa (la API sigue respondiendo igual).
3. Lighthouse en las siete páginas principales: mantener Accesibilidad, Best Practices y SEO en **1,00**.
4. `curl -s localhost:3000/` sigue devolviendo **JSON** (no HTML): la negociación por `Accept` intacta.
5. Entrada nueva en `AGENT.md` con la medición del antes y el después.

---

## Pendiente de decisión

### T-01 · Elegir el enfoque de la página — **P1** `[x]`
La opción B (HTML único) fue un paso intermedio. El 2026-11-16 se migró a **Astro**; el 2026-12-01 se adoptó **Tailwind CSS v4.3** según la rúbrica.

| # | Opción | Coste | A favor | En contra |
|---|---|---|---|---|
| ~~A~~ | Mantener archivo único y mejorar CSS/HTML | Mínimo | Cero dependencias | Reemplazado por Astro |
| ~~B~~ | Archivo único + CSS moderno | Bajo | Sin build | Fue transición inicial; superado |
| ~~C~~ | Vite + TypeScript + HTMX/Alpine | Medio | Interactividad y tipado | No elegido |
| **D** ✅ | **Astro + Tailwind CSS v4.3** | Medio | Rutas estáticas dinámicas, componentes y diseño utility-first | Genera build que se publica explícitamente |

### T-02 · Referencia OpenAPI: mantener o cambiar de renderizador — **P2** `[~]`
**Decidido el 2026-11-15 → cambiar a Scalar** (MIT, sustituto directo de Swagger UI con "try it",
temas y generación de ejemplos). Pendiente de instalar `@scalar/fastify-api-reference` y
sustituir el registro de `@fastify/swagger-ui` en `src/app.ts`, manteniendo `/openapi.json` intacto.
- `[x]` Mantener Swagger UI — *descartado*
- `[~]` Cambiar a **Scalar**
- `[-]` Redoc · `[-]` Stoplight Elements — *no adoptados en este ciclo*

### T-11 · Migrar la web a Astro + Tailwind según rúbrica — **P1** `[x]`
- `[x]` Layout reutilizable y componentes Astro modulares.
- `[x]` Tailwind **4.3.5** con plugin Vite y tokens `@theme`.
- `[x]` 6 rutas principales + 135 fichas generadas; navegación desktop y móvil.
- `[x]` Mantener `GET /` (JSON para `curl`) y `GET /ui` (HTML) intactos.
- `[x]` Publicación explícita de `web/dist` a `api/public/site`.

### T-13 · `GET /v1/umamusume` devolvía 500 — **P1** `[x]`
`"realHorse" is required!`: 1 de 71 personajes no tenía la clave y el esquema rechazaba toda la
respuesta, dejando vacía la rejilla de umamusume. Corregido en `tools/build.mjs` (`null` por
defecto) y reconstruido con `npm run data:build`.

### T-03 · Optimizar las ilustraciones — **P2** `[x]`
Tarjetas usan `loading="lazy"`, dimensiones/relación de aspecto y las 64 ilustraciones faltantes se sirven como WebP. Su fuente es un espejo comunitario declarado en manifiesto (no se atribuyen al dominio oficial).

---

## Correcciones derivadas de la auditoría (baseline 2026-11-15)

### T-04 · Contraste de color insuficiente — **P1** `[x]`
Resuelto en ciclos previos y re-auditado el **2026-12-01** tras migrar a Tailwind. Acento de texto oscurecido (`--rosa-profundo: #a62e50`); Lighthouse **accesibilidad 1,00**, sin auditorías de contraste fallidas.

### T-05 · Añadir `<meta name="description">` — **P1** `[x]`
**Hecho el 2026-11-15.** Descripción en español (entidades, 1.766 registros y trazabilidad) más
`theme-color` en rosa. Junto con T-12, **SEO 0,80 → 1,00**.

### T-12 · Servir `/robots.txt` — **P2** `[x]`
**Hecho el 2026-11-15.** Ruta en `src/api/meta.ts` (oculta en la documentación):
`User-agent: *` · `Allow: /` · `Disallow: /v1/search`. Responde `200` como `text/plain`.

### T-14 · Cabecera estática en la página principal — **P1** `[x]`
**Hecho el 2026-11-15.** Retirado `position: sticky` (y su `z-index`) de `header`.

### T-15 · `npm run typecheck` fallaba (TS1117) — **P1** `[x]`
Clave `horses` duplicada en `byId` de `src/store.ts`. Eliminada la repetición; `typecheck` limpio.

### T-06 · Revisar jerarquía y atributos de accesibilidad — **P2** `[x]`
Revisado con Lighthouse y browser: `lang="es"`, títulos por página, enlaces accesibles, `alt` en imágenes, etiquetas/controles y navegación responsive. Puntuación Lighthouse 1,00 en accesibilidad.

---

## Funcionalidad de la página

### T-07 · Búsqueda y filtros del roster — **P2** `[x]`
Buscador por nombre EN/JP y filtro por Global/JP, con estado vacío y paginación progresiva.

### T-08 · Tarjetas de umamusume: enlace y ficha — **P3** `[x]`
Las 135 tarjetas enlazan a fichas Astro por slug; las fichas muestran variantes, servidores, aptitudes, fechas, medios y procedencia.

### T-09 · Crear una skill propia del proyecto — **P3** `[ ]`
Skill local para "auditar la página" (arranque, Lighthouse, contraste, redes, captura) y así no repetir pasos.

### T-10 · Tests automáticos de la página — **P3** `[ ]`
Vitest sobre los mismos helpers de búsqueda y, opcionalmente, Playwright sobre el buscador en vivo.

---

## En curso

### T-17 · Header y footer con paleta Cygames (Astro) — **P1** `[x]`
**Hecho el 2026-11-16** en `web/src/components/{Header,Footer}.astro`:
base monocroma corporativa (blanco/negro/gris `#f5f5f5`, borde `#dddddd`) + acentos rosa y oro;
logo oficial reutilizado de `api/public/logo.png`; sin contraste insuficiente (0 incidencias)
y accesibilidad 1,00.

### T-19 · Cabecera: azul pastel + logo como botón de inicio — **P1** `[x]`
**Hecho el 2026-11-17.** Fondo `--azul-pastel: #cfe8ff`; el logo oficial es un botón con
`href="/"` y `aria-label="Volver al inicio"`; se retiraron los cuatro accesos del header.

### T-26 · Rostero unificado de personajes (Global + JP) — **P1** `[x]`
**Hecho el 2026-11-23.** `data/dist/characters.json`: **135 personajes** en un solo JSON con
`versions`/`servers` por personaje **y por variante**; procedencia por registro.

### T-27 · Carpeta y datos de *Party Dash* — **P1** `[x]`
**Hecho el 2026-11-23.** `data/party-dash/` con `raw/` (Wikipedia anclada por `revid`) y
`party-dash.json` (ficha + personajes). Scripts `party:sync` y `party:build`.
- `[ ]` Ampliar el roster de Party Dash: sólo hay **1 confirmado** y **41 posibles**; hace
      falta otra fuente (manual curada o un dominio oficial alcanzable).

### T-28 · Pendientes sin fuente verificable — **P2** `[ ]`
- **Roomie** de cada umamusume: el volcado del juego no trae ese campo.
- **Ilustración de cuerpo completo**: el espejo sólo expone `<cardId>.webp`; sin patrón oficial.
- **Sinopsis/personalidad oficial**: la ficha muestra un resumen secundario de Wikipedia (CC BY-SA) con revisión y enlace; sustituirlo por datos confirmados en Cygames cuando la fuente oficial sea accesible. No se etiqueta el texto comunitario como oficial.

### T-31 · Apartado de manga y cómic — **P1** `[x]`
**Hecho el 2026-12-01.** Nueva ruta `/manga/` con las **6 publicaciones** registradas y la sinopsis de la obra principal (*Cinderella Gray*), más el texto original de la editorial. Datos en `data/media/manga.json` y API `GET /v1/media/manga` (filtro `?id=`). Se verifica en `data:verify` que exista exactamente una obra principal y que cada ficha traiga fuente.
- `[ ]` Ampliar con más tomos, fechas de publicación por volumen y portadas si se dispone de una fuente con esos datos.
- `[x]` Tarjetas tipo “contenido” de Windows 10: mosaico de color por protagonistas + sinopsis, con chips que enlazan a cada umamusume.
- `[ ]` Sustituir el mosaico por la **portada real** de cada obra cuando se obtenga de forma legítima (el mosaico actual es identificación visual, no portada).

### T-29 · GitHub público, commits semánticos y URL en Excel — **P0** `[ ]`
**Bloqueo de entrega, no de código.** En este entorno no existe `.git` y el comando `git` no está instalado; tampoco se proporcionó remoto GitHub ni acceso a la planilla. La rúbrica asigna 10 puntos a este criterio y la falta de repo público/registro puede invalidar toda la entrega. El workflow de CI está preparado en `.github/workflows/quality.yml`; falta inicializar/conectar el repositorio, publicar en público y registrar su URL.

### T-23 · JSON con las umamusume faltantes (sólo JP) — **P1** `[x]`
**Hecho el 2026-11-17.** Fuente nueva `umamusumedb` (MIT, commit `a156a44e…`) registrada en
`data/sources.json`; `npm run data:sync` la descarga y `data:build` genera
**`data/dist/jpCharacters.json` con 64 personajes** (nombre EN/JP, variantes, aptitudes, rareza,
habilidad única y fechas JP/Global). La página de inicio ya los muestra: **135 personajes**.

### T-24 · Servir los personajes JP en la API — **P2** `[x]`
**Hecho el 2026-12-01.** `GET /v1/characters` unifica Global + JP con filtros `server=jp|global|jp-only` y `nameLike`; `GET /v1/characters/:idOrCardId` devuelve detalle. No cambia el contrato legado `/v1/umamusume`.

### T-25 · Ilustraciones de los personajes JP — **P3** `[~]`
**Hecho parcialmente el 2026-12-01.** Las 64 tarjetas ya tienen imagen local WebP a través del espejo comunitario `umamusumedb.com`; URL/sha256 están en `api/public/umas/manifest-jp.json`. No se declaran como descarga oficial directa porque el portal/catálogo oficial no se pudo consultar desde este entorno.

### T-22 · Scroll infinito en la página de inicio — **P1** `[x]`
**Hecho el 2026-11-17; aplicado al catálogo el 2026-12-01.** Las 135 tarjetas se revelan por lotes de 24 al hacer scroll; los filtros actualizan el total y los resultados.

### T-21 · Rejilla completa de umamusume en la página de inicio — **P1** `[x]`
**Reemplazado por el catálogo completo el 2026-12-01.** La página inicial presenta el proyecto y muestra personajes destacados; el roster completo (135) vive en `/personajes/`, cada uno con ficha Astro individual. Los datos se leen al generar el sitio; después de cambios JSON: `npm run web:build && npm run web:publish`.

### T-20 · Reubicar los accesos retirados del header — **P2** `[x]`
**Hecho el 2026-12-01.** Navegación móvil/desktop con Personajes, Global · JP, Anime, Party Dash y Fuentes; OpenAPI/Docs/Sources quedan en el footer.

### T-18 · Logos nuevos de fuentes oficiales — **P2** `[-]`
**Bloqueado por el entorno:** `umamusume.jp`, `www.cygames.co.jp` y `umamusume.com` no son
alcanzables desde esta máquina (fallo SSL/conexión). No se añadió ningún logo nuevo.
Si más adelante hay red (o se copian los archivos a mano), candidatos: logotipo del portal
(`umamusume.jp/_nuxt/images/…`) y marca corporativa de `cygames.co.jp`. Cualquier asset nuevo
debe guardarse con su procedencia, como hace `npm run art:sync`.

---

## Backlog (sin fecha, por si se retoma)

- `[ ]` Tema oscuro con `prefers-color-scheme`.
- `[ ]` Mostrar en la página la versión de datos del juego y el commit anclado (`/v1/sources`).
- `[ ]` Añadir la entidad **caballos reales** (`data/dist/horses.json` ya existe, falta servirla).
- `[ ]` Página de estado (`/health`) con tiempos de respuesta en la interfaz.
- `[ ]` Instalar dependencias de QA (`axe-core`, `playwright`, `sharp`) si se adopta CI.


### Tema claro vibrante + cards tipo ficha oficial — **P1** `[x]`
**Hecho el 2026-12-01.** Paleta clara más vibrante reforzando el celeste pastel
(`--azul-pastel: #cfe8ff`, borde `#9cc9f0`; acentos `#ff2f74`/`#c31e58`/`#f2a83c`; sin inventar colores) y
`UmaCard.astro` recreada en estilo ficha oficial **manteniendo el tamaño** (`rounded-2xl`, `aspect-[3/4]`, `p-3 sm:p-4`):
franja vibrante, borde rosa `border-2`, chip `«Global · JP»/«Solo JP»`, nombre `font-black`, variantes, aptitudes,
hover elevado con sombra rosa. **Contraste corregido**: chip blanco sobre `#c31e58` (5,76:1) con token no invertible
`--color-uma-pink-chip`; antes `#ff2f74`+blanco (3,55:1). `typecheck` + `data:verify` + `web:build` (142) +
`smoke` 45 OK + `browser.lighthouse` **1,00/1,00/1,00 claro y oscuro**. Ver `AGENT.md` 2026-12-01.
- **Nota**: no se puede ver la captura adjunta en este entorno (sin entrada de imagen); se recrea el estilo oficial.
## Descartadas

*(ninguna todavía; registrar aquí lo que se decida no hacer y el motivo)*

