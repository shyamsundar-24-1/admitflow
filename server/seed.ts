import { randomUUID } from 'node:crypto';
import type { AppDatabase } from '../src/types/domain.js';

export function createSeedDatabase(): AppDatabase {
  const now = new Date().toISOString();
  const apexId = randomUUID();
  const codecraftId = randomUUID();
  const lead1Id = randomUUID();
  const lead2Id = randomUUID();

  return {
    institutes: [
      {
        id: apexId,
        slug: 'apex-jee-indore',
        name: 'Apex JEE & NEET Academy',
        city: 'Indore',
        category: 'Competitive Exam Coaching',
        ownerName: 'Rajesh Verma',
        ownerPhone: '+919826000001',
        courses: [
          {
            name: 'JEE Main + Advanced (1-Year Dropper)',
            duration: '12 Months',
            fee: '₹48,000',
            nextBatch: 'Monday 8:00 AM'
          },
          {
            name: 'NEET UG Target Batch',
            duration: '12 Months',
            fee: '₹42,000',
            nextBatch: 'Wednesday 4:00 PM'
          },
          {
            name: 'Foundation (Class 9–10)',
            duration: '10 Months',
            fee: '₹24,000',
            nextBatch: 'Saturday 10:00 AM'
          }
        ],
        demoSlots: [
          'Tomorrow 11:00 AM',
          'Tomorrow 4:30 PM',
          'Saturday 10:30 AM',
          'Saturday 5:00 PM'
        ],
        feeRange: '₹24,000 – ₹48,000',
        avgCourseFee: 38000,
        monthlyRetainer: 5000,
        googleReviewUrl: 'https://g.page/r/demo-apex-review/review',
        address: 'Bhawarkua Main Road, Indore',
        languageStyle: 'hinglish',
        status: 'active',
        createdAt: now
      },
      {
        id: codecraftId,
        slug: 'codecraft-indore',
        name: 'CodeCraft IT & AI Training',
        city: 'Indore',
        category: 'IT & Skill Training Institute',
        ownerName: 'Neha Joshi',
        ownerPhone: '+919826000002',
        courses: [
          {
            name: 'Full-Stack Web + AI Placement Batch',
            duration: '6 Months',
            fee: '₹28,000',
            nextBatch: 'Monday 6:30 PM'
          },
          {
            name: 'Data Analytics & Python',
            duration: '4 Months',
            fee: '₹18,000',
            nextBatch: 'Thursday 5:00 PM'
          }
        ],
        demoSlots: ['Tomorrow 5:30 PM', 'Friday 6:30 PM', 'Saturday 11:30 AM'],
        feeRange: '₹18,000 – ₹28,000',
        avgCourseFee: 23000,
        monthlyRetainer: 5000,
        googleReviewUrl: 'https://g.page/r/demo-codecraft-review/review',
        address: 'Vijay Nagar Square, Indore',
        languageStyle: 'hinglish',
        status: 'trial',
        createdAt: now
      }
    ],
    leads: [
      {
        id: lead1Id,
        instituteId: apexId,
        studentName: 'Aarav Sharma',
        phone: '+919893112233',
        source: 'whatsapp_inbound',
        courseInterest: 'JEE Main + Advanced (1-Year Dropper)',
        mode: 'offline',
        intentScore: 'hot',
        stage: 'booked',
        preferredSlot: 'Tomorrow 4:30 PM',
        notes: 'Asked about scholarship test and Bhawarkua batch timings.',
        lastInboundAt: now,
        createdAt: now
      },
      {
        id: lead2Id,
        instituteId: apexId,
        studentName: 'Priya Patel',
        phone: '+919755443322',
        source: 'instagram_dm',
        courseInterest: 'NEET UG Target Batch',
        mode: 'offline',
        intentScore: 'warm',
        stage: 'qualifying',
        preferredSlot: '',
        notes: 'Asked fee structure; waiting for slot selection.',
        lastInboundAt: now,
        createdAt: now
      }
    ],
    messages: [
      {
        id: randomUUID(),
        instituteId: apexId,
        leadId: lead1Id,
        role: 'student',
        channel: 'whatsapp',
        content: 'Sir JEE dropper batch ki fees aur timing kya hai? Offline Indore me.',
        createdAt: now
      },
      {
        id: randomUUID(),
        instituteId: apexId,
        leadId: lead1Id,
        role: 'assistant',
        channel: 'whatsapp',
        content:
          'Namaste Aarav! Apex JEE & NEET Academy (Bhawarkua) me JEE 1-Year Dropper batch Monday 8:00 AM se start ho raha hai (Fee: ₹48,000, scholarship up to 40% available). Aap free demo class Tomorrow 4:30 PM par book karna chahenge?',
        createdAt: now
      }
    ],
    demoBookings: [
      {
        id: randomUUID(),
        instituteId: apexId,
        leadId: lead1Id,
        studentName: 'Aarav Sharma',
        phone: '+919893112233',
        course: 'JEE Main + Advanced (1-Year Dropper)',
        slotLabel: 'Tomorrow 4:30 PM',
        mode: 'offline',
        status: 'confirmed',
        createdAt: now
      }
    ],
    automationJobs: [
      {
        id: randomUUID(),
        instituteId: apexId,
        leadId: lead1Id,
        jobType: 'reminder_2h',
        status: 'pending',
        scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        payload: { slotLabel: 'Tomorrow 4:30 PM' },
        createdAt: now
      },
      {
        id: randomUUID(),
        instituteId: apexId,
        leadId: lead2Id,
        jobType: 'followup_2h',
        status: 'pending',
        scheduledFor: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        payload: { reason: 'Stopped replying before booking demo' },
        createdAt: now
      }
    ],
    outreachProspects: [
      {
        id: randomUUID(),
        instituteName: 'BrightFuture UPSC & MPPSC',
        slug: 'brightfuture-upsc-indore',
        city: 'Indore',
        category: 'UPSC / MPPSC Coaching',
        contactName: 'Director',
        phone: '+919826011122',
        googleRating: 4.1,
        reviewCount: 42,
        courses: [
          {
            name: 'MPPSC Prelims + Mains Foundation',
            duration: '12 Months',
            fee: '₹45,000',
            nextBatch: 'Monday 9:00 AM'
          }
        ],
        stage: 'queued',
        demoUrl: '/demo/brightfuture-upsc-indore',
        createdAt: now
      }
    ]
  };
}
