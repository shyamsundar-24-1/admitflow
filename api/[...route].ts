import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleNodeHttp } from '../server/app.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleNodeHttp(req, res);
}
