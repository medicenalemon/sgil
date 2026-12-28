import { defineConfig, loadEnv, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { createAdminHandler } from './api/admin-auth/users.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const configureAdminApi = ({ middlewares }: { middlewares: Connect.Server }) => {
    middlewares.use('/api/admin-auth/users', createAdminHandler(env))
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'sgil-admin-auth',
        configureServer: configureAdminApi,
        configurePreviewServer: configureAdminApi,
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
