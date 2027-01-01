import { beforeAll, beforeEach, afterAll, expect } from 'vitest';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const request = require('supertest');
export const User = require('../models/User.js');
export const Assessment = require('../models/Assessment.js');
export const RoadmapProgress = require('../models/RoadmapProgress.js');
export const AuthSession = require('../models/AuthSession.js');
export const PASSWORD = 'test-only-password-123';
export const ORIGIN = 'http://localhost:5173';
export const legacyAssessment = {
  education: 'Computer Science', technicalSkills: ['Python', 'Machine Learning'],
  experience: 'Internship experience', problemSolving: 'Intermediate',
  careerInterest: 'Data & AI', goal: 'Get my first job',
  recommendedCareer: 'Data / AI Engineer', readinessScore: 78,
};
export function sampleReport() {
  return {
    education: 'Computer Science', technicalSkills: ['Python'],
    experience: 'Internship experience', problemSolving: 'Intermediate',
    careerInterest: 'Data Science & AI', completedAt: new Date().toISOString(),
    recommendations: [{ id: 'data', title: 'Data Science & AI', description: 'Fictional test career',
      skillMatch: 55, preferredCareer: true, matchedSkills: ['Python'], missingSkills: ['SQL'],
      roadmap: [{ title: 'Learn SQL', description: 'Practice queries' }, { title: 'Build a project', description: 'Use sample data' }],
      projects: ['Sample project'] }],
  };
}

// Only the app module is imported; server.js and .env are never loaded.
// Every suite gets its own temporary mongod and unique database name.
export function setupSuite() {
  let mongo, app, expectedPort;
  const dbName = 'skillpath_test_' + randomUUID().replaceAll('-', '');
  const savedEnv = new Map();
  function setEnv(key, value) { savedEnv.set(key, process.env[key]); process.env[key] = value; }
  function assertIsolated() {
    if (mongoose.connection.readyState !== 1 || mongoose.connection.host !== '127.0.0.1' ||
        Number(mongoose.connection.port) !== expectedPort || mongoose.connection.name !== dbName) {
      throw new Error('Refusing test database operations: isolated temporary database not verified.');
    }
  }
  beforeAll(async () => {
    if (mongoose.connection.readyState !== 0) throw new Error('Unexpected pre-existing database connection.');
    setEnv('NODE_ENV', 'test');
    setEnv('CLIENT_URL', ORIGIN);
    setEnv('JWT_SECRET', randomUUID() + randomUUID());
    setEnv('SKILLPATH_AI_DEMO_ENABLED', 'false');
    mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1', dbName } });
    const uri = mongo.getUri(dbName);
    const address = new URL(uri);
    if (address.protocol !== 'mongodb:' || address.hostname !== '127.0.0.1' ||
        address.pathname !== '/' + dbName || !address.port) throw new Error('Unexpected temporary database URI.');
    expectedPort = Number(address.port);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    assertIsolated();
    app = require('../app.js');
    await Promise.all([User.init(), Assessment.init(), RoadmapProgress.init(), AuthSession.init()]);
  }, 300000);
  beforeEach(async () => {
    assertIsolated();
    await Promise.all([User, Assessment, RoadmapProgress, AuthSession].map(model => model.deleteMany({})));
  }, 30000);
  afterAll(async () => {
    try {
      if (mongo) {
        try { await mongoose.disconnect(); } finally { await mongo.stop(); }
      }
    } finally {
      for (const [key, value] of savedEnv) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    }
  }, 30000);

  function raw(method, path) { assertIsolated(); return request(app)[method](path); }
  function api(method, path, session) {
    const req = raw(method, path).set('Origin', ORIGIN).set('X-SkillPath-Request', '1');
    if (session) req.set('Cookie', session.cookie).set('X-SkillPath-Session', session.marker);
    return req;
  }
  async function createUser(email = 'test@example.com', name = 'Test User') {
    assertIsolated();
    return User.create({ name, email, passwordHash: await bcrypt.hash(PASSWORD, 4) });
  }
  async function login(email = 'test@example.com', password = PASSWORD) {
    const response = await api('post', '/api/auth/login').send({ email, password });
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toBeUndefined();
    const cookie = response.headers['set-cookie']?.find(value => value.startsWith('skillpath-session='));
    expect(Boolean(cookie)).toBe(true);
    expect(response.body.sessionMarker).toMatch(/^[a-f0-9-]{36}$/i);
    return { cookie: cookie.split(';')[0], marker: response.body.sessionMarker, user: response.body.user };
  }
  return { raw, api, createUser, login };
}
