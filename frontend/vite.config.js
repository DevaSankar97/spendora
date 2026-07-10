import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: {
        // Bootstrap's Sass source still uses legacy color functions
        // (red()/green()/blue()) that Dart Sass has deprecated ahead of
        // Sass 3.0. This is upstream Bootstrap behavior, not app code,
        // so we silence just that deprecation category.
        silenceDeprecations: ['color-functions', 'global-builtin', 'import'],
        quietDeps: true,
      },
    },
  },
  build: {
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('chart.js') || id.includes('react-chartjs-2')) return 'charts';
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('/react/')) return 'vendor';
            return 'deps';
          }
        },
      },
    },
  },
})
