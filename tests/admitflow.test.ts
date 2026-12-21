import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { handleApiRequest } from '../server/app.js';

let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'admitflow-test-'));
  process.env.ADMITFLOW_DB_PATH = join(tempDir, 'db.json');
  delete process.env.TURSO_DATABASE_URL;
  delete process.env.TURSO_AUTH_TOKEN;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
});

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('AdmitFlow AI end-to-end automation', () => {
  it('qualifies a Hinglish student inquiry, books a demo slot, and routes reviews', async () => {
    // 1. Student asks about fees in Hinglish
    const qRes = await handleApiRequest(
      'POST',
      '/api/chat',
      new URLSearchParams(),
      {
        instituteSlug: 'apex-jee-indore',
        phone: '+919800112233',
        studentName: 'Rohan',
        message: 'Sir JEE dropper batch ki fees kitni hai offline me?'
      },
      'http://localhost:3000'
    );
    expect(qRes.status).toBe(200);
    const qBody = qRes.body as any;
    expect(qBody.reply).toContain('48,000');
    expect(qBody.lead.mode).toBe('offline');
    expect(qBody.lead.stage).toBe('qualifying');

    // 2. Student picks a slot -> books demo + cancels pending unbooked follow-ups
    const bRes = await handleApiRequest(
      'POST',
      '/api/chat',
      new URLSearchParams(),
      {
        instituteSlug: 'apex-jee-indore',
        phone: '+919800112233',
        message: 'Tomorrow 4:30 PM book kar do'
      },
      'http://localhost:3000'
    );
    expect(bRes.status).toBe(200);
    const bBody = bRes.body as any;
    expect(bBody.decisionAction).toBe('book_demo');
    expect(bBody.booking.slotLabel).toBe('Tomorrow 4:30 PM');

    // 3. Smart Review Router: 5 stars -> Google review link; 2 stars -> private escalation
    const goodReview = await handleApiRequest(
      'POST',
      '/api/review',
      new URLSearchParams(),
      { bookingId: bBody.booking.id, rating: 5 },
      'http://localhost:3000'
    );
    expect((goodReview.body as any).route).toBe('google_review');

    const badReview = await handleApiRequest(
      'POST',
      '/api/review',
      new URLSearchParams(),
      { bookingId: bBody.booking.id, rating: 2, feedback: 'Room was crowded' },
      'http://localhost:3000'
    );
    expect((badReview.body as any).route).toBe('private_escalation');
  });

  it('generates personalized prospect demo links and runs follow-up cron', async () => {
    const outRes = await handleApiRequest(
      'POST',
      '/api/outreach',
      new URLSearchParams(),
      {
        instituteName: 'Vardhman NEET Classes',
        city: 'Indore',
        phone: '+919826099887',
        googleRating: 4.0
      },
      'https://admitflow.vercel.app'
    );
    expect(outRes.status).toBe(201);
    const outBody = outRes.body as any;
    expect(outBody.prospect.scripts.demoLink).toContain('/demo/vardhman-neet-classes');
    expect(outBody.prospect.scripts.day1WhatsApp).toContain('Vardhman NEET Classes');

    const cronRes = await handleApiRequest(
      'POST',
      '/api/cron/run',
      new URLSearchParams('force=true'),
      {},
      'http://localhost:3000'
    );
    expect(cronRes.status).toBe(200);
    expect((cronRes.body as any).processed).toBeGreaterThan(0);
  });
});
