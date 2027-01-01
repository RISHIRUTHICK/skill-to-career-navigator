import { beforeEach, describe, expect, it } from 'vitest';
import { setupSuite, PASSWORD, ORIGIN, AuthSession } from './sessionTestHelpers.mjs';
const { api, raw, createUser, login } = setupSuite();
const me = session => api('get', '/api/auth/me', session);
beforeEach(async () => { await createUser(); });

describe('Login and browser session authentication', () => {
  it('logs in with valid credentials and issues an HttpOnly Strict cookie', async () => {
    const r = await api('post', '/api/auth/login').send({ email: 'TEST@EXAMPLE.COM', password: PASSWORD });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Login successful.', user: { name: 'Test User', email: 'test@example.com' } });
    expect(r.body.token).toBeUndefined();
    expect(r.body.user.passwordHash).toBeUndefined();
    expect(r.body.sessionMarker).toMatch(/^[a-f0-9-]{36}$/i);
    const cookie = r.headers['set-cookie']?.find(value => value.startsWith('skillpath-session='));
    expect(Boolean(cookie)).toBe(true);
    expect(cookie.includes('HttpOnly')).toBe(true);
    expect(cookie.includes('SameSite=Strict')).toBe(true);
    expect(cookie.includes('Path=/')).toBe(true);
    expect(await AuthSession.countDocuments({ user: r.body.user.id, sessionId: r.body.sessionMarker })).toBe(1);
  });
  it('rejects an incorrect password', async () => {
    const r = await api('post', '/api/auth/login').send({ email: 'test@example.com', password: 'wrongpassword' });
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, message: 'Invalid email or password.' });
    expect(r.headers['set-cookie']).toBeUndefined();
  });
  it('rejects an unknown email address', async () => {
    const r = await api('post', '/api/auth/login').send({ email: 'missing@example.com', password: PASSWORD });
    expect(r.status).toBe(401);
    expect(r.body.message).toBe('Invalid email or password.');
  });
  it('blocks access to the current-user route without a session', async () => {
    const r = await me();
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, message: 'Please log in again.' });
  });
  it('returns the current user with a valid cookie and marker', async () => {
    const session = await login();
    const r = await me(session);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'User retrieved successfully.', user: { id: session.user.id, name: 'Test User', email: 'test@example.com' } });
    expect(r.body.user.passwordHash).toBeUndefined();
    expect(r.headers['cache-control']).toBe('no-store');
  });
  it('rejects the cookie without its session marker', async () => {
    const session = await login();
    const r = await raw('get', '/api/auth/me').set('Origin', ORIGIN).set('Cookie', session.cookie);
    expect(r.status).toBe(401);
  });
  it('rejects a session marker without its cookie', async () => {
    const session = await login();
    const r = await raw('get', '/api/auth/me').set('X-SkillPath-Session', session.marker);
    expect(r.status).toBe(401);
  });
  it('rejects a mismatched marker and legacy Bearer-only authentication', async () => {
    const a = await login(), b = await login();
    expect((await me({ cookie: a.cookie, marker: b.marker })).status).toBe(401);
    const r = await raw('get', '/api/auth/me').set('Authorization', 'Bearer ' + a.cookie.split('=')[1]).set('X-SkillPath-Session', a.marker);
    expect(r.status).toBe(401);
    expect((await me(a)).status).toBe(200);
  });
  it('revokes only the logged-out session and rejects replay', async () => {
    const a = await login(), b = await login();
    const r = await api('post', '/api/auth/logout', a).send({});
    expect(r.status).toBe(200);
    expect(await AuthSession.exists({ sessionId: a.marker })).toBeNull();
    expect((await me(a)).status).toBe(401);
    expect((await me(b)).status).toBe(200);
  });
  it('rejects an expired server-side session', async () => {
    const session = await login();
    await AuthSession.updateOne({ sessionId: session.marker }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await me(session)).status).toBe(401);
  });
});
