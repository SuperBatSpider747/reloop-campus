import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { sanitize } from './middleware/sanitize.js';
import { requestTelemetry } from './middleware/metrics.js';
import { compress } from './middleware/compress.js';
import { bustCacheOnMutation } from './middleware/cache.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('etag', 'strong');

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      },
    },
  }),
);
app.use(
  cors({
    origin: (origin, cb) => {
      if (
        !origin ||
        !env.isProd ||
        env.clientOrigins.includes(origin) ||
        (process.env.RENDER_EXTERNAL_URL && origin === process.env.RENDER_EXTERNAL_URL)
      ) {
        return cb(null, true);
      }
      cb(null, false);
    },
    credentials: true,
  }),
);
app.use(compress);
if (env.nodeEnv !== 'test') app.use(morgan(env.isProd ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(sanitize);

app.use('/uploads', express.static(env.uploadDir, { maxAge: '7d', etag: true }));
app.use('/api', requestTelemetry, bustCacheOnMutation, apiLimiter, routes);

// Production single-host deploy: serve built React SPA when client/dist exists
const clientDist = path.resolve(env.serverRoot, '../client/dist');
const hasClientBuild = env.isProd && fs.existsSync(path.join(clientDist, 'index.html'));

if (hasClientBuild) {
  app.use(
    express.static(clientDist, {
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  // Friendly dev API status page at root when running backend standalone on localhost:5000
  app.get('/', (_req, res) => {
    const clientUrl = env.clientOrigins[0] || 'http://localhost:5173';
    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>ReLoop Campus API</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FAF9F6;color:#111827;font-family:system-ui,-apple-system,sans-serif;padding:24px}
    .card{max-width:520px;width:100%;background:#fff;border:1px solid #E5E7EB;border-radius:24px;padding:28px;box-shadow:0 12px 32px -14px rgb(17 24 39 / .14)}
    .pill{display:inline-flex;align-items:center;gap:6px;background:#DCFCE7;color:#15803D;font-weight:700;font-size:12px;padding:4px 12px;border-radius:999px}
    h1{margin:14px 0 6px;font-size:24px;letter-spacing:-.02em}
    p{margin:0 0 18px;color:#6B7280;font-size:14px;line-height:1.5}
    .btn{display:inline-block;background:#16A34A;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:14px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px;font-size:12px}
    .ep{background:#FAF9F6;border:1px solid #E5E7EB;border-radius:12px;padding:8px 10px;font-family:ui-monospace,monospace;color:#111827;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <span class="pill">● API Online · ${env.nodeEnv}</span>
    <h1>♻️ ReLoop Campus Backend</h1>
    <p>The Express + MongoDB REST API is running cleanly on port ${env.port}. Open the interactive web app on Vite below:</p>
    <a class="btn" href="${clientUrl}">Open ReLoop Campus App →</a>
    <div class="grid">
      <a class="ep" href="/api/health">GET /api/health</a>
      <a class="ep" href="/api/meta">GET /api/meta</a>
      <span class="ep">/api/reports/*</span>
      <span class="ep">/api/store/*</span>
      <span class="ep">/api/charity/*</span>
      <span class="ep">/api/admin/monitoring</span>
    </div>
  </div>
</body>
</html>`);
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
