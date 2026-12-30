import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // مسار نسبي حتى يعمل الموقع تحت أي عنوان على GitHub Pages
  base: './',
  plugins: [react()],
})
