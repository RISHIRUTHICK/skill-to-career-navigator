import { describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import { setupSuite, User, PASSWORD, ORIGIN } from './sessionTestHelpers.mjs';
const { api, raw } = setupSuite();
const details = { name: '  Test User  ', email: ' TEST@EXAMPLE.COM ', password: PASSWORD };
const register = (body = details) => api('post', '/api/auth/register').send(body);

describe('Register API', () => {
  it('creates a new user successfully', async () => {
    const r = await register();
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ success: true, message: 'Account created successfully.', user: { name: 'Test User', email: 'test@example.com' } });
    expect(r.body.user.id).toBeDefined();
    expect(r.body.user.passwordHash).toBeUndefined();
    const saved = await User.findById(r.body.user.id).select('+passwordHash');
    expect(saved).not.toBeNull();
    expect(saved.passwordHash).not.toBe(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, saved.passwordHash)).toBe(true);
  }, 30000);
  it('rejects duplicate email registration', async () => {
    expect((await register()).status).toBe(201);
    const r = await register({ ...details, email: 'test@example.com' });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ success: false, message: 'An account with this email already exists.' });
    expect(await User.countDocuments()).toBe(1);
  }, 30000);
  it('rejects an invalid email address', async () => {
    const r = await register({ ...details, email: 'invalid-email' });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Please enter a valid email address.');
  });
  it('rejects a password shorter than 8 characters', async () => {
    const r = await register({ ...details, password: '1234567' });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Password must contain at least 8 characters and at most 72 UTF-8 bytes.');
  });
  it('rejects a mutation with no CSRF header without creating a user', async () => {
    const r = await raw('post', '/api/auth/register').set('Origin', ORIGIN).send(details);
    expect(r.status).toBe(403);
    expect(await User.countDocuments()).toBe(0);
  });
  it('rejects an untrusted origin even when the CSRF header is present', async () => {
    const r = await raw('post', '/api/auth/register').set('Origin', 'https://untrusted.example').set('X-SkillPath-Request', '1').send(details);
    expect(r.status).toBe(403);
    expect(await User.countDocuments()).toBe(0);
  });
});
