import 'dotenv/config';
import type { Request, Response } from 'express';
import { createApiApp } from '../src/server/app.ts';

const app = createApiApp();

export default function handler(req: Request, res: Response): void {
  const currentUrl = req.url ?? '/';
  const parsed = new URL(currentUrl, 'http://localhost');
  if (parsed.searchParams.has('__path')) {
    const rewrittenPath = parsed.searchParams.get('__path') ?? '';
    parsed.searchParams.delete('__path');
    const remainingQuery = parsed.searchParams.toString();
    const cleanPath = rewrittenPath.replace(/^\/+/, '');
    const targetPath =
      cleanPath === 'well-known/assetlinks.json' ||
      cleanPath === '.well-known/assetlinks.json'
        ? '/.well-known/assetlinks.json'
        : cleanPath.startsWith('api/')
          ? `/${cleanPath}`
          : cleanPath
            ? `/api/${cleanPath}`
            : '/api';
    req.url = remainingQuery ? `${targetPath}?${remainingQuery}` : targetPath;
  }

  app(req, res);
}
