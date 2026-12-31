import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import packageJson from './package.json' with { type: 'json' }

/** The functions in api/ that the app calls, with their method. */
const apiRoutes = { '/api/admin': 'POST', '/api/fuel-stations': 'GET' }

/** Runs them in the dev server, as Vercel does online. */
const devApi: Plugin = {
  name: 'dev-api',
  apply: 'serve',
  configureServer(server) {
    // Only for the server. The browser still just gets variables that start with VITE_.
    const prefixes = ['VITE_', 'SUPABASE_SECRET', 'TANKERKOENIG_']
    // Left over from before a restart, they would win over changed files.
    for (const key of Object.keys(process.env)) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) delete process.env[key]
    }
    Object.assign(process.env, loadEnv(server.config.mode, server.config.root, prefixes))
    for (const [route, method] of Object.entries(apiRoutes)) {
      server.middlewares.use(route, async (request, response, next) => {
        if (request.method !== method) return next()
        try {
          const chunks: Buffer[] = []
          for await (const chunk of request) chunks.push(chunk)
          const handlers = await server.ssrLoadModule(`${route}.ts`)
          const result: Response = await handlers[method](
            new Request(new URL(request.originalUrl ?? route, 'http://localhost'), {
              method,
              headers: { authorization: request.headers.authorization ?? '' },
              body: method === 'GET' ? undefined : Buffer.concat(chunks),
            }),
          )
          response.statusCode = result.status
          response.setHeader('Content-Type', 'application/json')
          response.end(await result.text())
        } catch (error) {
          next(error)
        }
      })
    }
  },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    devApi,
    tailwindcss(),
    VitePWA({
      // A new version is used the next time the app starts, without a reload
      // that could discard a form.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Homie',
        short_name: 'Homie',
        description: 'Rezepte, Wochenplan, Einkaufslisten, Todos und Termine',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        background_color: '#f8f4ea',
        theme_color: '#f8f4ea',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        importScripts: ['/push-worker.js'],
      },
    }),
  ],
  define: {
    'import.meta.env.APP_VERSION': JSON.stringify(packageJson.version),
    // Only whether there is a key, never the key itself.
    'import.meta.env.HAS_FUEL_PRICES': JSON.stringify(
      Boolean(loadEnv(mode, process.cwd(), 'TANKERKOENIG_').TANKERKOENIG_API_KEY),
    ),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
}))
