import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // Relative assets work both at the domain root and under /WWHDrive/ on GitHub Pages.
  base: './',
  build: { sourcemap: false, assetsDir: 'assets' }
})
