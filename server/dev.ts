import { createServer as createHttpServer } from 'node:http';
import { createServer as createViteServer } from 'vite';
import { handleNodeHttp } from './app.js';

async function startDev(): Promise<void> {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa'
  });

  const server = createHttpServer((req, res) => {
    if (req.url?.startsWith('/api/')) {
      void handleNodeHttp(req, res);
      return;
    }
    vite.middlewares(req, res);
  });

  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => {
    console.log(`AdmitFlow AI running at http://localhost:${port}`);
  });
}

void startDev();
