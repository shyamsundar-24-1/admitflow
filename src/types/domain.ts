export type InstituteStatus = 'trial' | 'active' | 'paused';
export type LeadMode = 'online' | 'offline' | 'hybrid' | 'unknown';
export type IntentScore = 'hot' | 'warm' | 'cold';
export type LeadStage = 'new' | 'qualifying' | 'booked' | 'attended' | 'enrolled' | 'lost';
export type JobType =
  | 'followup_2h'
  | 'followup_day2'
  | 'followup_day5'
  | 'reminder_24h'
  | 'reminder_2h'
  | 'review_request';

export interface CourseItem {
  name: string;
  duration: string;
  fee: string;
  nextBatch: string;
}

export interface Institute {
  id: string;
  slug: string;
  name: string;
  city: string;
  category: string;
  ownerName: string;
  ownerPhone: string;
  courses: CourseItem[];
  demoSlots: string[];
  feeRange: string;
  avgCourseFee: number;
  monthlyRetainer: number;
  googleReviewUrl: string;
  address: string;
  languageStyle: 'hinglish' | 'english';
  status: InstituteStatus;
  createdAt: string;
}

export interface Lead {
  id: string;
  instituteId: string;
  studentName: string;
  phone: string;
  source: string;
  courseInterest: string;
  mode: LeadMode;
  intentScore: IntentScore;
  stage: LeadStage;
  preferredSlot: string;
  notes: string;
  lastInboundAt: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  instituteId: string;
  leadId: string;
  role: 'student' | 'assistant' | 'system';
  channel: string;
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface DemoBooking {
  id: string;
  instituteId: string;
  leadId: string;
  studentName: string;
  phone: string;
  course: string;
  slotLabel: string;
  mode: string;
  status: 'confirmed' | 'attended' | 'no_show' | 'cancelled';
  rating?: number;
  feedback?: string;
  createdAt: string;
}

export interface AutomationJob {
  id: string;
  instituteId: string;
  leadId: string;
  jobType: JobType;
  status: 'pending' | 'sent' | 'cancelled' | 'failed';
  scheduledFor: string;
  payload: Record<string, unknown>;
  sentAt?: string;
  createdAt: string;
}

export interface OutreachProspect {
  id: string;
  instituteName: string;
  slug: string;
  city: string;
  category: string;
  contactName: string;
  phone: string;
  googleRating: number;
  reviewCount: number;
  courses: CourseItem[];
  stage: 'queued' | 'day1_sent' | 'day3_sent' | 'day7_sent' | 'trial_started' | 'closed_won' | 'closed_lost';
  demoUrl: string;
  createdAt: string;
}

export interface AppDatabase {
  institutes: Institute[];
  leads: Lead[];
  messages: ChatMessage[];
  demoBookings: DemoBooking[];
  automationJobs: AutomationJob[];
  outreachProspects: OutreachProspect[];
}
