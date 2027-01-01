// Production-only, same-origin web launcher. Local server.js remains unchanged.
const fs = require('node:fs');
const path = require('node:path');
const { createHash, timingSafeEqual } = require('node:crypto');

const SPA_ROUTES = ['/', '/login', '/register', '/assessment', '/results',
  '/roadmap', '/dashboard', '/profile', '/history', '/privacy'];

function readConfig(env = process.env) {
  if (env.NODE_ENV !== 'production') throw new Error('NODE_ENV must be production.');
  let url;
  try { url = new URL(env.CLIENT_URL || env.RENDER_EXTERNAL_URL || ''); }
  catch { throw new Error('An HTTPS CLIENT_URL or RENDER_EXTERNAL_URL is required.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('The public URL must be a single HTTPS origin.');
  }
  if (!env.JWT_SECRET || env.JWT_SECRET.trim().length < 32) {
    throw new Error('A separate production JWT_SECRET of at least 32 characters is required.');
  }
  let database;
  try { database = new URL(env.MONGODB_URI || ''); }
  catch { throw new Error('A valid Atlas MONGODB_URI is required.'); }
  if (database.protocol !== 'mongodb+srv:' || database.pathname !== '/skillpath_prod' || !database.username || !database.password || !database.hostname.endsWith('.mongodb.net')) {
    throw new Error('Use the restricted Atlas production database URI (skillpath_prod).');
  }
  for (const [key, value] of database.searchParams) {
    const k = key.toLowerCase();
    const v = value.toLowerCase();
    if ((['tls', 'ssl'].includes(k) && v !== 'true') ||
        (['tlsinsecure', 'tlsallowinvalidcertificates', 'tlsallowinvalidhostnames'].includes(k) && v !== 'false')) {
      throw new Error('Insecure MongoDB TLS options are not permitted.');
    }
  }
  const port = Number(env.PORT || 10000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  // Explicit rather than silently trusting arbitrary forwarded addresses.
  // Set only after verifying the actual ingress proxy topology.
  if (!/^[0-9]$/.test(env.SKILLPATH_TRUST_PROXY_HOPS || '')) {
    throw new Error('Set SKILLPATH_TRUST_PROXY_HOPS to the verified ingress proxy hop count.');
  }
  const proxyHops = Number(env.SKILLPATH_TRUST_PROXY_HOPS);
  if (env.RENDER === 'true' && proxyHops === 0) throw new Error('Verify Render ingress proxy configuration before starting.');
  return { origin: url.origin, port, proxyHops, mongoUri: env.MONGODB_URI };
}

// Preview access is mandatory in this launcher until a separate public-launch review.
function readPreviewPassword(env = process.env) {
  const password = env.SKILLPATH_PREVIEW_PASSWORD;
  if (typeof password !== 'string' || !/^[a-fA-F0-9]{64}$/.test(password)) {
    throw new Error('SKILLPATH_PREVIEW_PASSWORD must be a separately generated 64-character hex secret.');
  }
  return password;
}

function createPreviewGate(password) {
  readPreviewPassword({ SKILLPATH_PREVIEW_PASSWORD: password });
  const digest = value => createHash('sha256').update(value).digest();
  const expected = digest(Buffer.from(`skillpath-preview:${password}`, 'utf8').toString('base64'));
  return (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.vary('Authorization');
    const header = req.headers.authorization;
    const match = typeof header === 'string' && header.length <= 256
      ? /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(header) : null;
    if (!match || !timingSafeEqual(digest(match[1]), expected)) {
      res.set('WWW-Authenticate', 'Basic realm="SkillPath private preview", charset="UTF-8"');
      return res.status(401).type('text').send('Private testing access required.');
    }
    // This outer credential is not part of SkillPath account authentication.
    delete req.headers.authorization;
    return next();
  };
}

function createPreviewApp(express, app, password, isReady) {
  const outer = express();
  outer.disable('x-powered-by');
  // Respond directly to the health probe; no request bypasses the gate into the inner app.
  outer.use((req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') && req.url === '/readyz') {
      const ready = Boolean(isReady());
      return res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ ready });
    }
    return next();
  });
  outer.use(createPreviewGate(password));
  outer.use(app);
  return outer;
}

function attachFrontend(app, express, dist, isReady, privatePreview = false) {
  const index = path.join(dist, 'index.html');
  if (!fs.existsSync(index)) throw new Error('Build client/dist before starting the production server.');
  // The original API, including its JSON 404, is registered before this code.
  app.get('/readyz', (req, res) => {
    const ready = isReady();
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ ready });
  });
  app.use(express.static(dist, { index: false, dotfiles: 'deny', redirect: false, setHeaders(res, file) {
    if (privatePreview || file.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
  } }));
  app.get(SPA_ROUTES, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.sendFile(index);
  });
  app.use((req, res) => res.status(404).type('text').send('Not found'));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.status === 404 ? 404 : 500).type('text').send('Unable to serve requested file');
  });
  return app;
}

async function start() {
  // Do not read the local development .env or fall back to its database.
  const config = readConfig();
  const previewPassword = readPreviewPassword();
  const dist = path.resolve(__dirname, '../client/dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('Build client/dist before starting.');
  if (process.argv.includes('--check')) {
    console.log('Production configuration and frontend build present. No database connection made.');
    return;
  }
  process.env.CLIENT_URL = config.origin;
  process.env.SKILLPATH_AI_DEMO_ENABLED = 'false';
  const express = require('express');
  const mongoose = require('mongoose');
  const app = require('./app');
  app.set('trust proxy', config.proxyHops === 0 ? false : config.proxyHops);
  const isReady = () => mongoose.connection.readyState === 1;
  attachFrontend(app, express, dist, isReady, true);
  const previewApp = createPreviewApp(express, app, previewPassword, isReady);
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 });
    const listener = previewApp.listen(config.port, '0.0.0.0', () => console.log('SkillPath production web service listening.'));
    listener.on('error', async () => {
      console.error('Production listener failed.');
      await mongoose.disconnect().catch(() => {});
      process.exitCode = 1;
    });
    const shutdown = () => {
      const force = setTimeout(() => process.exit(1), 10000);
      force.unref();
      listener.close(async () => {
        await mongoose.disconnect().catch(() => { process.exitCode = 1; });
        clearTimeout(force);
      });
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  } catch {
    await mongoose.disconnect().catch(() => {});
    throw new Error('Production database connection failed. Check Atlas access and credentials privately.');
  }
}

if (require.main === module) {
  start().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { readConfig, attachFrontend, readPreviewPassword, createPreviewGate, createPreviewApp };
