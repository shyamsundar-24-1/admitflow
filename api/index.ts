import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleNodeHttp } from '../server/app.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host || 'localhost';
  const url = new URL(req.url || '/api/health', `http://${host}`);
  const rewrittenRoute = url.searchParams.get('__route');

  if (rewrittenRoute !== null) {
    url.searchParams.delete('__route');
    const qs = url.searchParams.toString();
    req.url = `/api/${rewrittenRoute}${qs ? `?${qs}` : ''}`;
  }

  await handleNodeHttp(req, res);
}
