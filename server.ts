// Runs the app on your own computer. On Vercel, api/index.ts is used instead.
import path from 'node:path';
import express from 'express';
import { createApp } from './server/app.js';
import { appOptionsFromEnv, loadEnv } from './server/config.js';
import { blockPrivateFiles } from './server/devGuard.js';

loadEnv();

const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
// Development is reachable from this computer only. Set HOST=0.0.0.0 to share it.
const HOST = process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1');

async function startServer() {
  const options = appOptionsFromEnv(production);
  const app = createApp(options);

  if (!production) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(blockPrivateFiles);
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server: http://localhost:${PORT}  |  Data: ${options.storageName}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
