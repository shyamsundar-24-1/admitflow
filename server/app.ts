import type { IncomingMessage, ServerResponse } from 'node:http';
import type { CourseItem, Institute, OutreachProspect } from '../src/types/domain.js';
import {
  dispatchWebhookEvent,
  handleInboundInquiry,
  processSmartReview,
  runDueAutomations
} from './services/automation.js';
import {
  buildOutreachScripts,
  createPersonalizedProspectDemo,
  slugify
} from './services/outreach.js';
import { store } from './store.js';

export interface ApiResult {
  status: number;
  body: unknown;
  textPlain?: string;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, any>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, any>;
}

export async function handleApiRequest(
  method: string,
  pathname: string,
  query: URLSearchParams,
  body: Record<string, any>,
  origin: string
): Promise<ApiResult> {
  if (method === 'GET' && pathname === '/api/health') {
    return {
      status: 200,
      body: {
        ok: true,
        storageMode: store.mode,
        llmConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
        n8nConfigured: Boolean(process.env.N8N_WEBHOOK_URL),
        whatsappConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
      }
    };
  }

  if (method === 'GET' && pathname === '/api/institutes') {
    const institutes = await store.listInstitutes();
    return { status: 200, body: { institutes } };
  }

  if (method === 'POST' && pathname === '/api/institutes') {
    const name = String(body.name || '').trim();
    if (!name) return { status: 400, body: { error: 'Institute name is required' } };

    const slug = slugify(String(body.slug || name));
    const courses: CourseItem[] = Array.isArray(body.courses) && body.courses.length > 0
      ? body.courses
      : [
          {
            name: String(body.primaryCourse || 'Main Target Batch'),
            duration: '6 Months',
            fee: String(body.primaryFee || '₹25,000'),
            nextBatch: 'Monday 10:00 AM'
          }
        ];

    const institute: Institute = {
      id: crypto.randomUUID(),
      slug,
      name,
      city: String(body.city || 'Indore'),
      category: String(body.category || 'Coaching Institute'),
      ownerName: String(body.ownerName || 'Director'),
      ownerPhone: String(body.ownerPhone || '+919800000000'),
      courses,
      demoSlots: Array.isArray(body.demoSlots) && body.demoSlots.length > 0
        ? body.demoSlots
        : ['Tomorrow 11:00 AM', 'Tomorrow 4:30 PM', 'Saturday 10:30 AM'],
      feeRange: String(body.feeRange || courses[0].fee),
      avgCourseFee: Number(body.avgCourseFee || 25000),
      monthlyRetainer: Number(body.monthlyRetainer || 5000),
      googleReviewUrl: String(body.googleReviewUrl || ''),
      address: String(body.address || ''),
      languageStyle: body.languageStyle === 'english' ? 'english' : 'hinglish',
      status: body.status === 'active' ? 'active' : 'trial',
      createdAt: new Date().toISOString()
    };

    const saved = await store.upsertInstitute(institute);
    await dispatchWebhookEvent('institute.onboarded', { institute: saved });
    return { status: 201, body: { institute: saved, demoUrl: `/demo/${saved.slug}` } };
  }

  const instSlugMatch = pathname.match(/^\/api\/institutes\/([^/]+)$/);
  if (method === 'GET' && instSlugMatch) {
    const institute = await store.getInstituteBySlug(decodeURIComponent(instSlugMatch[1]));
    if (!institute) return { status: 404, body: { error: 'Institute not found' } };
    return { status: 200, body: { institute } };
  }
  if (method === 'DELETE' && instSlugMatch) {
    await store.deleteInstitute(decodeURIComponent(instSlugMatch[1]));
    return { status: 200, body: { deleted: true } };
  }

  const dashMatch = pathname.match(/^\/api\/dashboard\/([^/]+)$/);
  if (method === 'GET' && dashMatch) {
    const slugOrId = decodeURIComponent(dashMatch[1]);
    const bySlug = await store.getInstituteBySlug(slugOrId);
    const id = bySlug ? bySlug.id : slugOrId;
    const data = await store.getDashboardData(id);
    if (!data.institute) return { status: 404, body: { error: 'Institute not found' } };

    const totalLeads = data.leads.length;
    const bookedCount = data.bookings.length;
    const sentAutomations = data.jobs.filter((j) => j.status === 'sent').length;
    const pendingAutomations = data.jobs.filter((j) => j.status === 'pending').length;
    const estimatedPipelineValue = bookedCount * data.institute.avgCourseFee;

    return {
      status: 200,
      body: {
        ...data,
        metrics: {
          totalLeads,
          bookedCount,
          conversionRate: totalLeads ? Math.round((bookedCount / totalLeads) * 100) : 0,
          sentAutomations,
          pendingAutomations,
          estimatedPipelineValue
        }
      }
    };
  }

  if (method === 'POST' && pathname === '/api/chat') {
    const instituteSlug = String(body.instituteSlug || '').trim();
    const phone = String(body.phone || '+919999999999').trim();
    const message = String(body.message || '').trim();
    if (!instituteSlug || !message) {
      return { status: 400, body: { error: 'instituteSlug and message are required' } };
    }

    const result = await handleInboundInquiry({
      instituteSlug,
      phone,
      studentName: body.studentName ? String(body.studentName) : undefined,
      message,
      channel: String(body.channel || 'web_demo'),
      source: String(body.source || 'web_demo')
    });

    return { status: 200, body: result };
  }

  if (method === 'POST' && pathname === '/api/webhooks/lead') {
    const instituteSlug = String(body.instituteSlug || '').trim();
    const phone = String(body.phone || '').trim();
    const message = String(
      body.message || `Hi, I inquired on ${body.source || 'website'} about ${body.course || 'courses'}.`
    ).trim();

    if (!instituteSlug || !phone) {
      return { status: 400, body: { error: 'instituteSlug and phone are required' } };
    }

    const result = await handleInboundInquiry({
      instituteSlug,
      phone,
      studentName: body.studentName ? String(body.studentName) : undefined,
      message,
      channel: 'webhook',
      source: String(body.source || 'external_form')
    });

    return { status: 200, body: result };
  }

  if (pathname === '/api/webhooks/whatsapp') {
    if (method === 'GET') {
      const mode = query.get('hub.mode');
      const token = query.get('hub.verify_token');
      const challenge = query.get('hub.challenge') || '';
      if (mode === 'subscribe' && token === (process.env.WHATSAPP_VERIFY_TOKEN || 'admitflow_verify_2026')) {
        return { status: 200, body: challenge, textPlain: challenge };
      }
      return { status: 403, body: { error: 'Invalid verify token' } };
    }

    if (method === 'POST') {
      const entry = body.entry?.[0]?.changes?.[0]?.value;
      const incoming = entry?.messages?.[0];
      const contactName = entry?.contacts?.[0]?.profile?.name;
      const instituteSlug = query.get('institute') || String(body.instituteSlug || 'apex-jee-indore');

      if (!incoming?.text?.body || !incoming?.from) {
        return { status: 200, body: { ignored: true } };
      }

      const result = await handleInboundInquiry({
        instituteSlug,
        phone: `+${String(incoming.from).replace(/^\+/, '')}`,
        studentName: contactName,
        message: String(incoming.text.body),
        channel: 'whatsapp_cloud',
        source: 'whatsapp_inbound'
      });
      return { status: 200, body: { ok: true, leadId: result.lead.id } };
    }
  }

  if (method === 'POST' && pathname === '/api/review') {
    const bookingId = String(body.bookingId || '').trim();
    const rating = Number(body.rating);
    if (!bookingId || Number.isNaN(rating) || rating < 1 || rating > 5) {
      return { status: 400, body: { error: 'bookingId and rating (1-5) are required' } };
    }
    const result = await processSmartReview({
      bookingId,
      rating,
      feedback: body.feedback ? String(body.feedback) : ''
    });
    return { status: 200, body: result };
  }

  if ((method === 'POST' || method === 'GET') && pathname === '/api/cron/run') {
    const secret = process.env.CRON_SECRET;
    if (secret && query.get('secret') !== secret && body.secret !== secret) {
      return { status: 401, body: { error: 'Unauthorized' } };
    }
    const forceAll = query.get('force') === 'true' || Boolean(body.forceAll);
    const result = await runDueAutomations(forceAll);
    return { status: 200, body: result };
  }

  if (method === 'GET' && pathname === '/api/outreach') {
    const prospects = await store.listOutreachProspects();
    const enriched = prospects.map((p) => ({
      ...p,
      scripts: buildOutreachScripts(p, origin)
    }));
    return { status: 200, body: { prospects: enriched } };
  }

  if (method === 'POST' && pathname === '/api/outreach') {
    const instituteName = String(body.instituteName || '').trim();
    if (!instituteName) {
      return { status: 400, body: { error: 'instituteName is required' } };
    }
    const { prospect } = await createPersonalizedProspectDemo({
      instituteName,
      city: body.city ? String(body.city) : undefined,
      category: body.category ? String(body.category) : undefined,
      contactName: body.contactName ? String(body.contactName) : undefined,
      phone: body.phone ? String(body.phone) : undefined,
      googleRating: body.googleRating ? Number(body.googleRating) : undefined,
      reviewCount: body.reviewCount ? Number(body.reviewCount) : undefined,
      courses: Array.isArray(body.courses) ? body.courses : undefined,
      address: body.address ? String(body.address) : undefined
    });
    return {
      status: 201,
      body: {
        prospect: {
          ...prospect,
          scripts: buildOutreachScripts(prospect, origin)
        }
      }
    };
  }

  const outreachStageMatch = pathname.match(/^\/api\/outreach\/([^/]+)\/stage$/);
  if (method === 'PATCH' && outreachStageMatch) {
    const stage = String(body.stage || '') as OutreachProspect['stage'];
    const updated = await store.updateOutreachStage(decodeURIComponent(outreachStageMatch[1]), stage);
    return {
      status: 200,
      body: { prospect: { ...updated, scripts: buildOutreachScripts(updated, origin) } }
    };
  }

  const outreachDeleteMatch = pathname.match(/^\/api\/outreach\/([^/]+)$/);
  if (method === 'DELETE' && outreachDeleteMatch) {
    await store.deleteOutreachProspect(decodeURIComponent(outreachDeleteMatch[1]));
    return { status: 200, body: { deleted: true } };
  }

  return { status: 404, body: { error: `Not found: ${method} ${pathname}` } };
}

export async function handleNodeHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host || 'localhost:3000';
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const origin = `${protocol}://${host}`;
  const url = new URL(req.url || '/', origin);

  try {
    const body = req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT'
      ? await readJsonBody(req)
      : {};
    const result = await handleApiRequest(
      req.method || 'GET',
      url.pathname,
      url.searchParams,
      body,
      origin
    );
    if (result.textPlain !== undefined) {
      res.writeHead(result.status, { 'Content-Type': 'text/plain' });
      res.end(result.textPlain);
      return;
    }
    res.writeHead(result.status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result.body));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: message }));
  }
}
