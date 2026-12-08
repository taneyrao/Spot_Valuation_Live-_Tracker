import 'dotenv/config';
import type { Request, Response } from 'express';
import { createApiApp } from '../src/server/app.ts';

const app = createApiApp();

export default function handler(req: Request, res: Response): void {
  const currentUrl = req.url ?? '/';
  if (currentUrl.startsWith('/api/index.ts') || currentUrl.startsWith('/api?')) {
    const parsed = new URL(currentUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      const targetPath =
        rewrittenPath === 'well-known/assetlinks.json'
          ? '/.well-known/assetlinks.json'
          : `/api/${rewrittenPath.replace(/^\/+/, '')}`;
      req.url = remainingQuery ? `${targetPath}?${remainingQuery}` : targetPath;
    }
  }

  app(req, res);
}
