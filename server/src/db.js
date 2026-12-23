import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Initialize SQLite database schema and seed demo impact reports when empty.
 */
export function createDatabase(dbPath = resolve(process.cwd(), 'data', 'nemo.db')) {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL DEFAULT 'Mathura, India',
      impact_points INTEGER NOT NULL DEFAULT 120,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      ai_summary TEXT NOT NULL,
      volunteers_needed INTEGER NOT NULL DEFAULT 3,
      verifications INTEGER NOT NULL DEFAULT 1,
      author_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS action_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      step_order INTEGER NOT NULL,
      label TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    db.prepare(
      'INSERT INTO users (name, email, city, impact_points) VALUES (?, ?, ?, ?)'
    ).run('Rishikant Chaturvedi', 'rishikantorg99@gmail.com', 'Mathura, India', 180);
  }

  const reportCount = db.prepare('SELECT COUNT(*) AS count FROM reports').get().count;
  if (reportCount === 0) {
    seedInitialReports(db);
  }

  return db;
}

function seedInitialReports(db) {
  const seeds = [
    {
      title: 'Broken Streetlights Near Campus Junction',
      category: 'Safety',
      location: 'Farah Main Road, Mathura',
      description:
        'Four consecutive LED streetlights near the student bus stop have been out for five days, creating evening visibility hazards for commuters.',
      priority: 'High',
      status: 'active',
      ai_summary:
        'High-priority safety cluster near student transit. Escalate pole IDs to municipal ward desk and deploy temporary solar path markers.',
      volunteers_needed: 4,
      verifications: 14,
      author_name: 'Rishikant Chaturvedi',
      steps: [
        { label: 'Log exact GPS coordinates & pole numbers after dusk', completed: 1 },
        { label: 'Submit batch maintenance ticket to local Nagar Nigam portal', completed: 1 },
        { label: 'Verify restored illumination after 48-hour SLA window', completed: 0 },
      ],
    },
    {
      title: 'Weekend Digital Literacy Clinic for School Kids',
      category: 'Education',
      location: 'Community Hall, Block B',
      description:
        'Organizing a 2-hour Saturday hands-on workshop teaching Class 6–9 students safe internet use, basic spreadsheets, and AI study prompts.',
      priority: 'Medium',
      status: 'active',
      ai_summary:
        'Structured peer mentorship drive. Needs 3 laptop stations, printable Hindi/English prompt sheets, and attendance check-in.',
      volunteers_needed: 5,
      verifications: 9,
      author_name: 'Ananya Verma',
      steps: [
        { label: 'Prepare 5 beginner practice worksheets & offline demo files', completed: 1 },
        { label: 'Confirm 3 shared laptops & projector setup with hall coordinator', completed: 0 },
        { label: 'Collect post-session feedback from 15 participating students', completed: 0 },
      ],
    },
    {
      title: 'Water Cooler Filter & Leak Check at Hostel Wing',
      category: 'Clean Water',
      location: 'North Academic Block',
      description:
        'Drinking water dispenser pressure dropped sharply and base tray shows minor seepage requiring TDS verification and cartridge swap.',
      priority: 'High',
      status: 'resolved',
      ai_summary:
        'Immediate sanitation maintenance completed via facility work order and verified TDS meter reading under 120 ppm.',
      volunteers_needed: 2,
      verifications: 19,
      author_name: 'Karan Mehta',
      steps: [
        { label: 'Test water TDS & shut off leaking intake valve', completed: 1 },
        { label: 'Replace sediment cartridge with maintenance staff', completed: 1 },
        { label: 'Publish verified clean-water log to student channel', completed: 1 },
      ],
    },
  ];

  const insertReport = db.prepare(`
    INSERT INTO reports (
      title, category, location, description, priority, status,
      ai_summary, volunteers_needed, verifications, author_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertStep = db.prepare(
    'INSERT INTO action_steps (report_id, step_order, label, completed) VALUES (?, ?, ?, ?)'
  );

  for (const item of seeds) {
    const res = insertReport.run(
      item.title,
      item.category,
      item.location,
      item.description,
      item.priority,
      item.status,
      item.ai_summary,
      item.volunteers_needed,
      item.verifications,
      item.author_name
    );
    item.steps.forEach((step, idx) => {
      insertStep.run(res.lastInsertRowid, idx + 1, step.label, step.completed);
    });
  }
}
