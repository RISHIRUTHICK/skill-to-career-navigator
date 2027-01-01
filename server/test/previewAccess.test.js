import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import production from '../production-web.cjs';

const { readPreviewPassword, createPreviewApp, attachFrontend } = production;
const password = 'a'.repeat(64); // Fictional test fixture only.
const user = 'skillpath-preview';

describe('Required private preview access', () => {
  let app, dist, ready, mutations;
  beforeAll(() => {
    dist = fs.mkdtempSync(path.join(os.tmpdir(), 'skillpath-private-'));
    fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>Private fixture</title>');
    fs.mkdirSync(path.join(dist, 'assets'));
    fs.writeFileSync(path.join(dist, 'assets', 'example.js'), 'console.log("fixture");');
    const inner = express();
    inner.get('/api/check', (req, res) => res.status(401).json({ accountRequired: true, outerCredentialAbsent: !req.headers.authorization }));
    inner.post('/api/mutate', (req, res) => { mutations++; res.sendStatus(200); });
    ready = true;
    mutations = 0;
    attachFrontend(inner, express, dist, () => ready, true);
    app = createPreviewApp(express, inner, password, () => ready);
  });
  afterAll(() => { if (dist) fs.rmSync(dist, { recursive: true, force: true }); });
  it('fails closed without a correctly formatted preview secret', () => {
    for (const value of [undefined, '', 'short', 'g'.repeat(64)]) {
      expect(() => readPreviewPassword({ SKILLPATH_PREVIEW_PASSWORD: value })).toThrow();
    }
    expect(readPreviewPassword({ SKILLPATH_PREVIEW_PASSWORD: password })).toBe(password);
  });
  it('protects all pages, assets and API reads and challenges the browser', async () => {
    for (const url of ['/', '/login', '/register', '/dashboard', '/privacy', '/assets/example.js', '/api/check']) {
      const res = await request(app).get(url).expect(401);
      expect(res.headers['www-authenticate']).toMatch(/^Basic /);
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
  it('rejects incorrect credentials, bearer credentials and malformed Basic headers', async () => {
    await request(app).get('/').auth(user, 'b'.repeat(64)).expect(401);
    await request(app).get('/').auth('wrong-user', password).expect(401);
    await request(app).get('/').set('Authorization', 'Bearer fictional').expect(401);
    await request(app).get('/').set('Authorization', 'Basic !').expect(401);
  });
  it('blocks unauthorized mutations before the inner application', async () => {
    await request(app).post('/api/mutate').expect(401);
    expect(mutations).toBe(0);
  });
  it('allows a valid preview visitor to load pages and uncached assets', async () => {
    const page = await request(app).get('/dashboard').auth(user, password).expect(200);
    expect(page.text).toContain('Private fixture');
    const asset = await request(app).get('/assets/example.js').auth(user, password).expect(200);
    expect(asset.headers['cache-control']).toBe('no-store');
  });
  it('keeps independent account authorization in effect and removes the outer credential', async () => {
    const res = await request(app).get('/api/check').auth(user, password).expect(401);
    expect(res.body).toEqual({ accountRequired: true, outerCredentialAbsent: true });
    expect(res.headers['www-authenticate']).toBeUndefined();
  });
  it('exposes only a minimal readiness response without preview credentials', async () => {
    await request(app).get('/readyz').expect(200).expect({ ready: true });
    await request(app).head('/readyz').expect(200);
    await request(app).post('/readyz').expect(401);
    await request(app).get('/readyz/anything').expect(401);
    await request(app).get('/readyz?x=1').expect(401);
    ready = false;
    await request(app).get('/readyz').expect(503).expect({ ready: false });
  });
});
