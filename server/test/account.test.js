import { beforeEach, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import { setupSuite, User, Assessment, RoadmapProgress, AuthSession, PASSWORD, legacyAssessment, sampleReport } from './sessionTestHelpers.mjs';
const { api, createUser, login } = setupSuite();
const NEW_PASSWORD = 'new-test-password-456';
let user, session;
beforeEach(async () => { user = await createUser(); session = await login(); });
const profile = name => api('put', '/api/auth/profile', session).send({ name });
const change = (currentPassword, newPassword) => api('put', '/api/auth/change-password', session).send({ currentPassword, newPassword });
const remove = currentPassword => api('delete', '/api/auth/account', session).send({ currentPassword });
const me = s => api('get', '/api/auth/me', s);

describe('Account Management API', () => {
  it('updates the authenticated user’s name', async () => {
    const r = await profile('Updated User');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Profile updated successfully.', user: { name: 'Updated User', email: 'test@example.com' } });
    expect((await User.findById(user._id)).name).toBe('Updated User');
  });
  it('rejects a profile name shorter than 2 characters', async () => {
    const r = await profile('A');
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ success: false, message: 'Name must contain at least 2 characters.' });
    expect((await User.findById(user._id)).name).toBe('Test User');
  });
  it('changes the password successfully and invalidates all previous sessions', async () => {
    const second = await login();
    const r = await change(PASSWORD, NEW_PASSWORD);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Password changed successfully. Please log in again.' });
    const updated = await User.findById(user._id).select('+passwordHash');
    expect(await bcrypt.compare(PASSWORD, updated.passwordHash)).toBe(false);
    expect(await bcrypt.compare(NEW_PASSWORD, updated.passwordHash)).toBe(true);
    expect((await me(session)).status).toBe(401);
    expect((await me(second)).status).toBe(401);
    expect((await api('post', '/api/auth/login').send({ email: 'test@example.com', password: PASSWORD })).status).toBe(401);
    expect((await me(await login('test@example.com', NEW_PASSWORD))).status).toBe(200);
  }, 30000);
  it('rejects password change when the current password is incorrect', async () => {
    const r = await change('wrongpassword', NEW_PASSWORD);
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, message: 'Current password is incorrect.' });
    expect((await me(session)).status).toBe(200);
  });
  it('rejects using the current password as the new password', async () => {
    const r = await change(PASSWORD, PASSWORD);
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('New password must be different from your current password.');
  });
  it('deletes the user and all associated data without affecting another account', async () => {
    const other = await createUser('other@example.com', 'Other User');
    const otherSession = await login('other@example.com');
    const second = await login();
    await Assessment.create({ ...legacyAssessment, user: user._id });
    const report = sampleReport();
    const saved = await api('post', '/api/assessments/reports', session).send({ accountId: session.user.id, report });
    expect(saved.status).toBe(200);
    const progress = await api('put', '/api/assessments/reports/' + encodeURIComponent(report.completedAt) + '/progress', session).send({ accountId: session.user.id, action: 'complete', step: 1 });
    expect(progress.status).toBe(200);
    await RoadmapProgress.create({ user: user._id, completedItems: ['sample-0-0'] });
    await Assessment.create({ ...legacyAssessment, user: other._id });
    await RoadmapProgress.create({ user: other._id, completedItems: ['other-task'] });
    expect(await Assessment.countDocuments({ user: user._id })).toBe(2);
    expect(await AuthSession.countDocuments({ user: user._id })).toBe(2);
    const r = await remove(PASSWORD);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Your SkillPath account and associated data were deleted successfully.' });
    expect(await User.findById(user._id)).toBeNull();
    expect(await Assessment.countDocuments({ user: user._id })).toBe(0);
    expect(await RoadmapProgress.findOne({ user: user._id })).toBeNull();
    expect(await AuthSession.countDocuments({ user: user._id })).toBe(0);
    expect((await me(session)).status).toBe(401);
    expect((await me(second)).status).toBe(401);
    expect((await me(otherSession)).status).toBe(200);
    expect(await Assessment.countDocuments({ user: other._id })).toBe(1);
    expect((await RoadmapProgress.findOne({ user: other._id })).completedItems).toEqual(['other-task']);
  }, 30000);
  it('does not delete the account when the password is incorrect', async () => {
    const r = await remove('wrongpassword');
    expect(r.status).toBe(401);
    expect(r.body.message).toBe('Current password is incorrect.');
    expect(await User.findById(user._id)).not.toBeNull();
    expect((await me(session)).status).toBe(200);
  });
});
