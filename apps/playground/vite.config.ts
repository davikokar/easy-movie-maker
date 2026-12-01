import { defineConfig } from 'vite';

// dist/ also holds tsc output and build info, so the web build gets its own subfolder.
// The engine worker is a module worker, so its bundle is an ES module too.
export default defineConfig({
  build: { outDir: 'dist/web' },
  worker: { format: 'es' },
});
