import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CERTIFICATES_DIR = path.resolve(__dirname, 'public/certificates')
const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|avif|gif|svg)$/i

function certificatesPlugin() {
  const virtualModuleId = 'virtual:certificates'
  const resolvedVirtualModuleId = '\0' + virtualModuleId

  const readCertificates = () => {
    if (!fs.existsSync(CERTIFICATES_DIR)) return []

    return fs
      .readdirSync(CERTIFICATES_DIR)
      .filter((file) => !file.startsWith('.') && IMAGE_EXT_REGEX.test(file))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map((file) => ({
        id: path.parse(file).name,
        image: `/certificates/${file}`,
      }))
  }

  return {
    name: 'vite-plugin-certificates',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(readCertificates())};`
      }
    },
    configureServer(server) {
      const reloadIfCert = (filePath) => {
        if (!path.resolve(filePath).startsWith(CERTIFICATES_DIR)) return
        const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(CERTIFICATES_DIR)
      server.watcher.on('add', reloadIfCert)
      server.watcher.on('unlink', reloadIfCert)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    certificatesPlugin(),
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
})
