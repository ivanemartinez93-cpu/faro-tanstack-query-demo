import { defineConfig } from 'vite';
import { createApi } from './server/api.mjs';

const api = createApi({ snapshotFile: process.env.FARO_SNAPSHOT_FILE });

export default defineConfig({
  plugins: [{
    name: 'faro-api',
    configureServer(server) {
      server.middlewares.use(api);
    },
    configurePreviewServer(server) {
      server.middlewares.use(api);
    },
  }],
});
