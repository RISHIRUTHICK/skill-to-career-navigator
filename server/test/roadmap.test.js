import { beforeEach, describe, expect, it } from 'vitest';
import { setupSuite, RoadmapProgress, sampleReport } from './sessionTestHelpers.mjs';
const { api, createUser, login } = setupSuite();
let a, b;
beforeEach(async () => {
  await createUser(); await createUser('other@example.com', 'Other User');
  a = await login(); b = await login('other@example.com');
});
const items = ['Data / AI Engineer-0-0', 'Data / AI Engineer-0-1'];
const get = s => api('get', '/api/roadmap-progress', s);
const put = (s, completedItems) => api('put', '/api/roadmap-progress', s).send({ completedItems });
const reports = '/api/assessments/reports';
async function setupReport() {
  const report = sampleReport();
  const saved = await api('post', reports, a).send({ accountId: a.user.id, report });
  expect(saved.status).toBe(200);
  return reports + '/' + encodeURIComponent(report.completedAt) + '/progress';
}
const operate = (path, s, action, step, accountId = s.user.id) => api('put', path, s).send({ accountId, action, step });
const read = (path, s, accountId = s.user.id) => api('get', path, s).query({ accountId });

describe('Roadmap Progress API', () => {
  it('blocks roadmap access without a session', async () => {
    const r = await get();
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, message: 'Please log in again.' });
  });
  it('returns empty progress for a user with no saved roadmap', async () => {
    const r = await get(a);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'No roadmap progress found yet.', completedItems: [] });
  });
  it('saves roadmap progress and removes duplicate and blank strings', async () => {
    const expected = [...items, 'Data / AI Engineer-1-0'];
    const r = await put(a, [...items, items[0], '   Data / AI Engineer-1-0   ', '', '   ']);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Roadmap progress saved successfully.', completedItems: expected });
    const saved = await RoadmapProgress.findOne({ user: a.user.id });
    expect(saved.user.toString()).toBe(a.user.id);
    expect(saved.completedItems).toEqual(expected);
  });
  it('returns previously saved roadmap progress', async () => {
    expect((await put(a, items)).status).toBe(200);
    const r = await get(a);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Roadmap progress retrieved successfully.', completedItems: items });
  });
  it('rejects completedItems when it is not an array', async () => {
    const r = await put(a, 'not-an-array');
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ success: false, message: 'completedItems must be an array of up to 200 short strings.' });
  });
  it('keeps roadmap progress isolated between users', async () => {
    expect((await put(a, items)).status).toBe(200);
    const r = await get(b);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ message: 'No roadmap progress found yet.', completedItems: [] });
    expect((await get(a)).body.completedItems).toEqual(items);
  });
  it('rejects non-string roadmap entries instead of partially saving them', async () => {
    expect((await put(a, items)).status).toBe(200);
    expect((await put(a, ['new-item', null, 123])).status).toBe(400);
    expect((await get(a)).body.completedItems).toEqual(items);
  });
  it('persists per-report progress and supports idempotent completion, undo and reset', async () => {
    const path = await setupReport();
    expect((await read(path, a)).body.completedSteps).toEqual([]);
    for (const step of [1, 1, 2]) expect((await operate(path, a, 'complete', step)).status).toBe(200);
    const restored = await read(path, a);
    expect(restored.status).toBe(200); expect(restored.body.completedSteps).toEqual([1, 2]);
    expect((await operate(path, a, 'uncomplete', 1)).body.completedSteps).toEqual([2]);
    expect((await operate(path, a, 'reset')).body.completedSteps).toEqual([]);
    expect((await read(path, a)).body.completedSteps).toEqual([]);
  });
  it('rejects invalid task numbers and cross-account report progress', async () => {
    const path = await setupReport();
    expect((await operate(path, a, 'complete', 99)).status).toBe(400);
    expect((await operate(path, a, 'complete', 1)).status).toBe(200);
    expect((await read(path, b, a.user.id)).status).toBe(403);
    expect((await operate(path, b, 'reset', undefined, a.user.id)).status).toBe(403);
    expect((await read(path, b)).status).toBe(404);
    expect((await operate(path, b, 'complete', 2)).status).toBe(404);
    expect((await read(path, a)).body.completedSteps).toEqual([1]);
  });
});
