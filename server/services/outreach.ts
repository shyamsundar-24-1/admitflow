import type { CourseItem, Institute, OutreachProspect } from '../../src/types/domain.js';
import { store } from '../store.js';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function isClinicCategory(category: string): boolean {
  return /(clinic|dental|skin|derma|physio|health|medical|hospital)/i.test(category);
}

export function buildOutreachScripts(
  prospect: OutreachProspect,
  baseOrigin: string
): {
  demoLink: string;
  day1WhatsApp: string;
  day1NoReply: string;
  day3FollowUp: string;
  day7FollowUp: string;
} {
  const demoLink = `${baseOrigin.replace(/\/$/, '')}/demo/${prospect.slug}`;
  const firstCourse = prospect.courses[0]?.name || (isClinicCategory(prospect.category) ? 'Consultation' : 'Foundation / Target Batch');
  const isClinic = isClinicCategory(prospect.category);

  if (isClinic) {
    const day1WhatsApp =
      `Hello ${prospect.contactName}, I built a custom 24/7 AI Receptionist demo specifically for ${prospect.instituteName} (${prospect.city}).\n\n` +
      `Whenever a patient misses a call or messages late at night about ${firstCourse}, it replies in under 5 seconds (in English & Hinglish), shares clinic timings/fees, books their appointment automatically, and follows up for Google reviews (${prospect.googleRating}★ → 4.8★).\n\n` +
      `Try the live 20-second demo built with your clinic's name here:\n${demoLink}\n\n` +
      `I'd love to activate a 15-day completely FREE trial for you — zero setup effort needed. If you like the results after 15 days, we can discuss continuing at a minimal pricing. Shall I enable it?`;

    const day1NoReply =
      `Hello ${prospect.contactName}, I just messaged ${prospect.instituteName} (${prospect.city}) on WhatsApp as a patient asking about ${firstCourse} fees & appointment timings, and didn't receive an instant reply — which means patients messaging during OPD or after hours might be booking elsewhere.\n\n` +
      `To show how easily this can be fixed, I built a live 24/7 AI Receptionist demo specifically for ${prospect.instituteName}. It replies in under 5 seconds (in English & Hinglish), shares treatment details, books appointments automatically, and follows up for Google reviews (${prospect.googleRating}★ → 4.8★).\n\n` +
      `Try your custom 20-second demo here:\n${demoLink}\n\n` +
      `I'd love to activate a 15-day completely FREE trial for you — zero setup effort needed. If you see more patient bookings after 15 days, we can discuss continuing at a minimal pricing. Shall I enable it?`;

    const day3FollowUp =
      `Hi ${prospect.contactName}, just following up — did you get a chance to test the custom AI Receptionist demo for ${prospect.instituteName}?\n${demoLink}\n\n` +
      `I'm offering a 15-day 100% FREE trial with zero commitment — if you find it helpful, we can discuss minimal pricing later. Let me know if you'd like me to turn it on.`;

    const day7FollowUp =
      `Namaste ${prospect.contactName}, ${prospect.instituteName} ke liye jo 24/7 AI Receptionist demo banaya tha, uska 15-day FREE trial abhi bhi available hai:\n${demoLink}\n\n` +
      `15 din bilkul FREE use karke dekhein — agar patient appointments badhte dikhe aur aapko pasand aaye, toh baad me hum minimal pricing par discuss kar lenge. Activate kar du?`;

    return { demoLink, day1WhatsApp, day1NoReply, day3FollowUp, day7FollowUp };
  }

  const day1WhatsApp =
    `Hello ${prospect.contactName}, I built a custom 24/7 AI Admission Counselor demo specifically for ${prospect.instituteName} (${prospect.city}).\n\n` +
    `Whenever a student misses a call or messages late at night about ${firstCourse}, it replies in under 5 seconds (in English & Hinglish), shares course details, books their demo class automatically, and follows up for Google reviews (${prospect.googleRating}★ → 4.8★).\n\n` +
    `Try the live 20-second demo built with your institute's name here:\n${demoLink}\n\n` +
    `I'd love to activate a 15-day completely FREE trial for you — zero setup effort needed. If you like the results after 15 days, we can discuss continuing at a minimal pricing. Shall I enable it?`;

  const day1NoReply =
    `Hello ${prospect.contactName}, I just messaged ${prospect.instituteName} (${prospect.city}) on WhatsApp as a student asking about ${firstCourse} fees & demo timings, and didn't receive an instant reply — which means interested students messaging during busy hours or at night might be slipping away.\n\n` +
    `To show how easily this can be fixed, I built a live 24/7 AI Admission Counselor demo specifically for ${prospect.instituteName}. It replies in under 5 seconds (in English & Hinglish), shares course details, books demo classes automatically, and follows up for Google reviews (${prospect.googleRating}★ → 4.8★).\n\n` +
    `Try your custom 20-second demo here:\n${demoLink}\n\n` +
    `I'd love to activate a 15-day completely FREE trial for you — zero setup effort needed. If you see more demo bookings after 15 days, we can discuss continuing at a minimal pricing. Shall I enable it?`;

  const day3FollowUp =
    `Hi ${prospect.contactName}, just following up — did you get a chance to test the custom AI Admission demo for ${prospect.instituteName}?\n${demoLink}\n\n` +
    `I'm offering a 15-day 100% FREE trial with zero commitment — if you find it helpful, we can discuss minimal pricing later. Let me know if you'd like me to turn it on.`;

  const day7FollowUp =
    `Namaste ${prospect.contactName}, ${prospect.instituteName} ke liye jo 24/7 AI Admission Counselor demo banaya tha, uska 15-day FREE trial abhi bhi available hai:\n${demoLink}\n\n` +
    `15 din bilkul FREE use karke dekhein — agar students ke demo bookings badhte dikhe aur aapko pasand aaye, toh baad me hum minimal pricing par discuss kar lenge. Activate kar du?`;

  return { demoLink, day1WhatsApp, day1NoReply, day3FollowUp, day7FollowUp };
}

export async function createPersonalizedProspectDemo(input: {
  instituteName: string;
  city?: string;
  category?: string;
  contactName?: string;
  phone?: string;
  googleRating?: number;
  reviewCount?: number;
  courses?: CourseItem[];
  address?: string;
}): Promise<{ prospect: OutreachProspect; institute: Institute }> {
  const baseSlug = slugify(input.instituteName);
  const existing = await store.getInstituteBySlug(baseSlug);
  const slug = existing ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;

  const courses: CourseItem[] =
    input.courses && input.courses.length > 0
      ? input.courses
      : [
          {
            name: 'Target Foundation Batch',
            duration: '6 Months',
            fee: '₹24,000',
            nextBatch: 'Monday 10:00 AM'
          },
          {
            name: 'Crash Course & Test Series',
            duration: '3 Months',
            fee: '₹12,000',
            nextBatch: 'Thursday 4:30 PM'
          }
        ];

  const institute: Institute = {
    id: crypto.randomUUID(),
    slug,
    name: input.instituteName.trim(),
    city: input.city?.trim() || 'Indore',
    category: input.category?.trim() || 'Coaching Institute',
    ownerName: input.contactName?.trim() || 'Director',
    ownerPhone: input.phone?.trim() || '+919800000000',
    courses,
    demoSlots: ['Tomorrow 11:00 AM', 'Tomorrow 4:30 PM', 'Saturday 10:30 AM'],
    feeRange: `${courses[courses.length - 1]?.fee || '₹12,000'} – ${courses[0]?.fee || '₹35,000'}`,
    avgCourseFee: 22000,
    monthlyRetainer: 5000,
    googleReviewUrl: '',
    address: input.address?.trim() || `${input.city?.trim() || 'Indore'} Main Center`,
    languageStyle: 'hinglish',
    status: 'trial',
    createdAt: new Date().toISOString()
  };

  await store.upsertInstitute(institute);

  const prospect: OutreachProspect = {
    id: crypto.randomUUID(),
    instituteName: institute.name,
    slug: institute.slug,
    city: institute.city,
    category: institute.category,
    contactName: institute.ownerName,
    phone: institute.ownerPhone,
    googleRating: input.googleRating ?? 4.1,
    reviewCount: input.reviewCount ?? 38,
    courses: institute.courses,
    stage: 'queued',
    demoUrl: `/demo/${institute.slug}`,
    createdAt: new Date().toISOString()
  };

  await store.addOutreachProspect(prospect);
  return { prospect, institute };
}
