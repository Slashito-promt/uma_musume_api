import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

/**
 * Astro vive aislado en `web/`: su raíz es esta carpeta, así que ningún build puede
 * escribir fuera de ella. La salida va a `web/dist` (nunca a `data/`, que es intocable).
 *
 * La API se sirve desde `api/`; el puente entre ambos es un paso explícito de publicación,
 * nunca una coincidencia de rutas.
 */

// Origen de la API al desarrollar: `API_ORIGIN=http://localhost:3001 npm run web:dev`.
const API = process.env.API_ORIGIN ?? 'http://localhost:3000';

export default defineConfig({
  // La web se sirve detrás de Fastify, en la misma origen: rutas relativas.
  site: 'http://localhost:3000',
  base: '/',
  trailingSlash: 'always',
  outDir: './dist',
  build: {
    // Una sola página servida por la API: con los estilos en línea no dependemos
    // de servir /_astro/* desde Fastify.
    inlineStylesheets: 'always'
  },
  server: {
    port: 4321
  },
  // La barra de herramientas de desarrollo intenta cargar un módulo que aquí falla
  // y tumba el servidor: se desactiva para que `npm run web:dev` sea estable.
  devToolbar: {
    enabled: false
  },
  vite: {
    plugins: [tailwindcss()],
    // En desarrollo la API no está en este puerto: se reenvían sus rutas al Fastify local
    // (logo oficial, ilustraciones y endpoints) para ver la página exactamente igual.
    server: {
      proxy: {
        '/logo.png': API,
        '/umas': API,
        '/health': API,
        '/v1': API,
        '/docs': API,
        '/openapi.json': API,
        '/robots.txt': API
      }
    },
    build: { assetsInlineLimit: 4096 }
  }
});
