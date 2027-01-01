import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves this repo from /company-story/.
  base: '/company-story/',
  plugins: [react()],
})
