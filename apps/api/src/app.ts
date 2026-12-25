import cors from 'cors';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { prisma } from './db.js';
import { optionalAuth } from './lib/auth.js';
import { errorHandler } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { fantasyRouter } from './routes/fantasy.js';
import { ingestRouter } from './routes/ingest.js';
import { leaguesRouter } from './routes/leagues.js';
import { newsRouter } from './routes/news.js';
import { statusAdminRouter, statusRouter } from './routes/statuses.js';
import { notificationsRouter } from './routes/notifications.js';
import { fantasyAdminRouter } from './routes/ops/fantasyAdmin.js';
import { footballRouter } from './routes/ops/football.js';
import { matchesRouter } from './routes/ops/matches.js';
import { newsAdminRouter } from './routes/ops/news.js';
import { systemRouter } from './routes/ops/system.js';
import { renderShell } from './services/sharePreview.js';
import { publicRouter } from './routes/public.js';
import { votesRouter } from './routes/votes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Hosted behind a proxy (Render): trust it so rate limits see each visitor's real address.
  if (config.isProd) app.set('trust proxy', 1);
  // News pictures can come from the official websites (upl.co.ug, fufa.co.ug) or any https link.
  app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'https:'] } } }));
  app.use(cors({ origin: config.webOrigin, credentials: true }));
  // 3 MB leaves room for a news picture sent as a data URL (pictures themselves are capped at 1.5 MB).
  app.use(express.json({ limit: '3mb' }));

  // Used by the mobile app's connection test and by deploy checks. Never throws: a missing
  // database is reported as 503 instead of crashing the server.
  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, database: 'up', time: new Date().toISOString() });
    } catch {
      res.status(503).json({ ok: false, database: 'down', time: new Date().toISOString() });
    }
  });

  app.use('/api/ingest', ingestRouter);
  app.use('/api', optionalAuth);
  app.use('/api/auth', authRouter);
  app.use('/api', publicRouter);
  app.use('/api/fantasy', fantasyRouter);
  app.use('/api/leagues', leaguesRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/news', newsRouter);
  app.use('/api/statuses', statusRouter);
  app.use('/api/ops/statuses', statusAdminRouter);
  app.use('/api/votes', votesRouter);
  // Data operations platform (role-restricted)
  app.use('/api/ops/football', footballRouter);
  app.use('/api/ops/matches', matchesRouter);
  app.use('/api/ops/fantasy', fantasyAdminRouter);
  app.use('/api/ops/news', newsAdminRouter);
  app.use('/api/ops', systemRouter);

  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No such endpoint' } }));

  // Online, one server serves both the API and the built web app (apps/web/dist), so the
  // website and the API share one address. Locally the web app runs on Vite instead.
  const webDist = process.env.WEB_DIST ?? join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  if (!config.isTest && existsSync(join(webDist, 'index.html'))) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    const shell = readFileSync(join(webDist, 'index.html'), 'utf8');
    // Shared links carry their own title and picture, so WhatsApp and Facebook show a proper card.
    app.get(/^\/(?!api\/|socket\.io\/).*/, async (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(await renderShell(shell, req.path));
    });
  }
  app.use(errorHandler);
  return app;
}
