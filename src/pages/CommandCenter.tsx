import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  Building2,
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  Play,
  Plus,
  Rocket,
  Send,
  Sparkles,
  Trash2,
  TrendingUp
} from 'lucide-react';
import type { Institute, OutreachProspect } from '../types/domain';

interface EnrichedProspect extends OutreachProspect {
  scripts: {
    demoLink: string;
    day1WhatsApp: string;
    day3FollowUp: string;
    day7FollowUp: string;
  };
}

interface HealthInfo {
  storageMode: string;
  llmConfigured: boolean;
  n8nConfigured: boolean;
  whatsappConfigured: boolean;
}

export function CommandCenter({ onNavigate }: { onNavigate: (to: string) => void }) {
  const [institutes, setInstitutes] = useState<Institute[]>([]);
  const [prospects, setProspects] = useState<EnrichedProspect[]>([]);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [tab, setTab] = useState<'outreach' | 'clients'>('outreach');
  const [selectedDay, setSelectedDay] = useState<Record<string, 'day1' | 'day3' | 'day7'>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cronResult, setCronResult] = useState<string | null>(null);

  // New Prospect / Personalized Demo Form
  const [pName, setPName] = useState('');
  const [pCity, setPCity] = useState('Indore');
  const [pCategory, setPCategory] = useState('JEE / NEET Coaching');
  const [pContact, setPContact] = useState('Director');
  const [pPhone, setPPhone] = useState('');
  const [pRating, setPRating] = useState('4.1');
  const [pCourse, setPCourse] = useState('Target Foundation Batch');
  const [pFee, setPFee] = useState('₹24,000');
  const [creating, setCreating] = useState(false);

  // New Client Modal state
  const [showAddClient, setShowAddClient] = useState(false);
  const [cName, setCName] = useState('');
  const [cOwner, setCOwner] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCourse, setCCourse] = useState('');
  const [cFee, setCFee] = useState('₹25,000');
  const [cRetainer, setCRetainer] = useState('5000');

  async function refreshAll() {
    const [instRes, outRes, healthRes] = await Promise.all([
      fetch('/api/institutes').then((r) => r.json()),
      fetch('/api/outreach').then((r) => r.json()),
      fetch('/api/health').then((r) => r.json())
    ]);
    setInstitutes(instRes.institutes || []);
    setProspects(outRes.prospects || []);
    setHealth(healthRes);
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  const activeMRR = institutes
    .filter((i) => i.status === 'active')
    .reduce((sum, i) => sum + i.monthlyRetainer, 0);
  const trialPotential = institutes
    .filter((i) => i.status === 'trial')
    .reduce((sum, i) => sum + i.monthlyRetainer, 0);
  const goalMRR = 20000;
  const progressPct = Math.min(100, Math.round((activeMRR / goalMRR) * 100));

  async function handleCreateProspect(e: FormEvent) {
    e.preventDefault();
    if (!pName.trim()) return;
    setCreating(true);
    try {
      await fetch('/api/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instituteName: pName,
          city: pCity,
          category: pCategory,
          contactName: pContact,
          phone: pPhone,
          googleRating: Number(pRating),
          courses: [
            {
              name: pCourse || 'Target Batch',
              duration: '6 Months',
              fee: pFee || '₹24,000',
              nextBatch: 'Monday 10:00 AM'
            }
          ]
        })
      });
      setPName('');
      setPPhone('');
      await refreshAll();
    } finally {
      setCreating(false);
    }
  }

  async function handleCreateClient(e: FormEvent) {
    e.preventDefault();
    if (!cName.trim()) return;
    await fetch('/api/institutes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cName,
        ownerName: cOwner || 'Director',
        ownerPhone: cPhone || '+919800000000',
        primaryCourse: cCourse || 'Main Target Batch',
        primaryFee: cFee || '₹25,000',
        monthlyRetainer: Number(cRetainer || 5000),
        status: 'active'
      })
    });
    setCName('');
    setCOwner('');
    setCPhone('');
    setShowAddClient(false);
    await refreshAll();
  }

  async function handleStageChange(prospectId: string, stage: OutreachProspect['stage']) {
    await fetch(`/api/outreach/${prospectId}/stage`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage })
    });
    await refreshAll();
  }

  async function handleDeleteProspect(prospectId: string) {
    await fetch(`/api/outreach/${prospectId}`, { method: 'DELETE' });
    await refreshAll();
  }

  async function handleRunCron() {
    const res = await fetch('/api/cron/run?force=true', { method: 'POST' }).then((r) => r.json());
    setCronResult(`Processed ${res.processed ?? 0} automated follow-ups & reminders.`);
  }

  function copyText(id: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">AdmitFlow AI</h1>
              <p className="text-xs text-slate-400">
                Zero-Leakage Admission & Review Engine for Coaching Institutes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {health && (
              <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-slate-300">
                Store: {health.storageMode} • AI: {health.llmConfigured ? 'LLM Live' : 'Hinglish Smart Engine'}
              </span>
            )}
            <button
              onClick={handleRunCron}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-2 font-medium text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/25"
            >
              <Play className="h-3.5 w-3.5" /> Run Follow-Up Cron
            </button>
            <button
              onClick={() => setShowAddClient(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" /> Onboard Paying Client
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {cronResult && (
          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <span>{cronResult}</span>
            <button onClick={() => setCronResult(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Revenue Tracker */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 md:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Monthly Recurring Revenue Goal (3–4 Clients)
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">₹{activeMRR.toLocaleString('en-IN')}</span>
                  <span className="text-sm text-slate-400">/ ₹{goalMRR.toLocaleString('en-IN')} target</span>
                </div>
              </div>
              <TrendingUp className="h-7 w-7 text-emerald-400" />
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Active retainers: ₹{activeMRR.toLocaleString('en-IN')}/mo • Trial pipeline: ₹
              {trialPotential.toLocaleString('en-IN')}/mo
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Your Closing Formula</p>
            <ol className="mt-2.5 space-y-1.5 text-sm text-slate-300">
              <li>1. Add coaching prospect below (30 sec)</li>
              <li>2. Send them their custom <code className="text-emerald-400">/demo</code> link</li>
              <li>3. Offer 15-day FREE trial → discuss minimal pricing</li>
            </ol>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 pb-2">
          <button
            onClick={() => setTab('outreach')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'outreach'
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Outreach & Personalized Demo Generator ({prospects.length})
          </button>
          <button
            onClick={() => setTab('clients')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'clients'
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Institutes & Live Dashboards ({institutes.length})
          </button>
        </div>

        {tab === 'outreach' ? (
          <div className="grid gap-6 lg:grid-cols-5">
            {/* Prospect Generator Form */}
            <form
              onSubmit={handleCreateProspect}
              className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-2"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h2 className="font-semibold text-white">Generate Custom Prospect Demo</h2>
              </div>
              <p className="text-xs text-slate-400">
                Enter any coaching institute from Google Maps. We auto-create a live AI demo branded for them + Day 1/3/7 WhatsApp scripts.
              </p>

              <div>
                <label className="text-xs text-slate-400">Institute Name *</label>
                <input
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Kalpvriksh IIT-JEE Academy"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-400">City</label>
                  <input
                    value={pCity}
                    onChange={(e) => setPCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Google Rating</label>
                  <input
                    value={pRating}
                    onChange={(e) => setPRating(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-400">Contact Name</label>
                  <input
                    value={pContact}
                    onChange={(e) => setPContact(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">WhatsApp Phone</label>
                  <input
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    placeholder="+9198260..."
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400">Category</label>
                <input
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-400">Main Course</label>
                  <input
                    value={pCourse}
                    onChange={(e) => setPCourse(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Course Fee</label>
                  <input
                    value={pFee}
                    onChange={(e) => setPFee(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Rocket className="h-4 w-4" />
                {creating ? 'Creating Demo...' : 'Create Personalized Demo + Pitch'}
              </button>
            </form>

            {/* Outreach Pipeline */}
            <div className="space-y-4 lg:col-span-3">
              {prospects.map((p) => {
                const activeDay =
                  selectedDay[p.id] ||
                  (p.stage === 'day3_sent' ? 'day3' : p.stage === 'day7_sent' ? 'day7' : 'day1');
                const activeScript =
                  activeDay === 'day3'
                    ? p.scripts.day3FollowUp
                    : activeDay === 'day7'
                      ? p.scripts.day7FollowUp
                      : p.scripts.day1WhatsApp;
                const cleanWa = p.phone.replace(/[^\d]/g, '');
                const waHref = `https://wa.me/${cleanWa}?text=${encodeURIComponent(activeScript)}`;
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-white">{p.instituteName}</h3>
                        <p className="text-xs text-slate-400">
                          {p.category} • {p.city} • {p.googleRating}★ ({p.reviewCount} reviews) • {p.phone || 'No phone'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={p.stage}
                          onChange={(e) =>
                            void handleStageChange(p.id, e.target.value as OutreachProspect['stage'])
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
                        >
                          <option value="queued">Queued</option>
                          <option value="day1_sent">Day 1 Sent</option>
                          <option value="day3_sent">Day 3 Follow-Up</option>
                          <option value="day7_sent">Day 7 Final</option>
                          <option value="trial_started">Trial Started</option>
                          <option value="closed_won">Closed Won</option>
                          <option value="closed_lost">Closed Lost</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProspect(p.id)}
                          title="Remove prospect"
                          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex gap-1.5">
                      {(['day1', 'day3', 'day7'] as const).map((dayKey) => (
                        <button
                          key={dayKey}
                          type="button"
                          onClick={() => setSelectedDay((prev) => ({ ...prev, [p.id]: dayKey }))}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                            activeDay === dayKey
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {dayKey === 'day1'
                            ? 'Day 1 (English)'
                            : dayKey === 'day3'
                              ? 'Day 3 (English)'
                              : 'Day 7 (Hindi)'}
                        </button>
                      ))}
                    </div>

                    <div className="mt-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs whitespace-pre-wrap text-slate-300">
                      {activeScript}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => onNavigate(`/demo/${p.slug}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Test Live Demo
                      </button>
                      <button
                        onClick={() => copyText(p.id, activeScript)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        {copiedId === p.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy Message
                          </>
                        )}
                      </button>
                      {cleanWa && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
                        >
                          <Send className="h-3.5 w-3.5" /> Send on WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {institutes.map((inst) => (
              <div key={inst.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-emerald-400">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{inst.name}</h3>
                      <p className="text-xs text-slate-400">
                        {inst.city} • {inst.courses.length} courses • ₹{inst.monthlyRetainer}/mo
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      inst.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {inst.status.toUpperCase()}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => onNavigate(`/demo/${inst.slug}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Open AI Demo
                  </button>
                  <button
                    onClick={() => onNavigate(`/dashboard/${inst.slug}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    <TrendingUp className="h-3.5 w-3.5" /> Client ROI Dashboard
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showAddClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleCreateClient}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-6"
          >
            <h3 className="text-lg font-bold text-white">2-Minute Client Onboarding</h3>
            <input
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Institute Name"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={cOwner}
                onChange={(e) => setCOwner(e.target.value)}
                placeholder="Owner Name"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <input
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                placeholder="Owner WhatsApp"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={cCourse}
                onChange={(e) => setCCourse(e.target.value)}
                placeholder="Main Course Name"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <input
                value={cFee}
                onChange={(e) => setCFee(e.target.value)}
                placeholder="Fee (e.g. ₹25,000)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <input
              value={cRetainer}
              onChange={(e) => setCRetainer(e.target.value)}
              placeholder="Monthly Retainer (₹)"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddClient(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Activate Client
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
