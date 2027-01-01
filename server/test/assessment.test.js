import { beforeEach, describe, expect, it } from 'vitest';
import { setupSuite, Assessment, legacyAssessment, sampleReport } from './sessionTestHelpers.mjs';
const { api, createUser, login } = setupSuite();
let a, b;
beforeEach(async () => {
  await createUser(); await createUser('other@example.com', 'Other User');
  a = await login(); b = await login('other@example.com');
});
const save = (session, data = legacyAssessment) => api('post', '/api/assessments', session).send(data);
const latest = session => api('get', '/api/assessments/latest', session);
const reports = '/api/assessments/reports';
const saveReport = (session, report, accountId = session.user.id) => api('post', reports, session).send({ report, accountId });
const getReport = (session, accountId = session.user.id) => api('get', reports + '/latest', session).query({ accountId });

describe('Assessment API', () => {
  it('blocks assessment creation without a session', async () => {
    const r = await save(undefined);
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, message: 'Please log in again.' });
    expect(await Assessment.countDocuments()).toBe(0);
  });
  it('saves an assessment for the authenticated user', async () => {
    const r = await save(a);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ success: true, message: 'Assessment saved successfully', assessment: { ...legacyAssessment, user: a.user.id } });
    const saved = await Assessment.findById(r.body.assessment._id);
    expect(saved.user.toString()).toBe(a.user.id);
    expect(saved.goal).toBe('Get my first job');
  });
  it('rejects incomplete assessment information', async () => {
    const r = await save(a, { education: 'Computer Science' });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ success: false, message: 'Invalid assessment data.' });
    expect(await Assessment.countDocuments()).toBe(0);
  });
  it('returns the authenticated user’s latest assessment', async () => {
    expect((await save(a, { ...legacyAssessment, careerInterest: 'Software Development', recommendedCareer: 'Software Developer', readinessScore: 60 })).status).toBe(201);
    await new Promise(resolve => setTimeout(resolve, 20));
    expect((await save(a, { ...legacyAssessment, readinessScore: 82 })).status).toBe(201);
    const r = await latest(a);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, assessment: { recommendedCareer: 'Data / AI Engineer', readinessScore: 82 } });
  });
  it('does not return another user’s assessment', async () => {
    expect((await save(a)).status).toBe(201);
    const r = await latest(b);
    expect(r.status).toBe(404);
    expect(r.body).toMatchObject({ success: false, message: 'No assessment data found for this user.' });
    expect((await latest(a)).status).toBe(200);
  });
  it('saves a weighted career report once across retries and retrieves it', async () => {
    const report = sampleReport();
    const first = await saveReport(a, report);
    const retry = await saveReport(a, report);
    expect(first.status).toBe(200); expect(retry.status).toBe(200);
    expect(retry.body.assessmentId).toBe(first.body.assessmentId);
    expect(await Assessment.countDocuments({ user: a.user.id, reportId: report.completedAt })).toBe(1);
    const r = await getReport(a);
    expect(r.status).toBe(200);
    expect(r.body.assessment).toMatchObject({ skillMatch: 55, recommendedCareer: 'Data Science & AI', completedAt: report.completedAt });
    const history = await api('get', reports + '/history', a).query({ accountId: a.user.id });
    expect(history.status).toBe(200);
    expect(history.body.reports).toHaveLength(1);
    expect(history.body.reports[0].reportId).toBe(report.completedAt);
  });
  it('rejects cross-account report access and keeps history isolated', async () => {
    const report = sampleReport();
    expect((await saveReport(a, report)).status).toBe(200);
    expect((await getReport(b, a.user.id)).status).toBe(403);
    expect((await saveReport(b, report, a.user.id)).status).toBe(403);
    expect((await getReport(b)).status).toBe(404);
    const history = await api('get', reports + '/history', b).query({ accountId: b.user.id });
    expect(history.status).toBe(200);
    expect(history.body.reports).toEqual([]);
    expect((await api('get', reports + '/history', b).query({ accountId: a.user.id })).status).toBe(403);
    expect(await Assessment.countDocuments()).toBe(1);
  });
  it('rejects invalid report data without storing it', async () => {
    const report = sampleReport(); report.recommendations[0].skillMatch = 101;
    const r = await saveReport(a, report);
    expect(r.status).toBe(400);
    expect(await Assessment.countDocuments()).toBe(0);
  });
});
