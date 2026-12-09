import express from 'express';
import { readEnv } from './env.ts';
import { createApiRouter } from './routes.ts';

export function createApiApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const raw = readEnv('ASSET_LINKS_JSON');
    if (!raw) {
      res.status(404).type('application/json').send('[]');
      return;
    }
    try {
      JSON.parse(raw);
      res.status(200).type('application/json').send(raw);
    } catch {
      res.status(500).type('application/json').json({
        ok: false,
        error: 'INVALID_ASSET_LINKS_JSON',
        message: 'ASSET_LINKS_JSON environment variable is not valid JSON.',
      });
    }
  });

  app.use('/api', createApiRouter());

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (res.headersSent) {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(500).json({
        ok: false,
        error: 'INTERNAL_SERVER_ERROR',
        message,
      });
    },
  );

  return app;
}
