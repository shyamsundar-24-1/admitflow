import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarCheck, Clock, IndianRupee, MessageSquare, Users } from 'lucide-react';
import type { AutomationJob, DemoBooking, Institute, Lead } from '../types/domain';

interface DashboardPayload {
  institute: Institute;
  leads: Lead[];
  bookings: DemoBooking[];
  jobs: AutomationJob[];
  metrics: {
    totalLeads: number;
    bookedCount: number;
    conversionRate: number;
    sentAutomations: number;
    pendingAutomations: number;
    estimatedPipelineValue: number;
  };
}

function formatJobLabel(jobType: AutomationJob['jobType']): string {
  switch (jobType) {
    case 'followup_2h':
      return '2-Hour Follow-Up';
    case 'followup_day2':
      return 'Day 2 Follow-Up';
    case 'followup_day5':
      return 'Day 5 Follow-Up';
    case 'reminder_24h':
      return '24-Hour Class Reminder';
    case 'reminder_2h':
      return '2-Hour Class Reminder';
    case 'review_request':
      return 'Post-Demo Review Request';
  }
}

export function ClientDashboard({
  slug,
  onNavigate
}: {
  slug: string;
  onNavigate: (to: string) => void;
}) {
  const [data, setData] = useState<DashboardPayload | null>(null);

  useEffect(() => {
    fetch(`/api/dashboard/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, [slug]);

  if (!data) {
    return <div className="min-h-screen bg-slate-950 p-8 text-slate-400">Loading dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('/')}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-bold text-white">{data.institute.name} — Admission Summary</h1>
              <p className="text-xs text-slate-400">
                Contact: {data.institute.ownerName} • {data.institute.city}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(`/demo/${data.institute.slug}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950"
          >
            <MessageSquare className="h-3.5 w-3.5" /> Open Live AI Demo
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Users className="h-4 w-4 text-sky-400" />}
            label="Inquiries Handled"
            value={String(data.metrics.totalLeads)}
          />
          <StatCard
            icon={<CalendarCheck className="h-4 w-4 text-emerald-400" />}
            label="Demo Classes Booked"
            value={`${data.metrics.bookedCount} (${data.metrics.conversionRate}%)`}
          />
          <StatCard
            icon={<Clock className="h-4 w-4 text-amber-400" />}
            label="Auto Reminders (Sent / Scheduled)"
            value={`${data.metrics.sentAutomations} / ${data.metrics.pendingAutomations}`}
          />
          <StatCard
            icon={<IndianRupee className="h-4 w-4 text-emerald-400" />}
            label="Expected Course Fees"
            value={`₹${data.metrics.estimatedPipelineValue.toLocaleString('en-IN')}`}
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="font-semibold text-white">Recent Student Inquiries</h2>
            <div className="mt-3 space-y-2.5">
              {data.leads.length === 0 && (
                <p className="text-xs text-slate-400">No student inquiries yet.</p>
              )}
              {data.leads.map((lead) => (
                <div
                  key={lead.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">
                      {lead.studentName} <span className="text-slate-400">({lead.phone})</span>
                    </p>
                    <p className="text-slate-400">
                      {lead.courseInterest || 'General Inquiry'} • {lead.mode}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 font-medium text-emerald-300 uppercase">
                    {lead.stage}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="font-semibold text-white">Scheduled Follow-Ups & Reviews</h2>
            <div className="mt-3 space-y-2.5">
              {data.jobs.length === 0 && (
                <p className="text-xs text-slate-400">No scheduled follow-ups yet.</p>
              )}
              {data.jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">{formatJobLabel(job.jobType)}</p>
                    <p className="text-slate-400">
                      Scheduled: {new Date(job.scheduledFor).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium uppercase ${
                      job.status === 'sent'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : job.status === 'cancelled'
                          ? 'bg-slate-800 text-slate-500'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {job.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}
