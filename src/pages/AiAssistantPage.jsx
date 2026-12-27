import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { askAiAssistant } from '../services/eventService';

const STUDENT_PROMPTS = [
  'What upcoming technical or team events are available?',
  'Check my registration status and event passes',
  'What are the team registration rules and deadlines?',
  'Show my issued certificates',
  'Are there any latest campus announcements?',
];

const ADMIN_PROMPTS = [
  'Give me a registration and pending approval summary',
  'Which events are approaching capacity?',
  'Summarize attendance and event feedback statistics',
  'Are there any scheduling conflicts in upcoming bookings?',
];

export default function AiAssistantPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'organizer';
  const starterPrompts = isAdmin ? ADMIN_PROMPTS : STUDENT_PROMPTS;

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: isAdmin
        ? `Hi ${user?.name || 'Admin'}! Ask me about pending approvals, events nearing capacity, attendance rates, feedback summaries, or scheduling conflicts.`
        : `Hi ${user?.name || 'there'}! Ask me about upcoming campus events, team registration rules, schedules, your registration status, QR passes, certificates, or announcements.`,
      links: [],
      requiresConfirmation: false,
      unavailableInfo: [],
      engine: '',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState(null);

  async function sendQuery(text) {
    const clean = String(text || '').trim();
    if (!clean || loading) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askAiAssistant(clean);
      if (res?.quota) setQuota(res.quota);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res?.answer || 'No response available.',
          links: Array.isArray(res?.links) ? res.links : [],
          requiresConfirmation: Boolean(res?.requiresConfirmation),
          unavailableInfo: Array.isArray(res?.unavailableInfo)
            ? res.unavailableInfo
            : [],
          engine: res?.engine || '',
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Unable to process your request right now.',
          links: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Sparkles className="h-3.5 w-3.5" />
            Role-Scoped Campus AI
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Eventify Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Grounded directly in live MongoDB records for your {user?.role} account. Sensitive actions require explicit confirmation.
          </p>
        </div>

        {quota && (
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Daily AI Quota: {quota.remaining} / {quota.limit} left
          </div>
        )}
      </div>

      {/* Starter prompts */}
      <div className="flex flex-wrap gap-2">
        {starterPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendQuery(prompt)}
            disabled={loading}
            className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="max-h-[32rem] min-h-[20rem] space-y-4 overflow-y-auto p-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : msg.isError
                        ? 'border border-red-200 bg-red-50 text-red-700'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>

                  {msg.requiresConfirmation && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Action not auto-executed — confirm inside the linked page.
                    </div>
                  )}

                  {msg.unavailableInfo?.length > 0 && (
                    <p className="mt-2 text-[11px] font-medium text-slate-500">
                      Missing records noted: {msg.unavailableInfo.join('; ')}
                    </p>
                  )}

                  {msg.links?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {msg.links.map((lk) => (
                        <Link
                          key={`${lk.to}-${lk.label}`}
                          to={lk.to}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          {lk.label}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.engine && (
                    <p className="mt-2 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                      Engine: {msg.engine}
                    </p>
                  )}
                </div>

                {isUser && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Querying Eventify records...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about events, registrations, passes, capacity, feedback, or conflicts..."
            maxLength={600}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
