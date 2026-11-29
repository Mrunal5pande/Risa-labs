import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// Source HTML lives in app/; the production build goes to dist/ and is also copied to the repo root
// (index.html + assets/) because GitHub Pages serves this repository from the main branch root.
export default defineConfig({ root: 'app', plugins: [react(), tailwindcss()], base: './', build: { outDir: '../dist', emptyOutDir: true } })
