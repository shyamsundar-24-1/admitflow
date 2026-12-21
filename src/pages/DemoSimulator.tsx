import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Send,
  ShieldCheck,
  Star,
  TrendingUp
} from 'lucide-react';
import type { DemoBooking, Institute, Lead } from '../types/domain';

interface SimMessage {
  role: 'student' | 'assistant';
  text: string;
}

export function DemoSimulator({
  slug,
  onNavigate
}: {
  slug: string;
  onNavigate: (to: string) => void;
}) {
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<SimMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [studentPhone] = useState(() => `+9198${Math.floor(10000000 + Math.random() * 89999999)}`);
  const [liveLead, setLiveLead] = useState<Lead | null>(null);
  const [booking, setBooking] = useState<DemoBooking | null>(null);
  const [reviewOutcome, setReviewOutcome] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/institutes/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const inst = data.institute as Institute;
        setInstitute(inst);
        setMessages([
          {
            role: 'assistant',
            text: `Namaste! Welcome to ${inst.name} (${inst.city}). Main aapka AI Admission Counselor hu — kisi bhi batch ki fees, timing, ya free demo class ke bare me poochiye!`
          }
        ]);
      })
      .catch(() => setNotFound(true));
  }, [slug]);

  async function sendMessage(text: string) {
    if (!text.trim() || !institute || sending) return;
    setMessages((prev) => [...prev, { role: 'student', text }]);
    setInput('');
    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instituteSlug: institute.slug,
          phone: studentPhone,
          message: text,
          channel: 'web_demo'
        })
      }).then((r) => r.json());
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
      if (res.lead) setLiveLead(res.lead);
      if (res.booking) setBooking(res.booking);
    } finally {
      setSending(false);
    }
  }

  async function testSmartReview(rating: number) {
    if (!booking) return;
    const res = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: booking.id,
        rating,
        feedback: rating >= 4 ? 'Great faculty!' : 'Demo batch timing felt rushed'
      })
    }).then((r) => r.json());
    setReviewOutcome(res.message);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center">
        <p className="text-lg font-semibold text-white">Demo institute "{slug}" not found.</p>
        <button
          onClick={() => onNavigate('/')}
          className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950"
        >
          Back to Command Center
        </button>
      </div>
    );
  }

  if (!institute) {
    return <div className="min-h-screen bg-slate-950 p-8 text-slate-400">Loading live demo...</div>;
  }

  const quickPrompts = [
    `${institute.courses[0]?.name || 'Batch'} ki fees aur timing kya hai?`,
    `Offline classes ${institute.city} me kahan hoti hain?`,
    institute.demoSlots[0] ? `${institute.demoSlots[0]} par demo book kar do` : 'Demo book kar do'
  ];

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
              <h1 className="font-bold text-white">{institute.name} — Live AI Demo</h1>
              <p className="text-xs text-slate-400">
                {institute.category} • {institute.address || institute.city}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(`/dashboard/${institute.slug}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" /> View Owner Dashboard
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-6 lg:grid-cols-5">
        {/* WhatsApp Simulator */}
        <section className="flex h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-800 bg-emerald-950/50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">{institute.name} Official AI</p>
              <p className="text-xs text-emerald-400">Replies in &lt;3 sec • Hinglish + English</p>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-300">
              24/7 Active
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-950/60 p-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'student' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'student'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-800 bg-slate-900 text-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="text-xs text-slate-400">AI Admission Counselor is typing...</div>
            )}
          </div>

          <div className="border-t border-slate-800 bg-slate-900/90 p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  onClick={() => void sendMessage(qp)}
                  className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300 hover:border-emerald-500/50 hover:text-white"
                >
                  {qp}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type like a student (e.g. 'Fees kitni hai?')"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>

        {/* Behind-the-Scenes Automation Panel */}
        <aside className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-sm font-semibold text-white">Behind the Scenes (Auto-Captured)</h2>
            <p className="mt-1 text-xs text-slate-400">
              Show the coaching owner how every WhatsApp chat automatically updates their pipeline:
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Lead Stage</span>
                <span className="font-semibold text-emerald-400 uppercase">
                  {liveLead?.stage || 'Waiting for inquiry'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Intent Score</span>
                <span className="font-semibold text-amber-300 uppercase">
                  {liveLead?.intentScore || '—'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">Course Detected</span>
                <span className="text-right font-medium text-white">
                  {liveLead?.courseInterest || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mode</span>
                <span className="font-medium text-white uppercase">{liveLead?.mode || '—'}</span>
              </div>
            </div>
          </div>

          {booking && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div className="flex items-center gap-2 text-emerald-300">
                <CalendarCheck className="h-5 w-5" />
                <h3 className="font-semibold">Demo Class Confirmed!</h3>
              </div>
              <p className="mt-2 text-xs text-slate-200">
                Slot: <strong>{booking.slotLabel}</strong> • Course: <strong>{booking.course}</strong>
              </p>
              <p className="mt-1 text-xs text-emerald-200/80">
                Auto-queued: 24h reminder, 2h reminder & post-demo Google Review trigger.
              </p>

              <div className="mt-4 border-t border-emerald-500/20 pt-3">
                <p className="text-xs font-medium text-white">Test Smart Google Review Router:</p>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => void testSmartReview(5)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                  >
                    <Star className="h-3.5 w-3.5" /> Simulate 5★
                  </button>
                  <button
                    onClick={() => void testSmartReview(2)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-amber-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Simulate 2★
                  </button>
                </div>
                {reviewOutcome && (
                  <p className="mt-2 rounded-lg bg-slate-950 p-2.5 text-xs text-slate-200">
                    {reviewOutcome}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h3 className="text-sm font-semibold text-white">Courses Loaded for {institute.name}</h3>
            <ul className="mt-3 space-y-2">
              {institute.courses.map((c) => (
                <li
                  key={c.name}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-white">{c.name}</p>
                    <p className="text-slate-400">
                      {c.duration} • Next: {c.nextBatch}
                    </p>
                  </div>
                  <span className="font-semibold text-emerald-400">{c.fee}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Ready for WhatsApp Cloud API & n8n
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
