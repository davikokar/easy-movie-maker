import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

// A file `vite preview` serves uncompressed, for the platform check to read over HTTP range requests.
const rangeFixture: Plugin = {
  name: 'range-fixture',
  generateBundle() {
    const source = new Uint8Array(256 * 1024);
    for (let index = 0; index < source.length; index += 1) source[index] = (index * 31 + 8) & 0xff;
    this.emitFile({ type: 'asset', fileName: 'range-fixture.bin', source });
  },
};

// Cross-origin isolation, so pages and workers may share memory (SharedArrayBuffer).
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// dist/ also holds tsc output and build info, so the web build gets its own subfolder.
// The engine worker is a module worker, so its bundle is an ES module too.
export default defineConfig({
  build: { outDir: 'dist/web' },
  worker: { format: 'es' },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  plugins: [rangeFixture],
});
