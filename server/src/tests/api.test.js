import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../app.js';

async function startTestServer() {
  const { app, db } = createApp({ dbPath: ':memory:' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  return { server, db, baseUrl: `http://127.0.0.1:${port}` };
}

test('health check and seeded SQLite impact reports load cleanly', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.engine, 'node:sqlite');
    assert.ok(health.reports >= 3);

    const listRes = await fetch(`${baseUrl}/api/reports`);
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(Array.isArray(listData.reports));
    assert.equal(listData.reports[0].steps.length, 3);
  } finally {
    server.close();
    db.close();
  }
});

test('creates AI report, toggles all steps to resolved, verifies, and chats with copilot', async () => {
  const { server, db, baseUrl } = await startTestServer();
  try {
    const createRes = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Urgent Water Pump Leak Near Block C',
        category: 'Clean Water',
        location: 'Block C Courtyard',
        description: 'Main drinking water pipe valve has been leaking continuously since morning.',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).report;
    assert.equal(created.priority, 'High');
    assert.equal(created.steps.length, 3);
    assert.equal(created.progress, 0);

    // Complete all 3 AI steps
    let lastReport = created;
    for (const step of created.steps) {
      const stepRes = await fetch(
        `${baseUrl}/api/reports/${created.id}/steps/${step.id}`,
        { method: 'PATCH' }
      );
      assert.equal(stepRes.status, 200);
      lastReport = (await stepRes.json()).report;
    }
    assert.equal(lastReport.progress, 100);
    assert.equal(lastReport.status, 'resolved');

    // Verify upvote increments
    const verifyRes = await fetch(`${baseUrl}/api/reports/${created.id}/verify`, {
      method: 'POST',
    });
    assert.equal(verifyRes.status, 200);
    const verified = (await verifyRes.json()).report;
    assert.equal(verified.verifications, 2);

    // AI Copilot response
    const aiRes = await fetch(`${baseUrl}/api/ai/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How can we organize clean water checks?' }),
    });
    assert.equal(aiRes.status, 200);
    const aiData = await aiRes.json();
    assert.ok(aiData.reply.includes('Clean Water'));
  } finally {
    server.close();
    db.close();
  }
});
