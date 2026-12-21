import type {
  ChatMessage,
  Institute,
  IntentScore,
  Lead,
  LeadMode
} from '../../src/types/domain.js';

export interface CounselorDecision {
  reply: string;
  studentName?: string;
  courseInterest?: string;
  mode?: LeadMode;
  intentScore: IntentScore;
  selectedSlot?: string;
  action: 'qualify' | 'offer_slots' | 'book_demo' | 'escalate_owner';
}

function buildSystemPrompt(institute: Institute, lead: Lead): string {
  const courseList = institute.courses
    .map((c) => `- ${c.name} (${c.duration}, Fee: ${c.fee}, Next Batch: ${c.nextBatch})`)
    .join('\n');

  return [
    `You are an expert, friendly admission counselor for "${institute.name}" (${institute.category}) in ${institute.city}.`,
    `Address: ${institute.address || institute.city}. Fee range: ${institute.feeRange}.`,
    `Language style: ${institute.languageStyle === 'hinglish' ? 'Natural Indian Hinglish (mix of clear English and conversational Hindi words like "aap", "batch", "bilkul", "sir/ji")' : 'Clear, warm English'}.`,
    `Available courses:\n${courseList}`,
    `Available demo class slots: ${institute.demoSlots.join(', ')}`,
    `Current lead profile: name="${lead.studentName}", course="${lead.courseInterest}", mode="${lead.mode}", stage="${lead.stage}".`,
    `Your goals in order:`,
    `1. Answer the student's question accurately in 2-4 crisp sentences (like WhatsApp, never an essay).`,
    `2. Identify their target course and preferred mode (online/offline).`,
    `3. Proactively offer 2 specific demo slots from the available list and ask them to pick one.`,
    `4. If they confirm or pick a slot (e.g. "tomorrow 4:30", "Saturday", "book kar do"), set action="book_demo" and selectedSlot to the exact matching slot string.`,
    `Return ONLY valid JSON with keys: reply, studentName, courseInterest, mode ("online"|"offline"|"hybrid"|"unknown"), intentScore ("hot"|"warm"|"cold"), selectedSlot, action ("qualify"|"offer_slots"|"book_demo"|"escalate_owner").`
  ].join('\n\n');
}

function parseDecisionJson(raw: string): CounselorDecision | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Partial<CounselorDecision>;
    if (!parsed.reply) return null;
    return {
      reply: parsed.reply,
      studentName: parsed.studentName,
      courseInterest: parsed.courseInterest,
      mode: parsed.mode,
      intentScore: parsed.intentScore ?? 'warm',
      selectedSlot: parsed.selectedSlot,
      action: parsed.action ?? 'qualify'
    };
  } catch {
    return null;
  }
}

async function callGemini(prompt: string, historyText: string, message: string): Promise<CounselorDecision | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${prompt}\n\nRecent conversation:\n${historyText}\n\nLatest student message: "${message}"`
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? parseDecisionJson(text) : null;
}

async function callOpenAI(prompt: string, historyText: string, message: string): Promise<CounselorDecision | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: `Recent conversation:\n${historyText}\n\nLatest student message: "${message}"` }
      ]
    })
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  return text ? parseDecisionJson(text) : null;
}

function detectCourse(message: string, institute: Institute): string | undefined {
  const lower = message.toLowerCase();
  for (const course of institute.courses) {
    const words = course.name
      .toLowerCase()
      .split(/[\s+/()–-]+/)
      .filter((w) => w.length >= 3);
    if (words.some((w) => lower.includes(w))) {
      return course.name;
    }
  }
  return undefined;
}

function detectSlot(message: string, slots: string[]): string | undefined {
  const lower = message.toLowerCase();
  for (const slot of slots) {
    const tokens = slot.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    const hits = tokens.filter((t) => lower.includes(t)).length;
    if (hits >= 2 || lower.includes(slot.toLowerCase())) {
      return slot;
    }
  }
  if (/(book|confirm|fix|lock|done|kar do|kardo)/i.test(lower) && /(demo|slot|class|trial)/i.test(lower)) {
    return slots[0];
  }
  if (/1\b/.test(lower) && slots[0]) return slots[0];
  if (/2\b/.test(lower) && slots[1]) return slots[1];
  return undefined;
}

function detectName(message: string): string | undefined {
  const match = message.match(/(?:my name is|i am|i'm|mera naam|naam)\s+([a-zA-Z]{2,20}(?:\s+[a-zA-Z]{2,20})?)/i);
  return match?.[1]?.trim();
}

export function deterministicCounselor(
  institute: Institute,
  lead: Lead,
  message: string
): CounselorDecision {
  const lower = message.toLowerCase();
  const detectedCourse = detectCourse(message, institute) || lead.courseInterest || institute.courses[0]?.name;
  const matchedCourse = institute.courses.find((c) => c.name === detectedCourse) ?? institute.courses[0];
  const detectedSlot = detectSlot(message, institute.demoSlots);
  const detectedName = detectName(message);

  let mode: LeadMode = lead.mode;
  if (lower.includes('online')) mode = 'online';
  else if (lower.includes('offline') || lower.includes('center') || lower.includes('centre')) mode = 'offline';
  else if (lower.includes('hybrid')) mode = 'hybrid';

  if (/(refund|complaint|angry|director|owner|call me|baat karni)/i.test(lower)) {
    return {
      reply: `Bilkul! Maine aapki request ${institute.ownerName} (${institute.name}) ko priority alert par bhej di hai. Woh aapko 10 minutes me call karenge.`,
      studentName: detectedName,
      courseInterest: detectedCourse,
      mode,
      intentScore: 'hot',
      action: 'escalate_owner'
    };
  }

  if (detectedSlot) {
    const slotNote = institute.address ? `at ${institute.address}` : `in ${institute.city}`;
    return {
      reply: `Perfect${detectedName ? ` ${detectedName}` : ''}! Aapki free demo class for **${matchedCourse?.name ?? 'the batch'}** (${mode === 'unknown' ? 'offline' : mode}) **${detectedSlot}** ko confirm ho gayi hai ${slotNote}. Hum aapko 2 ghante pehle WhatsApp reminder bhi bhej denge!`,
      studentName: detectedName,
      courseInterest: matchedCourse?.name,
      mode: mode === 'unknown' ? 'offline' : mode,
      intentScore: 'hot',
      selectedSlot: detectedSlot,
      action: 'book_demo'
    };
  }

  const asksFeeOrBatch = /(fee|fees|kitna|kitni|cost|price|batch|timing|time|kab|start|demo|details)/i.test(lower);
  const slot1 = institute.demoSlots[0] ?? 'Tomorrow 11:00 AM';
  const slot2 = institute.demoSlots[1] ?? 'Tomorrow 4:30 PM';

  if (asksFeeOrBatch && matchedCourse) {
    return {
      reply: `Namaste! ${institute.name} me **${matchedCourse.name}** (${matchedCourse.duration}) ki fee **${matchedCourse.fee}** hai aur naya batch **${matchedCourse.nextBatch}** se start ho raha hai. Aap pehle 1 free demo class attend kar sakte hain — kaunsa slot best rahega: **1) ${slot1}** ya **2) ${slot2}**?`,
      studentName: detectedName,
      courseInterest: matchedCourse.name,
      mode,
      intentScore: 'hot',
      action: 'offer_slots'
    };
  }

  const courseOptions = institute.courses.map((c) => c.name).slice(0, 3).join(', ');
  return {
    reply: `Namaste! Welcome to **${institute.name}** (${institute.city}). Humare top batches hain: ${courseOptions}. Aap kis course me interested hain aur online/offline me se kaunsa mode prefer karenge? Chahen toh main aapki free demo class **${slot1}** par book kar du?`,
    studentName: detectedName,
    courseInterest: detectedCourse,
    mode,
    intentScore: 'warm',
    action: 'qualify'
  };
}

export async function runAdmissionCounselor(
  institute: Institute,
  lead: Lead,
  history: ChatMessage[],
  message: string
): Promise<CounselorDecision> {
  const prompt = buildSystemPrompt(institute, lead);
  const historyText = history
    .slice(-8)
    .map((m) => `${m.role === 'student' ? 'Student' : 'Counselor'}: ${m.content}`)
    .join('\n');

  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  try {
    const llmResult =
      provider === 'openai'
        ? await callOpenAI(prompt, historyText, message)
        : await callGemini(prompt, historyText, message);
    if (llmResult) return llmResult;
  } catch {
    // Fall back cleanly if API fails or times out
  }

  return deterministicCounselor(institute, lead, message);
}
