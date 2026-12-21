-- Multi-tenant schema for AdmitFlow AI (Supabase / PostgreSQL)
-- Supports multiple coaching & training institutes on a single near-zero-cost deployment.

create extension if not exists "pgcrypto";

create table if not exists institutes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  city text not null default 'Indore',
  category text not null default 'Coaching Institute',
  owner_name text not null,
  owner_phone text not null,
  courses jsonb not null default '[]'::jsonb,
  demo_slots jsonb not null default '["Tomorrow 11:00 AM", "Tomorrow 4:30 PM", "Saturday 10:30 AM"]'::jsonb,
  fee_range text not null default '₹12,000 – ₹45,000',
  avg_course_fee integer not null default 18000,
  monthly_retainer integer not null default 5000,
  google_review_url text not null default '',
  address text not null default '',
  language_style text not null default 'hinglish',
  status text not null default 'trial' check (status in ('trial', 'active', 'paused')),
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references institutes(id) on delete cascade,
  student_name text not null default 'Student',
  phone text not null,
  source text not null default 'web_demo',
  course_interest text not null default '',
  mode text not null default 'offline' check (mode in ('online', 'offline', 'hybrid', 'unknown')),
  intent_score text not null default 'warm' check (intent_score in ('hot', 'warm', 'cold')),
  stage text not null default 'new' check (stage in ('new', 'qualifying', 'booked', 'attended', 'enrolled', 'lost')),
  preferred_slot text not null default '',
  notes text not null default '',
  last_inbound_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (institute_id, phone)
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references institutes(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  role text not null check (role in ('student', 'assistant', 'system')),
  channel text not null default 'whatsapp',
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists demo_bookings (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references institutes(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  student_name text not null,
  phone text not null,
  course text not null,
  slot_label text not null,
  mode text not null default 'offline',
  status text not null default 'confirmed' check (status in ('confirmed', 'attended', 'no_show', 'cancelled')),
  rating integer check (rating between 1 and 5),
  feedback text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists automation_jobs (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references institutes(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  job_type text not null check (job_type in ('followup_2h', 'followup_day2', 'followup_day5', 'reminder_24h', 'reminder_2h', 'review_request')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'cancelled', 'failed')),
  scheduled_for timestamptz not null,
  payload jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists outreach_prospects (
  id uuid primary key default gen_random_uuid(),
  institute_name text not null,
  slug text unique not null,
  city text not null default 'Indore',
  category text not null default 'Coaching Institute',
  contact_name text not null default 'Director',
  phone text not null default '',
  google_rating numeric(2,1) default 4.1,
  review_count integer default 35,
  courses jsonb not null default '[]'::jsonb,
  stage text not null default 'queued' check (stage in ('queued', 'day1_sent', 'day3_sent', 'day7_sent', 'trial_started', 'closed_won', 'closed_lost')),
  demo_url text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_leads_institute on leads(institute_id, created_at desc);
create index if not exists idx_messages_lead on messages(lead_id, created_at asc);
create index if not exists idx_jobs_due on automation_jobs(status, scheduled_for) where status = 'pending';
create index if not exists idx_bookings_institute on demo_bookings(institute_id, created_at desc);
