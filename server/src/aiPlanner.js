const CATEGORY_PLAYBOOKS = {
  'Clean Water': {
    priority: 'High',
    volunteers: 3,
    summaryPrefix: 'Rapid water-safety & utility response protocol',
    steps: (location) => [
      `Document exact tap/pipeline location and baseline TDS check at ${location}`,
      'Notify facility / municipal water desk with timestamped photo evidence',
      'Schedule a 24-hour community follow-up check to verify clean flow',
    ],
  },
  Safety: {
    priority: 'High',
    volunteers: 4,
    summaryPrefix: 'High-visibility civic safety & hazard mitigation plan',
    steps: (location) => [
      `Mark exact hazard perimeter & lighting blindspots around ${location}`,
      'Coordinate ward officer / campus security escalation with incident summary',
      'Confirm physical repair & post safety clearance update for commuters',
    ],
  },
  Education: {
    priority: 'Medium',
    volunteers: 5,
    summaryPrefix: 'Structured peer learning & mentorship sprint',
    steps: (location) => [
      `Confirm venue & shared device checklist at ${location}`,
      'Publish hands-on practice sheets and invite 10–15 local learners',
      'Run 90-minute session and capture learner outcome feedback',
    ],
  },
  Environment: {
    priority: 'Medium',
    volunteers: 6,
    summaryPrefix: 'Neighborhood cleanup & zero-waste mobilization',
    steps: (location) => [
      `Map waste/greening zone and segregate wet vs dry collection points at ${location}`,
      'Rally 5+ local volunteers with gloves, bags & municipal pickup timing',
      'Capture before/after proof and tag ward sanitation team',
    ],
  },
};

/**
 * Generates an actionable impact plan using OpenAI if OPENAI_API_KEY is configured,
 * with a deterministic structured analyzer fallback so demos always work offline/without keys.
 */
export async function generateImpactPlan({ title, category, location, description }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are NemoAI civic impact planner. Return JSON with keys: priority ("High"|"Medium"|"Low"), volunteers_needed (integer 2-12), ai_summary (max 180 chars), and steps (array of 3 concise actionable step strings).',
            },
            {
              role: 'user',
              content: `Title: ${title}\nCategory: ${category}\nLocation: ${location}\nDetails: ${description}`,
            },
          ],
        }),
      });

      if (response.ok) {
        const payload = await response.json();
        const parsed = JSON.parse(payload.choices?.[0]?.message?.content || '{}');
        if (parsed.ai_summary && Array.isArray(parsed.steps) && parsed.steps.length >= 3) {
          return {
            priority: ['High', 'Medium', 'Low'].includes(parsed.priority) ? parsed.priority : 'Medium',
            volunteers_needed: Number(parsed.volunteers_needed) || 4,
            ai_summary: String(parsed.ai_summary).slice(0, 220),
            steps: parsed.steps.slice(0, 3).map((s) => String(s)),
          };
        }
      }
    } catch {
      // Fall back smoothly if external network/API key is unavailable
    }
  }

  const playbook = CATEGORY_PLAYBOOKS[category] || CATEGORY_PLAYBOOKS.Environment;
  const urgentWords = /(urgent|danger|leak|broken|hazard|dark|unsafe|flood|emergency)/i;
  const priority = urgentWords.test(`${title} ${description}`) ? 'High' : playbook.priority;

  return {
    priority,
    volunteers_needed: playbook.volunteers,
    ai_summary: `${playbook.summaryPrefix} for "${title}" at ${location}. Target ${playbook.volunteers} volunteers to close all 3 milestones.`,
    steps: playbook.steps(location),
  };
}

/**
 * Generates contextual civic/hackathon guidance for the in-app Nemo Copilot chat.
 */
export async function generateCopilotReply(prompt, contextReports = []) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are NemoAI Copilot inside a community impact mobile app built for Humanity Founders. Give crisp, practical 3-bullet action plans.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) return text;
      }
    } catch {
      // Fall back cleanly
    }
  }

  const activeCount = contextReports.filter((r) => r.status !== 'resolved').length;
  const lower = prompt.toLowerCase();

  if (lower.includes('water') || lower.includes('clean')) {
    return [
      'Here is a 3-step Clean Water Impact Plan:',
      '1. Capture a baseline photo + location tag in the Report tab so neighbors can verify.',
      '2. Escalate the logged ticket ID to the local ward/campus maintenance lead within 24 hours.',
      '3. Run a 2-minute TDS or leak re-check and mark the final step complete to earn +30 Impact Points.',
    ].join('\n');
  }

  if (lower.includes('volunteer') || lower.includes('team') || lower.includes('event')) {
    return [
      'How to mobilize a local 5-person action squad:',
      '1. Pick one active initiative from Impact Feed and check its open checklist steps.',
      '2. Assign 2 people for on-ground evidence/logistics and 1 coordinator for municipal follow-up.',
      '3. Close steps in real time—every completed milestone updates community verification live.',
    ].join('\n');
  }

  return [
    `NemoAI analyzed your request alongside ${activeCount} active community initiatives:`,
    '• Scope the issue clearly: log exact location, impact category, and 1-sentence urgency in Report + AI.',
    '• Let NemoAI split the work into 3 concrete milestones so volunteers know exactly what to tackle first.',
    '• Verify resolved steps directly in the feed to boost city-wide completion and earn Impact Points.',
  ].join('\n');
}
