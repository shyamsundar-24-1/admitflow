import type {
  AutomationJob,
  DemoBooking,
  Institute,
  JobType,
  Lead
} from '../../src/types/domain.js';
import { runAdmissionCounselor } from '../ai/counselor.js';
import { store } from '../store.js';

export async function dispatchWebhookEvent(
  eventType: string,
  payload: Record<string, unknown>
): Promise<{ delivered: boolean; target?: string }> {
  const n8nUrl = process.env.N8N_WEBHOOK_URL;
  if (!n8nUrl) return { delivered: false };

  try {
    const res = await fetch(n8nUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: eventType,
        timestamp: new Date().toISOString(),
        ...payload
      })
    });
    return { delivered: res.ok, target: 'n8n' };
  } catch {
    return { delivered: false, target: 'n8n' };
  }
}

export async function sendWhatsAppText(toPhone: string, body: string): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return false;

  const cleanPhone = toPhone.replace(/[^\d]/g, '');
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body }
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

function addHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

async function queueUnbookedFollowups(institute: Institute, lead: Lead): Promise<void> {
  const pendingCheck = (await store.getDashboardData(institute.id)).jobs.filter(
    (j) => j.leadId === lead.id && j.status === 'pending'
  );
  if (pendingCheck.length > 0) return;

  const schedule: Array<{ type: JobType; hours: number }> = [
    { type: 'followup_2h', hours: 2 },
    { type: 'followup_day2', hours: 48 },
    { type: 'followup_day5', hours: 120 }
  ];

  for (const item of schedule) {
    await store.queueJob({
      instituteId: institute.id,
      leadId: lead.id,
      jobType: item.type,
      status: 'pending',
      scheduledFor: addHoursIso(item.hours),
      payload: {
        courseInterest: lead.courseInterest || institute.courses[0]?.name || 'Batch Demo'
      }
    });
  }
}

async function queueBookingReminders(
  institute: Institute,
  lead: Lead,
  booking: DemoBooking
): Promise<void> {
  await store.cancelPendingFollowups(lead.id);
  const jobs: Array<{ type: JobType; hours: number }> = [
    { type: 'reminder_24h', hours: 12 },
    { type: 'reminder_2h', hours: 22 },
    { type: 'review_request', hours: 28 }
  ];
  for (const item of jobs) {
    await store.queueJob({
      instituteId: institute.id,
      leadId: lead.id,
      jobType: item.type,
      status: 'pending',
      scheduledFor: addHoursIso(item.hours),
      payload: {
        bookingId: booking.id,
        slotLabel: booking.slotLabel,
        course: booking.course
      }
    });
  }
}

export async function handleInboundInquiry(params: {
  instituteSlug: string;
  phone: string;
  studentName?: string;
  message: string;
  channel?: string;
  source?: string;
}): Promise<{
  institute: Institute;
  lead: Lead;
  reply: string;
  booking?: DemoBooking;
  decisionAction: string;
}> {
  const institute = await store.getInstituteBySlug(params.instituteSlug);
  if (!institute) {
    throw new Error(`Institute not found: ${params.instituteSlug}`);
  }

  const nowIso = new Date().toISOString();
  const lead = await store.findOrCreateLead(institute.id, params.phone, {
    studentName: params.studentName?.trim() || 'Student',
    source: params.source || 'web_demo',
    courseInterest: '',
    mode: 'unknown',
    intentScore: 'warm',
    stage: 'new',
    preferredSlot: '',
    notes: '',
    lastInboundAt: nowIso
  });

  await store.addMessage({
    instituteId: institute.id,
    leadId: lead.id,
    role: 'student',
    channel: params.channel || 'whatsapp',
    content: params.message
  });

  const history = await store.listMessages(lead.id);
  const decision = await runAdmissionCounselor(institute, lead, history, params.message);

  const nextStage =
    decision.action === 'book_demo'
      ? 'booked'
      : lead.stage === 'booked'
        ? 'booked'
        : 'qualifying';

  const updatedLead = await store.updateLead(lead.id, {
    studentName: decision.studentName || params.studentName || lead.studentName,
    courseInterest: decision.courseInterest || lead.courseInterest,
    mode: decision.mode || lead.mode,
    intentScore: decision.intentScore,
    stage: nextStage,
    preferredSlot: decision.selectedSlot || lead.preferredSlot,
    lastInboundAt: nowIso
  });

  await store.addMessage({
    instituteId: institute.id,
    leadId: updatedLead.id,
    role: 'assistant',
    channel: params.channel || 'whatsapp',
    content: decision.reply,
    metadata: { action: decision.action, intentScore: decision.intentScore }
  });

  let booking: DemoBooking | undefined;
  if (decision.action === 'book_demo' && decision.selectedSlot) {
    booking = await store.createBooking({
      instituteId: institute.id,
      leadId: updatedLead.id,
      studentName: updatedLead.studentName,
      phone: updatedLead.phone,
      course: updatedLead.courseInterest || institute.courses[0]?.name || 'Demo Class',
      slotLabel: decision.selectedSlot,
      mode: updatedLead.mode === 'unknown' ? 'offline' : updatedLead.mode,
      status: 'confirmed'
    });
    await queueBookingReminders(institute, updatedLead, booking);
    await dispatchWebhookEvent('demo.booked', {
      instituteId: institute.id,
      instituteName: institute.name,
      lead: updatedLead,
      booking
    });
  } else if (updatedLead.stage !== 'booked') {
    await queueUnbookedFollowups(institute, updatedLead);
    await dispatchWebhookEvent('lead.qualified', {
      instituteId: institute.id,
      instituteName: institute.name,
      lead: updatedLead,
      action: decision.action
    });
  }

  if (decision.action === 'escalate_owner') {
    await dispatchWebhookEvent('escalation.alert', {
      instituteId: institute.id,
      ownerPhone: institute.ownerPhone,
      lead: updatedLead,
      message: params.message
    });
  }

  if (params.channel === 'whatsapp_cloud') {
    await sendWhatsAppText(params.phone, decision.reply);
  }

  return {
    institute,
    lead: updatedLead,
    reply: decision.reply,
    booking,
    decisionAction: decision.action
  };
}

function renderJobMessage(job: AutomationJob, institute: Institute, lead: Lead): string {
  const course = String(job.payload.courseInterest || job.payload.course || institute.courses[0]?.name || 'our upcoming batch');
  const slot = String(job.payload.slotLabel || lead.preferredSlot || institute.demoSlots[0]);

  switch (job.jobType) {
    case 'followup_2h':
      return `Hi ${lead.studentName}! ${institute.name} se quick reminder — aapne **${course}** ke bare me pucha tha. Kya main aapke liye **${slot}** par 1 free demo class reserve kar du?`;
    case 'followup_day2':
      return `Namaste ${lead.studentName}, ${institute.name} ka naya ${course} batch jaldi fill ho raha hai. Sirf 4 demo seats bachi hain — reply "BOOK" karein free trial seat lock karne ke liye.`;
    case 'followup_day5':
      return `Last check-in from ${institute.name} 😊 Agar aap is week demo class lena chahte hain toh bataiye, hum aapke timing ke hisaab se slot arrange kar denge.`;
    case 'reminder_24h':
      return `Reminder: Kal aapki **${course}** demo class **${institute.name}** (${institute.address || institute.city}) me **${slot}** par scheduled hai. See you there!`;
    case 'reminder_2h':
      return `Aaj aapki demo class **${slot}** par hai at **${institute.name}**! Koi location help chahiye toh yahin reply karein.`;
    case 'review_request':
      return `Hi ${lead.studentName}! Aaj ki ${course} demo class kaisi lagi at ${institute.name}? 1 se 5 ke beech rating reply karein (5 = Excellent).`;
  }
}

export async function runDueAutomations(forceAll = false): Promise<{
  processed: number;
  results: Array<{ jobId: string; jobType: JobType; leadPhone: string; message: string }>;
}> {
  const cutoff = forceAll ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() : new Date().toISOString();
  const dueJobs = await store.listDueJobs(cutoff);
  const results: Array<{ jobId: string; jobType: JobType; leadPhone: string; message: string }> = [];

  for (const job of dueJobs) {
    const dashboard = await store.getDashboardData(job.instituteId);
    const institute = dashboard.institute;
    const lead = dashboard.leads.find((l) => l.id === job.leadId);
    if (!institute || !lead) {
      await store.markJobStatus(job.id, 'failed');
      continue;
    }

    const message = renderJobMessage(job, institute, lead);
    await store.addMessage({
      instituteId: institute.id,
      leadId: lead.id,
      role: 'assistant',
      channel: 'automation',
      content: message,
      metadata: { jobType: job.jobType }
    });

    await sendWhatsAppText(lead.phone, message);
    await dispatchWebhookEvent('automation.sent', {
      instituteId: institute.id,
      instituteName: institute.name,
      jobType: job.jobType,
      leadPhone: lead.phone,
      message
    });

    await store.markJobStatus(job.id, 'sent', new Date().toISOString());
    results.push({
      jobId: job.id,
      jobType: job.jobType,
      leadPhone: lead.phone,
      message
    });
  }

  return { processed: results.length, results };
}

export async function processSmartReview(params: {
  bookingId: string;
  rating: number;
  feedback?: string;
}): Promise<{
  route: 'google_review' | 'private_escalation';
  message: string;
  googleReviewUrl?: string;
}> {
  const booking = await store.updateBookingRating(params.bookingId, params.rating, params.feedback || '');
  const institute = await store.getInstituteById(booking.instituteId);
  if (!institute) throw new Error('Institute not found');

  if (params.rating >= 4) {
    const reviewUrl = institute.googleReviewUrl || 'https://g.page/r/your-google-review-link/review';
    const message = `Thank you so much ${booking.studentName}! Agar aapko ${institute.name} ki demo class pasand aayi, toh please 20 seconds nikal kar Google par 5★ review zaroor dein: ${reviewUrl}`;
    await store.addMessage({
      instituteId: institute.id,
      leadId: booking.leadId,
      role: 'assistant',
      channel: 'review_router',
      content: message
    });
    return {
      route: 'google_review',
      message,
      googleReviewUrl: reviewUrl
    };
  }

  const message = `Thank you for your honest feedback, ${booking.studentName}. Humne aapka feedback directly ${institute.ownerName} (${institute.name}) ko bhej diya hai taaki hum immediately improve kar sakein.`;
  await dispatchWebhookEvent('review.low_rating_alert', {
    instituteId: institute.id,
    ownerPhone: institute.ownerPhone,
    booking,
    rating: params.rating,
    feedback: params.feedback || ''
  });
  return {
    route: 'private_escalation',
    message
  };
}
