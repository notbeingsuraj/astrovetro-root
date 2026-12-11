import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import mongoose from 'mongoose';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { connectDB, isConnected, disconnectDB, dbReady, ensureConnected, isShuttingDown, setShuttingDown } from './src/db/connect.js';
import { seedIfEmpty } from './src/db/seed.js';
import { setStorageAdapter, getAvailableAdapters, getStorageAdapter, checkStorageHealth } from './src/utils/storage.js';
import { initializeRateLimiters } from './src/middleware/rateLimitStore.js';
import { requestDrainMiddleware, startDrain, getDrainState, waitForDrain } from './src/middleware/requestDrain.js';
import { auditLogMiddleware } from './src/middleware/auditLog.js';
import contactRoutes from './src/routes/contact.js';
import newsletterRoutes from './src/routes/newsletter.js';

// Load environment variables before importing config
import 'dotenv/config';
import { env, assertProductionSecrets } from './src/config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 5173);

// Track active sockets for explicit force-close (Node 18.13.0+)
const activeSockets = new Set();

/* Initialize distributed rate limiters before loading routes.
   This must happen before any route imports validate.js.
   If initialization fails (e.g., Redis unavailable in production), exit immediately. */
try {
  await initializeRateLimiters();
} catch (err) {
  console.error('[startup] Rate limiter initialization failed:', err.message);
  process.exit(1);
}

/* Import API modules AFTER rate limiters are initialized using dynamic imports. */
const { default: staticApi } = await import('./src/api/staticApi.js');
const { default: commerceApi } = await import('./src/api/commerceApi.js');

/* OPTIONAL. Two ways this server can answer /api, in priority order:

   1. API_TARGET set   -> proxy to the full backend. Unchanged behaviour, and
                          the path a real deployment takes once a backend exists.
   2. API_TARGET unset -> answer from the static catalogue in-process.

   Nothing requires API_TARGET. That is deliberate: an unset target used to fall
   back to http://localhost:5002, which on Vercel meant every page load fell
   through to a proxy aimed at a socket that does not exist there, turning the
   whole catalogue into 502s. An absent backend is now an explicit, supported
   mode rather than an accident. */
const API_TARGET = process.env.API_TARGET ? process.env.API_TARGET.replace(/\/$/, '') : null;

/* Test affordance only. AV_DISABLE_API=1 makes every /api request fail, which is
   how the resilience suite proves the site survives an API that is not merely
   empty but entirely absent. Never set in a real deployment. */
const apiDisabled = process.env.AV_DISABLE_API === '1';

/* A production deploy must never silently fall back to the read-only static
   catalogue. Doing so would turn a broken database connection into a shop that
   looks healthy and quietly refuses every checkout, so the missing secrets are
   a hard failure there and only there. */
if (env.isProduction) assertProductionSecrets();

/* Initialize storage adapter from STORAGE_ADAPTER env (defaults to 'local').
   Fails fast if an unknown adapter is explicitly configured. */
const storageAdapter = process.env.STORAGE_ADAPTER || 'local';
if (!getAvailableAdapters().includes(storageAdapter)) {
  throw new Error(`Unknown storage adapter: ${storageAdapter}. Available: ${getAvailableAdapters().join(', ')}`);
}
setStorageAdapter(storageAdapter);
console.log(`[storage] requested adapter: ${process.env.STORAGE_ADAPTER || 'local (default)'}`);
console.log(`[storage] adapter set to: ${storageAdapter}`);

/* Which provider answers /api. Resolved lazily because connecting is async and
   the app has to be constructed synchronously for both `listen` and the
   serverless export.

   A failed connection resolves to the static provider rather than rejecting, so
   a database outage degrades the site to catalogue-only instead of taking it
   offline. The reason is logged either way — a fallback that is silent is
   indistinguishable from a working database. */
const apiPlan = (() => {
  if (apiDisabled) return { kind: 'disabled' };
  if (API_TARGET) return { kind: 'proxy' };

  if (!env.databaseUrl) {
    return {
      kind: 'static',
      ready: Promise.resolve(),
      log: () => console.log('[api] DATABASE_URL not set - static catalogue, no accounts or orders'),
    };
  }

  const ready = (async () => {
    try {
      /* dbReady() returns the shared connection promise — all callers
         (apiPlan, /health, etc.) await the same connection attempt. */
      const connected = await dbReady();
      if (!connected) {
        console.error('[api] MongoDB unreachable - falling back to the static catalogue');
        return staticApi;
      }
      await seedIfEmpty({ quiet: true });
      console.log('[api] MongoDB connected - accounts, cart, wishlist, addresses, orders and tracking are live');
      return commerceApi;
    } catch (err) {
      console.error(`[api] MongoDB unavailable (${err.message}) - falling back to the static catalogue`);
      return staticApi;
    }
  })();

  return { kind: 'database', ready };
})();

const app = express();

app.disable('x-powered-by');

/* Trust proxy configuration — required when running behind a reverse proxy
   (nginx, Vercel, AWS ALB, Cloudflare, etc.) so that:
   - req.ip reflects the real client IP (not the proxy IP)
   - express-rate-limit keys by client IP, not proxy IP
   - Secure cookies work correctly (X-Forwarded-Proto)

   Set TRUST_PROXY to:
   - '1' or 'true'  : trust first hop (single proxy, e.g., Vercel, Heroku)
   - '2'            : trust two hops (e.g., Cloudflare -> nginx)
   - 'loopback'     : trust loopback addresses only (localhost dev)
   - 'linklocal'    : trust link-local addresses only
   - 'uniquelocal'  : trust unique local addresses only
   - Comma-separated IPs/CIDRs for explicit trusted proxies
   - Omit in development where there's no proxy

   In production on Vercel, trust proxy is automatically enabled (first hop)
   even if TRUST_PROXY is not explicitly set, because Vercel always terminates
   TLS and forwards via a trusted proxy. */
const trustProxy = process.env.TRUST_PROXY;
const validTrustProxyValues = ['1', 'true', '2', 'loopback', 'linklocal', 'uniquelocal'];
const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
const shouldTrustProxy = trustProxy || isVercel;

if (shouldTrustProxy && trustProxy !== 'false' && trustProxy !== '0') {
  const value = trustProxy === 'true' ? 1 : (trustProxy || 1);
  // Allow comma-separated IPs/CIDRs or known keywords
  const isKeyword = validTrustProxyValues.includes(String(value));
  const isIpList = /^(\s*\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\s*(?:,\s*\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\s*)*)+$/.test(String(value));
  if (!isKeyword && !isIpList && value !== 1) {
    throw new Error(`Invalid TRUST_PROXY value: "${value}". Use a number (1, 2), keyword (loopback, linklocal, uniquelocal), or comma-separated IPs/CIDRs.`);
  }
  app.set('trust proxy', value);
  console.log(`[proxy] trust proxy enabled: ${app.get('trust proxy')}${isVercel && !trustProxy ? ' (auto-enabled for Vercel)' : ''}`);
} else if (!env.isProduction) {
  console.log('[proxy] trust proxy disabled (development mode)');
}

/* Security headers. The CSP is deliberately permissive about inline styles and
   the Razorpay/Cashfree scripts, because the site uses inline style attributes
   and the payment dialogs are loaded from their origins. script-src is NOT
   opened to unsafe-inline beyond what the existing pages already require.
   `connect-src` must include Razorpay and Cashfree so the checkout scripts can
   reach their APIs, and 'self' so the app's own /api calls work. */
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com', 'https://sdk.cashfree.com'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com', 'https://sandbox.cashfree.com', 'https://api.cashfree.com', 'https://sdk.cashfree.com'],
        connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', 'https://sandbox.cashfree.com', 'https://api.cashfree.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        formAction: ["'self'", 'https://sandbox.cashfree.com', 'https://api.cashfree.com'],
      },
    },
    /* The Vercel deployment terminates TLS itself; HSTS is set at the edge. */
    strictTransportSecurity: env.isProduction ? undefined : false,
    crossOriginEmbedderPolicy: false,
  })
);

/* Needed for the httpOnly session cookie. Registered before any /api route so
   the auth middleware can read it. */
app.use(cookieParser());

/* Audit log middleware — logs security-relevant requests for audit trail */
app.use(auditLogMiddleware);

/* Request drain middleware — tracks in-flight requests for graceful drain */
app.use(requestDrainMiddleware);

/* CORS — allow credentialed requests from explicitly configured frontend origins.
   Only applied to /api routes; static files are served same-origin.
   Wildcard origin is rejected when credentials are enabled (security best practice).
   In production, FRONTEND_URL must be set to comma-separated origins (no localhost fallback). */
const corsOrigins = env.frontendOrigins;
if (corsOrigins.some(o => o === '*')) {
  throw new Error('CORS origin cannot be "*" when credentials are enabled. Set FRONTEND_URL to specific origin(s).');
}
if (env.isProduction && corsOrigins.some(o => o.includes('localhost') || o.includes('127.0.0.1'))) {
  throw new Error('CORS origin cannot include localhost in production. Set FRONTEND_URL to production origin(s).');
}
app.use('/api', cors({
  origin: corsOrigins,
  credentials: true,               // allow cookies/auth headers
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  maxAge: 86400,                   // cache preflight for 24h
}));
console.log(`[cors] enabled for ${corsOrigins.join(', ')}`);

/* ── /api/status — independent of database readiness ──────────────────────
   Registered FIRST so it never waits for database connection. Returns the
   actual current Mongoose readyState and configured/writable flags. */
const statusRouter = express.Router();
statusRouter.get('/', async (_req, res) => {
  const readyState = mongoose.connection.readyState;
  let dbStatus;
  switch (readyState) {
    case 0: dbStatus = 'disconnected'; break;
    case 1: dbStatus = 'connected'; break;
    case 2: dbStatus = 'connecting'; break;
    case 3: dbStatus = 'disconnecting'; break;
    default: dbStatus = 'unknown';
  }

  const dbConfigured = env.databaseConfigured;
  const dbConnected = mongoose.connection.readyState === 1;
  const storageHealth = await checkStorageHealth();

  const providerName = apiPlan.kind === 'proxy' ? 'proxy'
    : apiPlan.kind === 'static' ? 'static'
    : dbConnected ? 'database' : 'unavailable';

  res.json({
    success: true,
    data: {
      provider: providerName,
      database: dbConnected,
      databaseState: dbStatus,
      configured: dbConfigured,
      connected: dbConnected,
      writable: dbConnected,
      paymentsLive: env.paymentLive,
      note: dbConnected
        ? 'Commerce is live: accounts, saved addresses, cart, wishlist, orders and tracking are all persistent.'
        : dbConfigured
          ? 'Database connecting... Orders, bookings, accounts, contact and newsletter will be available once connected.'
          : 'Catalogue browsing only. Orders, bookings, accounts, contact and newsletter are unavailable until a database is configured.',
      storage: {
        provider: storageHealth.provider,
        configured: storageHealth.configured,
        available: storageHealth.available,
      },
    },
    meta: {
      provider: providerName,
      database: dbConnected,
      databaseState: dbStatus,
      configured: dbConfigured,
      connected: dbConnected,
      writable: dbConnected,
      paymentsLive: env.paymentLive,
      storage: storageHealth.provider,
    },
  });
});

app.use('/api/status', statusRouter);

/* Database connection readiness middleware.
   Runs before any database-backed routes to ensure the connection is ready.
   In serverless environments, this handles cold starts gracefully. */
if (apiPlan.kind === 'database') {
  app.use('/api', async (req, res, next) => {
    // Skip /api/status - it's already registered above and must not wait for DB
    if (req.path === '/status') return next();
    try {
      await ensureConnected();
      next();
    } catch (err) {
      console.error('[db] connection not ready:', err.message);
      return res.status(503).json({
        success: false,
        message: 'Database temporarily unavailable',
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Database connection not ready' },
      });
    }
  });
}
/* ──────────────────────────────────────────────────────────────────────── */

if (apiDisabled) {
  app.use('/api', (_req, res) => {
    res.status(503).json({
      success: false,
      message: 'The API is unavailable.',
      error: { code: 'API_UNAVAILABLE', message: 'The API is unavailable.' },
    });
  });
  console.log('[api] AV_DISABLE_API=1 - every /api request will fail (resilience testing)');
} else if (apiPlan.kind === 'proxy') {
  app.use(
    '/api',
    createProxyMiddleware({
      target: API_TARGET,
      changeOrigin: true,
      pathRewrite: (path) => (path.startsWith('/api') ? path : `/api${path}`),
      logLevel: 'warn',
      onError: (_err, _req, res) => {
        res.status(502).json({
          success: false,
          error: {
            code: 'BACKEND_UNAVAILABLE',
            message: `The Astro Vetro backend at ${API_TARGET} is not reachable.`,
          },
        });
      },
    })
  );
  console.log(`[api] proxying /api -> ${API_TARGET}`);
} else if (apiPlan.kind === 'static') {
  app.use('/api', staticApi);
  apiPlan.log();
} else {
  /* Database mode: wait for connection before serving other /api routes.
     /api/status is already registered above and will NOT wait. */
  let resolved = null;
  app.use('/api', async (req, res, next) => {
    // Skip waiting for /api/status since it's handled above
    if (req.path === '/status') return next();
    if (!resolved) resolved = await apiPlan.ready;
    return resolved(req, res, next);
  });
}

/* Health check endpoint — for load balancers, orchestrators, and monitoring.
   Returns 200 if the server process is alive, with database and storage status.
   Does NOT block on database connection — reports actual current state.
   Does NOT trigger reconnections — the disconnected event handler manages recovery. */
app.get('/health', async (_req, res) => {
  try {
    // Report actual database state WITHOUT waiting for connection
    // This prevents health checks from blocking on connection attempts
    const readyState = mongoose.connection.readyState;
    let dbStatus;
    
    switch (mongoose.connection.readyState) {
      case 0:
        dbStatus = 'disconnected';
        break;
      case 1:
        dbStatus = 'connected';
        break;
      case 2:
        dbStatus = 'connecting';
        break;
      case 3:
        dbStatus = 'disconnecting';
        break;
      default:
        dbStatus = 'unknown';
    }
    
    // Check storage health (non-blocking)
    let storageHealth = { provider: 'unknown', configured: false, available: false };
    try {
      storageHealth = await checkStorageHealth();
    } catch (err) {
      storageHealth = { 
        provider: 'unknown', 
        configured: false, 
        available: false,
        error: err.message 
      };
    }
    
    // Determine overall status:
    // - 'ok': process healthy, DB either connected or intentionally unconfigured (static mode)
    // - 'degraded': DB connecting/disconnecting (transient)
    // - 'error': DB configured but disconnected/unavailable
    let overallStatus = 'ok';
    if (readyState === 2 || readyState === 3) {
      overallStatus = 'degraded';
    } else if (readyState === 0 && env.databaseConfigured) {
      overallStatus = 'error';
    }
    // If readyState === 0 and !env.databaseConfigured, status remains 'ok' (static mode is valid)
    
    const checks = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: {
        status: dbStatus,
        configured: env.databaseConfigured,
        name: mongoose.connection.name || 'unknown',
        host: mongoose.connection.host || 'unknown',
        readyState: mongoose.connection.readyState,
        instanceId: process.env.VERCEL_INVOCATION_ID || process.env.AWS_LAMBDA_FUNCTION_NAME || `local-${process.pid}`,
      },
      storage: storageHealth,
      environment: env.nodeEnv,
    };
    res.json(checks);
  } catch (err) {
    console.error('[health] error:', err);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: {
        status: 'unknown',
        configured: env.databaseConfigured,
        name: mongoose.connection.name || 'unknown',
        host: mongoose.connection.host || 'unknown',
      },
      storage: { provider: 'unknown', configured: false, available: false },
      error: 'Health check failed',
    });
  }
});

/* "/": the gateway — the isolated Crystals | Rituals entry screen — so the home
   page needs its own address and /home.html is no longer a redirect target.
   /home without the extension still lands there. */
app.get('/home', (_req, res) => res.redirect(301, '/home.html'));

/* Crystals is not a page of its own any more — the collection is the shop, and
   the gateway's Crystals panel and the navbar both lead there. Forward both
   spellings so old bookmarks, external links and cached indexes land on the
   shop instead of 404ing. Declared before the static handler, which would
   otherwise serve public/crystals.html straight out of public/. */
app.get('/crystals', (_req, res) => res.redirect(301, '/shop.html'));
app.get('/crystals.html', (_req, res) => res.redirect(301, '/shop.html'));

/* Dynamic customer routes. Declared before the static handler, which would
   otherwise try to serve these paths as files and 404.

   Each one is a real URL with a real document behind it, but the pages are not
   individually addressable HTML files — the order and tracking pages read the
   identifier out of the path and render from the API. A refresh, a bookmark or a
   pasted link therefore behaves the same as a click.

   The identifier is validated before it reaches the page. Not for security —
   the API re-checks ownership on every request — but so an obvious typo like
   /orders/abc redirects to the order list instead of loading a page that then
   shows an error. The pattern is what is checked, never the value against any
   expected set. */
const ORDER_REF = /^[A-Za-z0-9][A-Za-z0-9-]{1,63}$/;

const sendPage = (file) => (_req, res) => res.sendFile(path.join(PUBLIC_DIR, file));

/* Order detail and tracking are separate documents, not one page with two
   modes. Sharing order.html meant /tracking/AV-1234 loaded a page expecting a
   different payload and rendered an error for a perfectly valid link. */
/* A reference that cannot be an order id goes to the list rather than loading a
   page that can only fail. The redirect is what the comment above promises, so
   the two stay in step. */
app.get('/orders/:orderId', (req, res) =>
  ORDER_REF.test(req.params.orderId)
    ? sendPage('order.html')(req, res)
    : res.redirect(301, '/orders')
);
app.get('/tracking/:orderId', (req, res) =>
  ORDER_REF.test(req.params.orderId)
    ? sendPage('tracking.html')(req, res)
    : res.redirect(301, '/orders')
);

/* Order history has its own document, matching /orders rather than
   /order.html?number=..., so the route reads the same as the URL. */
app.get('/orders', sendPage('orders.html'));

/* Order history used to live at /order.html with a ?id= query. Both spellings
   still work, so old links and bookmarks do not break. */
app.get('/order-history', (_req, res) => res.redirect(301, '/orders'));

/* Rituals are a real content section backed by the database, with a document
   per ritual. The index and detail pages are separate files; the slug is
   validated so an obviously malformed link lands on the index rather than a
   page that can only fail. */
const SLUG_REF = /^[a-z0-9][a-z0-9-]{0,159}$/;

app.get('/rituals', sendPage('rituals.html'));
app.get('/rituals/:slug', (req, res) =>
  SLUG_REF.test(req.params.slug) ? sendPage('ritual.html')(req, res) : res.redirect(301, '/rituals')
);

/* A collection is a filter on the shop, not a separate catalogue. Keeping one
   shop page means stock, sorting and search behave identically everywhere. */
app.get('/collections/:slug', (req, res) =>
  SLUG_REF.test(req.params.slug)
    ? res.redirect(302, `/shop.html?collection=${encodeURIComponent(req.params.slug)}`)
    : res.redirect(302, '/shop.html')
);

/* Admin dashboard: canonical routes. The dashboard requires admin auth and
   is enforced server-side by the API; serving the static page is safe as the
   client will redirect unauthenticated/non-admin users via the existing flow. */
app.get('/admin', sendPage('admin.html'));
app.get('/admin/', sendPage('admin.html'));

/* SVG files are served directly from the local filesystem (static assets like favicon.svg) */
app.get('/assets/img/:path(*)', (req, res, next) => {
  const ext = path.extname(req.params.path).toLowerCase();
  if (ext === '.svg') {
    // Serve SVG files directly from the local filesystem
    const filePath = path.join(PUBLIC_DIR, 'assets', 'img', req.params.path);
    return res.sendFile(filePath, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=31536000, immutable' } }, (err) => {
      if (err) {
        // If file not found locally, fall through to storage adapter
        next();
      }
    });
  }
  next();
});

/* Image delivery from configured storage (local, S3, B2) */
app.get('/assets/img/:path(*)', async (req, res) => {
  try {
    const adapter = getStorageAdapter();
    const publicPath = '/assets/img/' + req.params.path;
    const stream = await adapter.getReadStream(publicPath);
    if (!stream) {
      return res.status(404).send('Not found');
    }
    // Determine content type from file extension
    const ext = path.extname(req.params.path).toLowerCase();
    const mimeMap = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
      '.svg': 'image/svg+xml',
    };
    const contentType = mimeMap[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    // Handle stream errors
    stream.on('error', (err) => {
      console.error('[image stream error]', err);
      if (!res.headersSent) res.status(500).send('Internal server error');
    });
    stream.pipe(res);
  } catch (err) {
    console.error('[image route error]', err);
    res.status(500).send('Internal server error');
  }
});

app.use(express.static(PUBLIC_DIR, { index: 'index.html', extensions: ['html'] }));

/* Real 404s. A catch-all that serves index.html for every unknown path makes
   broken links look like they work, hides typos, and returns HTML with a 200
   for missing assets, which then fail confusingly in the browser.
   Requests that look like a file (they have an extension) get a bare 404 so a
   broken <script>/<img> does not receive a page of HTML. */
app.use((req, res) => {
  const wantsFile = path.extname(req.path) !== '';
  res.status(404);
  if (wantsFile) {
    res.type('text/plain').send('Not found');
    return;
  }
  res.sendFile(path.join(PUBLIC_DIR, '404.html'), (err) => {
    if (err) res.type('text/plain').send('Not found');
  });
});

/* Global error handler — must be after all routes */
app.use((err, _req, res, _next) => {
  console.error('[error]', err?.stack || err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' }
  });
});

/* Capture unhandled promise rejections and uncaught exceptions */
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason?.stack || reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err?.stack || err);
});

/* Locally this file is the process: run it and it listens. On Vercel it is a
   serverless function, where binding a port is wrong — the platform invokes
   the exported handler and manages the socket itself. Calling listen() there
   either hangs the build or leaves the function unreachable, so the two cases
   are kept apart and the app is exported either way. */
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

if (!isServerless) {
  const server = app.listen(PORT, () => {
    console.log(`Astro Vetro frontend running at http://localhost:${PORT}`);
    console.log(
      API_TARGET
        ? `Proxying /api -> ${API_TARGET}`
        : 'No API_TARGET - catalogue served from the static provider'
    );
  });

  /* Graceful shutdown — finish in-flight requests, close DB connections. */
  const shutdown = async (signal) => {
    if (isShuttingDown) return; // Idempotent for repeated signals
    setShuttingDown(true);

    const overallDeadlineMs = parseInt(process.env.SHUTDOWN_DEADLINE_MS || '35000', 10);
    const overallDeadline = Date.now() + overallDeadlineMs;

    console.log(`${signal} received, starting graceful shutdown...`);

    // STEP 1: Activate drain mode (rejects new requests with 503, allows in-flight)
    startDrain();

    // STEP 2: IMMEDIATELY stop accepting new connections
    await new Promise((resolve) => server.close(resolve));
    console.log('HTTP server closed (no new connections accepted)');

    // STEP 3: Wait for in-flight requests to complete within drain deadline
    const drainResult = await waitForDrain();
    if (!drainResult.drained) {
      console.log(`[DRAIN] Drain timeout reached, ${drainResult.inFlightCount} requests still in-flight`);
    }

    // STEP 4: Explicitly force-close remaining sockets (Node 18.13.0+)
    // closeAllConnections() destroys all open sockets (keep-alive, hanging requests)
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
      console.log('All remaining sockets force-closed via server.closeAllConnections()');
    } else {
      // Fallback for older Node: destroy tracked sockets manually
      for (const socket of activeSockets) {
        socket.destroy();
      }
      console.log(`Force-closed ${activeSockets.size} tracked sockets manually`);
    }
    // Verify no active sockets remain
    const remaining = typeof server.getConnections === 'function'
      ? await new Promise(r => server.getConnections(r))
      : activeSockets.size;
    if (remaining > 0) {
      console.warn(`[WARN] ${remaining} connections still open after force-close`);
    } else {
      console.log('Verified: zero active connections remain');
    }

    // STEP 5: Await MongoDB shutdown within remaining overall deadline
    const remainingMs = overallDeadline - Date.now();
    const mongoTimeoutMs = Math.max(1000, Math.min(remainingMs, 10000));
    try {
      await Promise.race([
        disconnectDB(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('MongoDB close timeout')), mongoTimeoutMs))
      ]);
      console.log('MongoDB connection closed gracefully');
    } catch (err) {
      console.error('Error closing MongoDB (forced after timeout):', err.message);
    }

    // STEP 6: Exit with appropriate status code
    const exitCode = drainResult.drained ? 0 : 1;
    process.exit(exitCode);
  };

  // Track active sockets for explicit force-close (Node 18.13.0+)
  const activeSockets = new Set();
  server.on('connection', (socket) => {
    activeSockets.add(socket);
    socket.on('close', () => activeSockets.delete(socket));
  });

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
