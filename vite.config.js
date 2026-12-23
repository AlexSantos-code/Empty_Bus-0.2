import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// A versão do app vem do package.json (único lugar a alterar a cada versão publicada).
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // os dados do GTFS (linhas, paradas, trajetos) são pedaços grandes carregados só quando uma tela precisa deles
  build: { chunkSizeWarningLimit: 1000 },
});
