import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import production from '../production-web.cjs';

const { readConfig, attachFrontend } = production;
const fixture = {
  NODE_ENV: 'production', CLIENT_URL: 'https://skillpath.example.test',
  JWT_SECRET: 'fictional-test-only-secret-not-for-use',
  MONGODB_URI: 'mongodb+srv://fake:fake@example.mongodb.net/skillpath_prod',
  SKILLPATH_TRUST_PROXY_HOPS: '1', PORT: '10000',
};

describe('Production web configuration', () => {
  it('accepts the expected production configuration without connecting', () => {
    expect(readConfig(fixture)).toMatchObject({ origin: fixture.CLIENT_URL, port: 10000, proxyHops: 1 });
  });
  it('rejects non-production mode, HTTP origins and URL paths', () => {
    for (const changes of [{NODE_ENV:'development'}, {CLIENT_URL:'http://localhost:5050'}, {CLIENT_URL:'https://skillpath.example.test/dashboard'}]) {
      expect(() => readConfig({...fixture,...changes})).toThrow();
    }
  });
  it('rejects missing or short secrets, wrong databases and unsafe TLS', () => {
    for (const changes of [{JWT_SECRET:''}, {JWT_SECRET:'short'}, {MONGODB_URI:'mongodb://127.0.0.1/skillpath_dev'}, {MONGODB_URI:fixture.MONGODB_URI+'?tlsInsecure=true'}]) {
      expect(() => readConfig({...fixture,...changes})).toThrow();
    }
  });
  it('requires an explicit proxy hop count', () => {
    expect(() => readConfig({...fixture,SKILLPATH_TRUST_PROXY_HOPS:''})).toThrow();
  });
});

describe('Production static routes with an isolated fixture (no database)', () => {
  let dist, app, ready;
  beforeAll(() => {
    dist = fs.mkdtempSync(path.join(os.tmpdir(), 'skillpath-web-'));
    fs.writeFileSync(path.join(dist,'index.html'), '<!doctype html><title>SkillPath fixture</title>');
    fs.mkdirSync(path.join(dist,'assets'));
    fs.writeFileSync(path.join(dist,'assets','example.js'), 'console.log("fixture");');
    app = express();
    app.use('/api', (req,res) => res.status(404).json({success:false}));
    ready = true;
    attachFrontend(app, express, dist, () => ready);
  });
  afterAll(() => { if (dist) fs.rmSync(dist,{recursive:true,force:true}); });
  it('serves the frontend and direct route refreshes', async () => {
    for (const url of ['/', '/login','/dashboard','/privacy','/history','/profile','/assessment','/register','/roadmap','/results']) {
      const res = await request(app).get(url).expect(200);
      expect(res.text).toContain('SkillPath fixture');
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
  it('serves built assets and keeps missing assets and APIs out of the HTML fallback', async () => {
    await request(app).get('/assets/example.js').expect(200);
    await request(app).get('/assets/missing.js').expect(404);
    await request(app).get('/api/unknown').expect(404).expect('Content-Type', /json/);
    await request(app).get('/unknown').expect(404);
  });
  it('reports readiness and unavailability with the correct status', async () => {
    await request(app).get('/readyz').expect(200).expect({ready:true});
    ready = false;
    await request(app).get('/readyz').expect(503).expect({ready:false});
  });
});
