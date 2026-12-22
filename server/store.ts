import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createClient, type Client } from '@libsql/client';
import type {
  AppDatabase,
  AutomationJob,
  ChatMessage,
  DemoBooking,
  Institute,
  Lead,
  OutreachProspect
} from '../src/types/domain.js';
import { createSeedDatabase } from './seed.js';

function getLocalDbPath(): string {
  if (process.env.ADMITFLOW_DB_PATH) {
    return process.env.ADMITFLOW_DB_PATH;
  }
  if (process.env.VERCEL) {
    return '/tmp/admitflow-db.json';
  }
  return join(process.cwd(), 'data', 'db.json');
}

function getTursoClient(): Client | null {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) return null;
  return createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN
  });
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return (raw as T) ?? fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class Store {
  private get client(): Client | null {
    return getTursoClient();
  }

  get mode(): 'turso-libsql' | 'local-json' {
    return this.client ? 'turso-libsql' : 'local-json';
  }

  private async readLocal(): Promise<AppDatabase> {
    const dbPath = getLocalDbPath();
    try {
      const raw = await readFile(dbPath, 'utf8');
      return JSON.parse(raw) as AppDatabase;
    } catch {
      const seeded = createSeedDatabase();
      await this.writeLocal(seeded);
      return seeded;
    }
  }

  private async writeLocal(db: AppDatabase): Promise<void> {
    const dbPath = getLocalDbPath();
    await mkdir(dirname(dbPath), { recursive: true });
    await writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }

  async listInstitutes(): Promise<Institute[]> {
    const db = this.client;
    if (db) {
      const res = await db.execute('select * from institutes order by created_at desc');
      return res.rows.map(mapInstituteRow);
    }
    return (await this.readLocal()).institutes;
  }

  async getInstituteBySlug(slug: string): Promise<Institute | null> {
    const db = this.client;
    if (db) {
      const res = await db.execute({
        sql: 'select * from institutes where slug = ? limit 1',
        args: [slug]
      });
      return res.rows[0] ? mapInstituteRow(res.rows[0]) : null;
    }
    const local = await this.readLocal();
    return local.institutes.find((i) => i.slug === slug) ?? null;
  }

  async getInstituteById(id: string): Promise<Institute | null> {
    const db = this.client;
    if (db) {
      const res = await db.execute({
        sql: 'select * from institutes where id = ? limit 1',
        args: [id]
      });
      return res.rows[0] ? mapInstituteRow(res.rows[0]) : null;
    }
    const local = await this.readLocal();
    return local.institutes.find((i) => i.id === id) ?? null;
  }

  async upsertInstitute(institute: Institute): Promise<Institute> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          insert into institutes (
            id, slug, name, city, category, owner_name, owner_phone,
            courses, demo_slots, fee_range, avg_course_fee, monthly_retainer,
            google_review_url, address, language_style, status, created_at
          ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          on conflict(slug) do update set
            name = excluded.name,
            city = excluded.city,
            category = excluded.category,
            owner_name = excluded.owner_name,
            owner_phone = excluded.owner_phone,
            courses = excluded.courses,
            demo_slots = excluded.demo_slots,
            fee_range = excluded.fee_range,
            avg_course_fee = excluded.avg_course_fee,
            monthly_retainer = excluded.monthly_retainer,
            google_review_url = excluded.google_review_url,
            address = excluded.address,
            language_style = excluded.language_style,
            status = excluded.status
        `,
        args: [
          institute.id,
          institute.slug,
          institute.name,
          institute.city,
          institute.category,
          institute.ownerName,
          institute.ownerPhone,
          JSON.stringify(institute.courses),
          JSON.stringify(institute.demoSlots),
          institute.feeRange,
          institute.avgCourseFee,
          institute.monthlyRetainer,
          institute.googleReviewUrl,
          institute.address,
          institute.languageStyle,
          institute.status,
          institute.createdAt
        ]
      });
      return (await this.getInstituteBySlug(institute.slug)) ?? institute;
    }

    const local = await this.readLocal();
    const idx = local.institutes.findIndex((i) => i.slug === institute.slug || i.id === institute.id);
    if (idx >= 0) {
      local.institutes[idx] = institute;
    } else {
      local.institutes.unshift(institute);
    }
    await this.writeLocal(local);
    return institute;
  }

  async findOrCreateLead(
    instituteId: string,
    phone: string,
    defaults: Omit<Lead, 'id' | 'instituteId' | 'phone' | 'createdAt'>
  ): Promise<Lead> {
    const db = this.client;
    if (db) {
      const existing = await db.execute({
        sql: 'select * from leads where institute_id = ? and phone = ? limit 1',
        args: [instituteId, phone]
      });
      if (existing.rows[0]) return mapLeadRow(existing.rows[0]);

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      await db.execute({
        sql: `
          insert into leads (
            id, institute_id, phone, student_name, source, course_interest,
            mode, intent_score, stage, preferred_slot, notes, last_inbound_at, created_at
          ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          id,
          instituteId,
          phone,
          defaults.studentName,
          defaults.source,
          defaults.courseInterest,
          defaults.mode,
          defaults.intentScore,
          defaults.stage,
          defaults.preferredSlot,
          defaults.notes,
          defaults.lastInboundAt,
          createdAt
        ]
      });
      const inserted = await db.execute({ sql: 'select * from leads where id = ?', args: [id] });
      return mapLeadRow(inserted.rows[0]);
    }

    const local = await this.readLocal();
    const existing = local.leads.find((l) => l.instituteId === instituteId && l.phone === phone);
    if (existing) return existing;

    const lead: Lead = {
      id: crypto.randomUUID(),
      instituteId,
      phone,
      ...defaults,
      createdAt: new Date().toISOString()
    };
    local.leads.unshift(lead);
    await this.writeLocal(local);
    return lead;
  }

  async updateLead(leadId: string, patch: Partial<Lead>): Promise<Lead> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          update leads set
            student_name = coalesce(?, student_name),
            course_interest = coalesce(?, course_interest),
            mode = coalesce(?, mode),
            intent_score = coalesce(?, intent_score),
            stage = coalesce(?, stage),
            preferred_slot = coalesce(?, preferred_slot),
            notes = coalesce(?, notes),
            last_inbound_at = coalesce(?, last_inbound_at)
          where id = ?
        `,
        args: [
          patch.studentName ?? null,
          patch.courseInterest ?? null,
          patch.mode ?? null,
          patch.intentScore ?? null,
          patch.stage ?? null,
          patch.preferredSlot ?? null,
          patch.notes ?? null,
          patch.lastInboundAt ?? null,
          leadId
        ]
      });
      const res = await db.execute({ sql: 'select * from leads where id = ?', args: [leadId] });
      if (!res.rows[0]) throw new Error('Lead not found');
      return mapLeadRow(res.rows[0]);
    }

    const local = await this.readLocal();
    const idx = local.leads.findIndex((l) => l.id === leadId);
    if (idx < 0) throw new Error('Lead not found');
    local.leads[idx] = { ...local.leads[idx], ...patch };
    await this.writeLocal(local);
    return local.leads[idx];
  }

  async listMessages(leadId: string): Promise<ChatMessage[]> {
    const db = this.client;
    if (db) {
      const res = await db.execute({
        sql: 'select * from messages where lead_id = ? order by created_at asc',
        args: [leadId]
      });
      return res.rows.map(mapMessageRow);
    }
    const local = await this.readLocal();
    return local.messages.filter((m) => m.leadId === leadId);
  }

  async addMessage(message: Omit<ChatMessage, 'id' | 'createdAt'>): Promise<ChatMessage> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          insert into messages (id, institute_id, lead_id, role, channel, content, metadata, created_at)
          values (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          id,
          message.instituteId,
          message.leadId,
          message.role,
          message.channel,
          message.content,
          JSON.stringify(message.metadata ?? {}),
          createdAt
        ]
      });
      return { ...message, id, createdAt };
    }

    const local = await this.readLocal();
    const item: ChatMessage = { ...message, id, createdAt };
    local.messages.push(item);
    await this.writeLocal(local);
    return item;
  }

  async createBooking(booking: Omit<DemoBooking, 'id' | 'createdAt'>): Promise<DemoBooking> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          insert into demo_bookings (
            id, institute_id, lead_id, student_name, phone, course, slot_label, mode, status, created_at
          ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          id,
          booking.instituteId,
          booking.leadId,
          booking.studentName,
          booking.phone,
          booking.course,
          booking.slotLabel,
          booking.mode,
          booking.status,
          createdAt
        ]
      });
      return { ...booking, id, createdAt };
    }

    const local = await this.readLocal();
    const item: DemoBooking = { ...booking, id, createdAt };
    local.demoBookings.unshift(item);
    await this.writeLocal(local);
    return item;
  }

  async updateBookingRating(bookingId: string, rating: number, feedback: string): Promise<DemoBooking> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `update demo_bookings set rating = ?, feedback = ?, status = 'attended' where id = ?`,
        args: [rating, feedback, bookingId]
      });
      const res = await db.execute({
        sql: 'select * from demo_bookings where id = ?',
        args: [bookingId]
      });
      if (!res.rows[0]) throw new Error('Booking not found');
      return mapBookingRow(res.rows[0]);
    }

    const local = await this.readLocal();
    const idx = local.demoBookings.findIndex((b) => b.id === bookingId);
    if (idx < 0) throw new Error('Booking not found');
    local.demoBookings[idx] = { ...local.demoBookings[idx], rating, feedback, status: 'attended' };
    await this.writeLocal(local);
    return local.demoBookings[idx];
  }

  async queueJob(job: Omit<AutomationJob, 'id' | 'createdAt'>): Promise<AutomationJob> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          insert into automation_jobs (
            id, institute_id, lead_id, job_type, status, scheduled_for, payload, created_at
          ) values (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          id,
          job.instituteId,
          job.leadId,
          job.jobType,
          job.status,
          job.scheduledFor,
          JSON.stringify(job.payload ?? {}),
          createdAt
        ]
      });
      return { ...job, id, createdAt };
    }

    const local = await this.readLocal();
    const item: AutomationJob = { ...job, id, createdAt };
    local.automationJobs.push(item);
    await this.writeLocal(local);
    return item;
  }

  async cancelPendingFollowups(leadId: string): Promise<void> {
    const followupTypes = ['followup_2h', 'followup_day2', 'followup_day5'];
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          update automation_jobs set status = 'cancelled'
          where lead_id = ? and status = 'pending'
            and job_type in ('followup_2h', 'followup_day2', 'followup_day5')
        `,
        args: [leadId]
      });
      return;
    }

    const local = await this.readLocal();
    local.automationJobs = local.automationJobs.map((j) =>
      j.leadId === leadId && j.status === 'pending' && followupTypes.includes(j.jobType)
        ? { ...j, status: 'cancelled' }
        : j
    );
    await this.writeLocal(local);
  }

  async listDueJobs(nowIso: string): Promise<AutomationJob[]> {
    const db = this.client;
    if (db) {
      const res = await db.execute({
        sql: `
          select * from automation_jobs
          where status = 'pending' and scheduled_for <= ?
          order by scheduled_for asc
        `,
        args: [nowIso]
      });
      return res.rows.map(mapJobRow);
    }
    const local = await this.readLocal();
    return local.automationJobs.filter((j) => j.status === 'pending' && j.scheduledFor <= nowIso);
  }

  async markJobStatus(jobId: string, status: AutomationJob['status'], sentAt?: string): Promise<void> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: 'update automation_jobs set status = ?, sent_at = ? where id = ?',
        args: [status, sentAt ?? null, jobId]
      });
      return;
    }
    const local = await this.readLocal();
    local.automationJobs = local.automationJobs.map((j) =>
      j.id === jobId ? { ...j, status, sentAt } : j
    );
    await this.writeLocal(local);
  }

  async getDashboardData(instituteId: string): Promise<{
    institute: Institute | null;
    leads: Lead[];
    bookings: DemoBooking[];
    jobs: AutomationJob[];
    messages: ChatMessage[];
  }> {
    const db = this.client;
    if (db) {
      const [instRes, leadRes, bookingRes, jobRes, msgRes] = await Promise.all([
        db.execute({ sql: 'select * from institutes where id = ? limit 1', args: [instituteId] }),
        db.execute({
          sql: 'select * from leads where institute_id = ? order by created_at desc',
          args: [instituteId]
        }),
        db.execute({
          sql: 'select * from demo_bookings where institute_id = ? order by created_at desc',
          args: [instituteId]
        }),
        db.execute({
          sql: 'select * from automation_jobs where institute_id = ? order by scheduled_for asc',
          args: [instituteId]
        }),
        db.execute({
          sql: 'select * from messages where institute_id = ? order by created_at desc limit 50',
          args: [instituteId]
        })
      ]);
      return {
        institute: instRes.rows[0] ? mapInstituteRow(instRes.rows[0]) : null,
        leads: leadRes.rows.map(mapLeadRow),
        bookings: bookingRes.rows.map(mapBookingRow),
        jobs: jobRes.rows.map(mapJobRow),
        messages: msgRes.rows.map(mapMessageRow)
      };
    }

    const local = await this.readLocal();
    return {
      institute: local.institutes.find((i) => i.id === instituteId) ?? null,
      leads: local.leads.filter((l) => l.instituteId === instituteId),
      bookings: local.demoBookings.filter((b) => b.instituteId === instituteId),
      jobs: local.automationJobs.filter((j) => j.instituteId === instituteId),
      messages: local.messages.filter((m) => m.instituteId === instituteId).slice(-50)
    };
  }

  async listOutreachProspects(): Promise<OutreachProspect[]> {
    const db = this.client;
    if (db) {
      const res = await db.execute('select * from outreach_prospects order by created_at desc');
      return res.rows.map(mapProspectRow);
    }
    return (await this.readLocal()).outreachProspects;
  }

  async addOutreachProspect(prospect: OutreachProspect): Promise<OutreachProspect> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: `
          insert into outreach_prospects (
            id, institute_name, slug, city, category, contact_name, phone,
            google_rating, review_count, courses, stage, demo_url, created_at
          ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          on conflict(slug) do update set
            institute_name = excluded.institute_name,
            city = excluded.city,
            category = excluded.category,
            contact_name = excluded.contact_name,
            phone = excluded.phone,
            google_rating = excluded.google_rating,
            review_count = excluded.review_count,
            courses = excluded.courses,
            stage = excluded.stage,
            demo_url = excluded.demo_url
        `,
        args: [
          prospect.id,
          prospect.instituteName,
          prospect.slug,
          prospect.city,
          prospect.category,
          prospect.contactName,
          prospect.phone,
          prospect.googleRating,
          prospect.reviewCount,
          JSON.stringify(prospect.courses ?? []),
          prospect.stage,
          prospect.demoUrl,
          prospect.createdAt
        ]
      });
      return prospect;
    }

    const local = await this.readLocal();
    const idx = local.outreachProspects.findIndex((p) => p.slug === prospect.slug);
    if (idx >= 0) {
      local.outreachProspects[idx] = prospect;
    } else {
      local.outreachProspects.unshift(prospect);
    }
    await this.writeLocal(local);
    return prospect;
  }

  async updateOutreachStage(
    prospectId: string,
    stage: OutreachProspect['stage']
  ): Promise<OutreachProspect> {
    const db = this.client;
    if (db) {
      await db.execute({
        sql: 'update outreach_prospects set stage = ? where id = ?',
        args: [stage, prospectId]
      });
      const res = await db.execute({
        sql: 'select * from outreach_prospects where id = ?',
        args: [prospectId]
      });
      if (!res.rows[0]) throw new Error('Prospect not found');
      return mapProspectRow(res.rows[0]);
    }
    const local = await this.readLocal();
    const idx = local.outreachProspects.findIndex((p) => p.id === prospectId);
    if (idx < 0) throw new Error('Prospect not found');
    local.outreachProspects[idx] = { ...local.outreachProspects[idx], stage };
    await this.writeLocal(local);
    return local.outreachProspects[idx];
  }

  async deleteOutreachProspect(prospectId: string): Promise<void> {
    const db = this.client;
    if (db) {
      const existing = await db.execute({
        sql: 'select slug from outreach_prospects where id = ? limit 1',
        args: [prospectId]
      });
      const slug = existing.rows[0]?.slug ? String(existing.rows[0].slug) : null;
      await db.execute({
        sql: 'delete from outreach_prospects where id = ?',
        args: [prospectId]
      });
      if (slug) {
        await db.execute({
          sql: "delete from institutes where slug = ? and status = 'trial'",
          args: [slug]
        });
      }
      return;
    }
    const local = await this.readLocal();
    const target = local.outreachProspects.find((p) => p.id === prospectId);
    local.outreachProspects = local.outreachProspects.filter((p) => p.id !== prospectId);
    if (target) {
      local.institutes = local.institutes.filter(
        (i) => !(i.slug === target.slug && i.status === 'trial')
      );
    }
    await this.writeLocal(local);
  }

  async deleteInstitute(instituteId: string): Promise<void> {
    const db = this.client;
    if (db) {
      await db.execute({ sql: 'delete from institutes where id = ?', args: [instituteId] });
      return;
    }
    const local = await this.readLocal();
    local.institutes = local.institutes.filter((i) => i.id !== instituteId);
    await this.writeLocal(local);
  }
}

function mapInstituteRow(row: Record<string, any>): Institute {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    city: String(row.city),
    category: String(row.category),
    ownerName: String(row.owner_name),
    ownerPhone: String(row.owner_phone),
    courses: safeJsonParse(row.courses, []),
    demoSlots: safeJsonParse(row.demo_slots, []),
    feeRange: String(row.fee_range),
    avgCourseFee: Number(row.avg_course_fee),
    monthlyRetainer: Number(row.monthly_retainer),
    googleReviewUrl: String(row.google_review_url ?? ''),
    address: String(row.address ?? ''),
    languageStyle: row.language_style === 'english' ? 'english' : 'hinglish',
    status: row.status,
    createdAt: String(row.created_at)
  };
}

function mapLeadRow(row: Record<string, any>): Lead {
  return {
    id: String(row.id),
    instituteId: String(row.institute_id),
    studentName: String(row.student_name),
    phone: String(row.phone),
    source: String(row.source),
    courseInterest: String(row.course_interest ?? ''),
    mode: row.mode ?? 'unknown',
    intentScore: row.intent_score ?? 'warm',
    stage: row.stage ?? 'new',
    preferredSlot: String(row.preferred_slot ?? ''),
    notes: String(row.notes ?? ''),
    lastInboundAt: String(row.last_inbound_at),
    createdAt: String(row.created_at)
  };
}

function mapMessageRow(row: Record<string, any>): ChatMessage {
  return {
    id: String(row.id),
    instituteId: String(row.institute_id),
    leadId: String(row.lead_id),
    role: row.role,
    channel: String(row.channel),
    content: String(row.content),
    metadata: safeJsonParse(row.metadata, {}),
    createdAt: String(row.created_at)
  };
}

function mapBookingRow(row: Record<string, any>): DemoBooking {
  return {
    id: String(row.id),
    instituteId: String(row.institute_id),
    leadId: String(row.lead_id),
    studentName: String(row.student_name),
    phone: String(row.phone),
    course: String(row.course),
    slotLabel: String(row.slot_label),
    mode: String(row.mode),
    status: row.status,
    rating: row.rating != null ? Number(row.rating) : undefined,
    feedback: row.feedback != null ? String(row.feedback) : undefined,
    createdAt: String(row.created_at)
  };
}

function mapJobRow(row: Record<string, any>): AutomationJob {
  return {
    id: String(row.id),
    instituteId: String(row.institute_id),
    leadId: String(row.lead_id),
    jobType: row.job_type,
    status: row.status,
    scheduledFor: String(row.scheduled_for),
    payload: safeJsonParse(row.payload, {}),
    sentAt: row.sent_at ? String(row.sent_at) : undefined,
    createdAt: String(row.created_at)
  };
}

function mapProspectRow(row: Record<string, any>): OutreachProspect {
  return {
    id: String(row.id),
    instituteName: String(row.institute_name),
    slug: String(row.slug),
    city: String(row.city),
    category: String(row.category),
    contactName: String(row.contact_name),
    phone: String(row.phone),
    googleRating: Number(row.google_rating ?? 4.1),
    reviewCount: Number(row.review_count ?? 35),
    courses: safeJsonParse(row.courses, []),
    stage: row.stage,
    demoUrl: String(row.demo_url),
    createdAt: String(row.created_at)
  };
}

export const store = new Store();
