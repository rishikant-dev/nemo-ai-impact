const DEFAULT_API_BASE = 'http://127.0.0.1:5055';

const FALLBACK_REPORTS = [
  {
    id: 1,
    title: 'Broken Streetlights Near Campus Junction',
    category: 'Safety',
    location: 'Farah Main Road, Mathura',
    description:
      'Four consecutive LED streetlights near the student bus stop have been out for five days, creating evening visibility hazards.',
    priority: 'High',
    status: 'active',
    ai_summary:
      'High-priority safety cluster near student transit. Escalate pole IDs to municipal ward desk and deploy temporary solar markers.',
    volunteers_needed: 4,
    verifications: 14,
    author_name: 'Rishikant Chaturvedi',
    progress: 67,
    steps: [
      { id: 101, order: 1, label: 'Log exact GPS coordinates & pole numbers after dusk', completed: true },
      { id: 102, order: 2, label: 'Submit batch maintenance ticket to Nagar Nigam portal', completed: true },
      { id: 103, order: 3, label: 'Verify restored illumination after 48-hour SLA window', completed: false },
    ],
  },
  {
    id: 2,
    title: 'Weekend Digital Literacy Clinic for School Kids',
    category: 'Education',
    location: 'Community Hall, Block B',
    description:
      '2-hour Saturday hands-on workshop teaching Class 6–9 students safe internet usage, spreadsheets, and AI study prompts.',
    priority: 'Medium',
    status: 'active',
    ai_summary:
      'Structured peer mentorship drive. Needs 3 shared laptops, printable worksheets, and student check-in tracking.',
    volunteers_needed: 5,
    verifications: 9,
    author_name: 'Ananya Verma',
    progress: 33,
    steps: [
      { id: 201, order: 1, label: 'Prepare 5 beginner practice worksheets & offline demo files', completed: true },
      { id: 202, order: 2, label: 'Confirm 3 shared laptops & projector setup with coordinator', completed: false },
      { id: 203, order: 3, label: 'Collect post-session feedback from 15 participating students', completed: false },
    ],
  },
  {
    id: 3,
    title: 'Water Cooler Filter & Leak Check at Hostel Wing',
    category: 'Clean Water',
    location: 'North Academic Block',
    description:
      'Drinking water dispenser pressure dropped sharply and base tray showed seepage requiring TDS verification and cartridge swap.',
    priority: 'High',
    status: 'resolved',
    ai_summary:
      'Immediate sanitation maintenance completed via facility work order and verified TDS reading under 120 ppm.',
    volunteers_needed: 2,
    verifications: 19,
    author_name: 'Karan Mehta',
    progress: 100,
    steps: [
      { id: 301, order: 1, label: 'Test water TDS & shut off leaking intake valve', completed: true },
      { id: 302, order: 2, label: 'Replace sediment cartridge with maintenance staff', completed: true },
      { id: 303, order: 3, label: 'Publish verified clean-water log to student channel', completed: true },
    ],
  },
];

let localReports = JSON.parse(JSON.stringify(FALLBACK_REPORTS));
let nextLocalId = 10;

async function fetchJson(url, options = {}, timeoutMs = 3500) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

export function getDefaultApiUrl() {
  return DEFAULT_API_BASE;
}

export async function loadReports(apiBase, category = 'All', query = '') {
  try {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (query.trim()) params.set('q', query.trim());
    const data = await fetchJson(`${apiBase}/api/reports?${params.toString()}`);
    return { ...data, mode: 'online' };
  } catch {
    let items = [...localReports];
    if (category && category !== 'All') {
      items = items.filter((r) => r.category === category);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      items = items.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
      );
    }
    return {
      reports: items,
      stats: {
        total: localReports.length,
        resolved: localReports.filter((r) => r.status === 'resolved').length,
        active: localReports.filter((r) => r.status !== 'resolved').length,
        verifications: localReports.reduce((s, r) => s + r.verifications, 0),
      },
      mode: 'offline-sync',
    };
  }
}

export async function loadProfile(apiBase) {
  try {
    const data = await fetchJson(`${apiBase}/api/profile`);
    return { user: data.user, mode: 'online' };
  } catch {
    return {
      user: {
        name: 'Rishikant Chaturvedi',
        email: 'rishikantorg99@gmail.com',
        city: 'Mathura, India',
        impact_points: 180,
      },
      mode: 'offline-sync',
    };
  }
}

export async function submitReport(apiBase, payload) {
  try {
    const data = await fetchJson(`${apiBase}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { report: data.report, mode: 'online' };
  } catch {
    const id = nextLocalId++;
    const created = {
      id,
      title: payload.title,
      category: payload.category,
      location: payload.location,
      description: payload.description,
      priority: /urgent|leak|broken|unsafe|danger/i.test(payload.title + payload.description)
        ? 'High'
        : 'Medium',
      status: 'active',
      ai_summary: `AI Action Plan generated for "${payload.title}" at ${payload.location}. Rally 4 local volunteers across 3 milestones.`,
      volunteers_needed: 4,
      verifications: 1,
      author_name: payload.author_name || 'Rishikant Chaturvedi',
      progress: 0,
      steps: [
        { id: id * 100 + 1, order: 1, label: `Verify on-site conditions & photos at ${payload.location}`, completed: false },
        { id: id * 100 + 2, order: 2, label: 'Assign local coordinator & escalate to action desk', completed: false },
        { id: id * 100 + 3, order: 3, label: 'Confirm fix & publish community resolution proof', completed: false },
      ],
    };
    localReports = [created, ...localReports];
    return { report: created, mode: 'offline-sync' };
  }
}

export async function toggleReportStep(apiBase, reportId, stepId) {
  try {
    const data = await fetchJson(`${apiBase}/api/reports/${reportId}/steps/${stepId}`, {
      method: 'PATCH',
    });
    return { report: data.report, mode: 'online' };
  } catch {
    localReports = localReports.map((r) => {
      if (r.id !== reportId) return r;
      const steps = r.steps.map((s) =>
        s.id === stepId ? { ...s, completed: !s.completed } : s
      );
      const done = steps.filter((s) => s.completed).length;
      const progress = Math.round((done / steps.length) * 100);
      return {
        ...r,
        steps,
        progress,
        status: done === steps.length ? 'resolved' : 'active',
      };
    });
    return { report: localReports.find((r) => r.id === reportId), mode: 'offline-sync' };
  }
}

export async function verifyReport(apiBase, reportId) {
  try {
    const data = await fetchJson(`${apiBase}/api/reports/${reportId}/verify`, {
      method: 'POST',
    });
    return { report: data.report, mode: 'online' };
  } catch {
    localReports = localReports.map((r) =>
      r.id === reportId ? { ...r, verifications: r.verifications + 1 } : r
    );
    return { report: localReports.find((r) => r.id === reportId), mode: 'offline-sync' };
  }
}

export async function askNemoCopilot(apiBase, message) {
  try {
    const data = await fetchJson(`${apiBase}/api/ai/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    return { reply: data.reply, mode: 'online' };
  } catch {
    return {
      reply: [
        'NemoAI Action Plan:',
        '1. Log the location, urgency, and category in the Report + AI tab.',
        '2. Follow the 3 auto-generated checklist steps with local volunteers.',
        '3. Mark milestones done to update community impact live.',
      ].join('\n'),
      mode: 'offline-sync',
    };
  }
}
