import type { CourseItem, Institute, OutreachProspect } from '../../src/types/domain.js';
import { store } from '../store.js';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function buildOutreachScripts(
  prospect: OutreachProspect,
  baseOrigin: string
): {
  demoLink: string;
  day1WhatsApp: string;
  day3FollowUp: string;
  day7FollowUp: string;
} {
  const demoLink = `${baseOrigin.replace(/\/$/, '')}/demo/${prospect.slug}`;
  const firstCourse = prospect.courses[0]?.name || 'Foundation / Target Batch';

  const day1WhatsApp =
    `Namaste ${prospect.contactName}, maine ${prospect.instituteName} (${prospect.city}) ke liye ek 24/7 AI Admission Counselor demo banaya hai.\n\n` +
    `Jab bhi koi student ${firstCourse} ke liye call miss kare ya raat ko WhatsApp kare, yeh 5 second me Hinglish/English me fees batata hai, demo class book karta hai, aur visit ke baad Google reviews (${prospect.googleRating}★ → 4.8★) badhata hai.\n\n` +
    `Aapke institute ke naam se live demo yahan test karein (20 sec): ${demoLink}\n\n` +
    `Main aapke liye **1 month completely FREE** activate kar raha hu — zero setup effort, aur 1 month baad pasand aaye tabhi ₹5,000/mo pay kijiyega. Activate kar du?`;

  const day3FollowUp =
    `Hi ${prospect.contactName}, ${prospect.instituteName} ka custom AI admission demo try kiya? ${demoLink}\n` +
    `Is mahine sirf 3 coaching centers ko **1 month 100% FREE** de raha hu (later ₹5,000/mo only if you like it). Batayein agar activate karwana ho.`;

  const day7FollowUp =
    `Last check-in ${prospect.contactName} — ${prospect.instituteName} ke demo link ko active rakhu ya close kar du? ${demoLink}`;

  return { demoLink, day1WhatsApp, day3FollowUp, day7FollowUp };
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
