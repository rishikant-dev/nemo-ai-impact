import cors from 'cors';
import express from 'express';
import { generateCopilotReply, generateImpactPlan } from './aiPlanner.js';
import { createDatabase } from './db.js';

function hydrateReports(db, whereClause = '', params = []) {
  const rows = db
    .prepare(`SELECT * FROM reports ${whereClause} ORDER BY id DESC`)
    .all(...params);
  const getSteps = db.prepare(
    'SELECT id, step_order, label, completed FROM action_steps WHERE report_id = ? ORDER BY step_order ASC'
  );

  return rows.map((row) => {
    const steps = getSteps.all(row.id).map((s) => ({
      id: s.id,
      order: s.step_order,
      label: s.label,
      completed: Boolean(s.completed),
    }));
    const done = steps.filter((s) => s.completed).length;
    const progress = steps.length ? Math.round((done / steps.length) * 100) : 0;
    return {
      ...row,
      steps,
      progress,
    };
  });
}

export function createApp({ dbPath } = {}) {
  const db = createDatabase(dbPath);
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    const total = db.prepare('SELECT COUNT(*) AS count FROM reports').get().count;
    res.json({ ok: true, service: 'nemo-ai-server', engine: 'node:sqlite', reports: total });
  });

  app.post('/api/auth/login', (req, res) => {
    const name = String(req.body?.name || 'Rishikant Chaturvedi').trim();
    const email = String(req.body?.email || 'rishikantorg99@gmail.com').trim().toLowerCase();
    const city = String(req.body?.city || 'Mathura, India').trim();

    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      const insert = db
        .prepare('INSERT INTO users (name, email, city, impact_points) VALUES (?, ?, ?, 120)')
        .run(name, email, city);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(insert.lastInsertRowid);
    }

    res.json({ user });
  });

  app.get('/api/profile', (req, res) => {
    const email = String(req.query.email || 'rishikantorg99@gmail.com').trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) ||
      db.prepare('SELECT * FROM users LIMIT 1').get();
    res.json({ user });
  });

  app.get('/api/reports', (req, res) => {
    const category = String(req.query.category || '').trim();
    const query = String(req.query.q || '').trim().toLowerCase();

    let reports = hydrateReports(db);
    if (category && category !== 'All') {
      reports = reports.filter((r) => r.category === category);
    }
    if (query) {
      reports = reports.filter(
        (r) =>
          r.title.toLowerCase().includes(query) ||
          r.location.toLowerCase().includes(query) ||
          r.description.toLowerCase().includes(query)
      );
    }

    const all = hydrateReports(db);
    const stats = {
      total: all.length,
      resolved: all.filter((r) => r.status === 'resolved').length,
      active: all.filter((r) => r.status !== 'resolved').length,
      verifications: all.reduce((sum, r) => sum + r.verifications, 0),
    };

    res.json({ reports, stats });
  });

  app.post('/api/reports', async (req, res) => {
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Environment').trim();
    const location = String(req.body?.location || '').trim();
    const description = String(req.body?.description || '').trim();
    const authorName = String(req.body?.author_name || 'Rishikant Chaturvedi').trim();

    if (title.length < 4 || location.length < 2 || description.length < 8) {
      return res.status(400).json({
        error: 'Please enter a valid title, location, and description (min 8 chars).',
      });
    }

    const plan = await generateImpactPlan({ title, category, location, description });

    const insertReport = db.prepare(`
      INSERT INTO reports (
        title, category, location, description, priority, status,
        ai_summary, volunteers_needed, verifications, author_name
      ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, 1, ?)
    `);
    const result = insertReport.run(
      title,
      category,
      location,
      description,
      plan.priority,
      plan.ai_summary,
      plan.volunteers_needed,
      authorName
    );

    const insertStep = db.prepare(
      'INSERT INTO action_steps (report_id, step_order, label, completed) VALUES (?, ?, ?, 0)'
    );
    plan.steps.forEach((label, idx) => {
      insertStep.run(result.lastInsertRowid, idx + 1, label);
    });

    db.prepare('UPDATE users SET impact_points = impact_points + 25 WHERE id = 1').run();
    const [created] = hydrateReports(db, 'WHERE id = ?', [result.lastInsertRowid]);
    return res.status(201).json({ report: created });
  });

  app.patch('/api/reports/:id/steps/:stepId', (req, res) => {
    const reportId = Number(req.params.id);
    const stepId = Number(req.params.stepId);
    const step = db
      .prepare('SELECT * FROM action_steps WHERE id = ? AND report_id = ?')
      .get(stepId, reportId);

    if (!step) {
      return res.status(404).json({ error: 'Action step not found.' });
    }

    const nextCompleted = step.completed ? 0 : 1;
    db.prepare('UPDATE action_steps SET completed = ? WHERE id = ?').run(nextCompleted, stepId);

    const remaining = db
      .prepare('SELECT COUNT(*) AS count FROM action_steps WHERE report_id = ? AND completed = 0')
      .get(reportId).count;

    const nextStatus = remaining === 0 ? 'resolved' : 'active';
    db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(nextStatus, reportId);

    if (nextCompleted === 1) {
      db.prepare('UPDATE users SET impact_points = impact_points + 10 WHERE id = 1').run();
    }

    const [updated] = hydrateReports(db, 'WHERE id = ?', [reportId]);
    return res.json({ report: updated });
  });

  app.post('/api/reports/:id/verify', (req, res) => {
    const reportId = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM reports WHERE id = ?').get(reportId);
    if (!existing) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    db.prepare('UPDATE reports SET verifications = verifications + 1 WHERE id = ?').run(reportId);
    db.prepare('UPDATE users SET impact_points = impact_points + 5 WHERE id = 1').run();
    const [updated] = hydrateReports(db, 'WHERE id = ?', [reportId]);
    return res.json({ report: updated });
  });

  app.post('/api/ai/coach', async (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'Message is required.' });
    }
    const reports = hydrateReports(db);
    const reply = await generateCopilotReply(message, reports);
    return res.json({ reply });
  });

  return { app, db };
}
