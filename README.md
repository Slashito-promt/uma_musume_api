# Uma Musume · Global × Japón

Archivo web y API de consulta de *Uma Musume: Pretty Derby*. Astro genera páginas estáticas desde JSON estructurado; Fastify sirve el sitio y la API bajo el mismo origen.

> **Proyecto comunitario, no oficial.** Uma Musume, sus personajes, logos e ilustraciones pertenecen a Cygames, Inc. Cada dato conserva su procedencia y nivel de confianza; las fuentes oficiales, las comunitarias y Wikipedia se etiquetan por separado.

## Stack

- **API:** Node.js 22+, TypeScript, Fastify 5, TypeBox, OpenAPI 3.1.
- **Web:** Astro 7, Tailwind CSS **4.3** (plugin Vite oficial), generación estática.
- **Datos:** JSON crudo anclado por SHA/revid → normalización → JSON de distribución → API y páginas Astro.

## Inicio rápido

```bash
npm ci
npm run data:all
npm run media:all
npm run party:all
npm run web:build
npm run web:publish
npm start
```

Sitio: `http://localhost:3000/` · API Docs: `http://localhost:3000/docs`.

Para desarrollo visual con recarga en caliente, ejecuta la API y Astro en terminales separadas:

```bash
npm start
npm run web:dev
```

Astro queda en `http://localhost:4321/`; `API_ORIGIN=http://localhost:3000` controla el proxy de recursos. El build publica explícitamente `web/dist` a `api/public/site`; no escribe en `data/`.

## Páginas navegables

| Ruta | Contenido | Interconexión |
|---|---|---|
| `/` | Presentación y personajes destacados | Enlaces al roster, versiones, anime, Party Dash y fuentes |
| `/personajes/` | Catálogo de 135 personajes con búsqueda, filtros y scroll progresivo | Cada tarjeta abre su página dinámica |
| `/personajes/[slug]/` | Ficha estática generada por personaje: variantes, servidores, aptitudes, fechas, anime y Party Dash | Enlaces a episodios, ficha API y procedencia |
| `/versiones/` | Comparación de disponibilidad Global / Japón y filtros cruzados | Filtra el mismo roster unificado |
| `/manga/` | Mangas y cómics del proyecto, con la sinopsis de la obra principal | Tarjetas tipo “contenido”: mosaico de color por protagonistas, chips que enlazan a cada umamusume y ficha editorial de cada obra |
| `/anime/` | Episodios indexados y filtro por producción | Los personajes enlazan a sus fichas |
| `/party-dash/` | Datos del juego, apariciones confirmadas y menciones no confirmadas | Enlaces al roster y a las fuentes |
| `/fuentes/` | Licencias, anclajes y notas de confianza | Revisión de procedencia por registro |

El HTML incluye los datos desde la generación estática. Los filtros y el scroll son mejoras progresivas: sin JavaScript el contenido sigue disponible.

La cabecera ofrece **modo claro/oscuro**, recuerda la preferencia en el navegador y respeta el tema del sistema en la primera visita.

## Datos y fuentes

```text
data/
  sources.json               Registro de fuentes, licencias y confianza
  raw/                       Descargas crudas y manifiestos de hash/revisión
  dist/
    characters.json          Roster unificado Global + JP (135 personajes)
    umamusume.json           Roster canónico del volcado de juego
    jpCharacters.json        Personajes JP-only de fuente comunitaria
    supportCards.json
    skills.json
    races.json
    epithets.json
    scenarios.json
    horses.json
  media/
    anime.json               Episodios y wikilinks a personajes
  party-dash/
    raw/                     Wikitexto anclado por revid
    party-dash.json          Ficha y apariciones con confianza diferenciada
```

- `steve1316/uma-android-automation`: volcado comunitario de datos del cliente, anclado a commit.
- `shiyuzi-ship-it/umamusumedb` (MIT): datos JP/Global y variantes, anclados a commit.
- `anime-umamusume.jp` / `hachamecha-umamusume.jp`: enlaces oficiales para consultar obras/títulos.
- Wikipedia (CC BY-SA 4.0): índices de episodios y relaciones audiovisuales; cada revisión se fija por `revid`.
- `data/sources.json` es el índice de procedencia. No se debe mezclar un dato comunitario con uno oficial sin conservar la fuente y el nivel de confianza.

## Comandos

| Comando | Función |
|---|---|
| `npm run data:sync` | Descarga fuentes de juego ancladas |
| `npm run data:build` | Normaliza los JSON, incluido `characters.json` |
| `npm run data:verify` | Comprueba hashes, esquemas e integridad referencial |
| `npm run data:all` | Sync + build + verify |
| `npm run media:sync` / `media:build` / `media:all` | Actualiza y genera el catálogo audiovisual |
| `npm run party:sync` / `party:build` / `party:all` | Actualiza y genera la ficha de Party Dash |
| `npm run web:dev` | Servidor Astro con HMR |
| `npm run web:build` | Genera todas las páginas estáticas |
| `npm run web:publish` | Publica el build en `api/public/site` |
| `npm run typecheck` | Verifica tipos de la API |
| `npm run smoke` | Pruebas HTTP end-to-end |

## Endpoints destacados

| Endpoint | Uso |
|---|---|
| `GET /v1/characters?server=jp-only` | Roster unificado con filtro Global/JP |
| `GET /v1/characters/:slug` | Ficha unificada por slug o card ID |
| `GET /v1/media/anime?characterId=special-week` | Episodios relacionados con un personaje |
| `GET /v1/media/characters/special-week` | Sinopsis secundaria atribuida y fuente de la revisión |
| `GET /v1/media/manga` | Mangas y cómics publicados; `GET /v1/media/manga?id=cinderella-gray` filtra una obra |
| `GET /v1/party-dash` | Juego y apariciones registradas |
| `GET /v1/umamusume` | Roster original canónico |
| `GET /v1/sources` | Auditoría de fuentes |
| `GET /openapi.json` | OpenAPI 3.1 |

## Build y entrega pública

**Repositorio público de entrega:** <https://github.com/Slashito-promt/Uma-Musume-API>

El repositorio debe publicarse en GitHub como **público** y la URL debe registrarse en la planilla de entrega. Después de la fecha límite no se deben hacer commits a `main/master`, según la rúbrica.
El workflow [`quality.yml`](.github/workflows/quality.yml) automatiza typecheck, verificación de datos, build y smoke al conectar el repositorio.

```bash
npm ci
npm run data:all
npm run media:all
npm run party:all
npm run web:build
npm run web:publish
npm run typecheck
npm run smoke
```

No se versionan `node_modules/`, `.astro/` ni el build regenerable; se conservan los JSON de fuentes y los manifiestos de procedencia necesarios para reproducir los datos.
