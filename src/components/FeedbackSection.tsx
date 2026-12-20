import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { FeedbackEntry } from '../types/family';
import {
  STORAGE_KEYS,
  checkCooldown,
  generateId,
  loadFeedback,
  markCooldown,
  sanitizeText,
  saveFeedback,
} from '../utils/storage';

interface FeedbackSectionProps {
  compact?: boolean;
  embedded?: boolean;
}

export function FeedbackSection({ compact = false, embedded = false }: FeedbackSectionProps) {
  const [category, setCategory] = useState<'suggestion' | 'bug' | 'general'>('suggestion');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [savedCount, setSavedCount] = useState(() => loadFeedback().length);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (honeypot) return;
    const wait = checkCooldown(STORAGE_KEYS.LAST_FEEDBACK_TS, 20000);
    if (wait > 0) {
      setStatus({ kind: 'err', text: `Please wait ${wait}s before sending again.` });
      return;
    }
    const clean = sanitizeText(message, 400);
    if (clean.length < 5) {
      setStatus({ kind: 'err', text: 'Please write a short note first.' });
      return;
    }
    const entry: FeedbackEntry = {
      id: generateId('fb'),
      category,
      message: clean,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...loadFeedback()];
    const result = saveFeedback(next);
    if (!result.ok) {
      setStatus({ kind: 'err', text: result.error || 'Could not save your note.' });
      return;
    }
    markCooldown(STORAGE_KEYS.LAST_FEEDBACK_TS);
    setMessage('');
    setSavedCount(next.length);
    setStatus({ kind: 'ok', text: 'Thanks — your note is saved on this device.' });
  };

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className={compact || embedded ? 'w-full' : 'w-full max-w-4xl mx-auto no-print py-8'}
    >
      {!compact && (
        <>
          <h2 id="feedback-heading" className="font-display text-xl font-semibold text-[#1C1917] mb-1">
            Feedback
          </h2>
          <p className="text-sm text-[#66635E] mb-4">
            Share an idea or report something that felt confusing. Saved privately on this device.
          </p>
        </>
      )}
      <form onSubmit={handleSubmit} className={compact ? 'space-y-3' : 'bg-[#F7F7F5] border border-[#E5E5E0] rounded-2xl p-4 space-y-3'}>
        <input
          type="text"
          name="company_url"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <div className="flex flex-wrap gap-2">
          {(['suggestion', 'bug', 'general'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium capitalize border cursor-pointer ${
                category === cat
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-white text-[#44403C] border-[#E5E5E0] hover:bg-[#F7F7F5]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={400}
          rows={3}
          placeholder="What worked well or what should we improve?"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E0] bg-white text-sm resize-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Save Note
          </button>
          {savedCount > 0 && (
            <span className="text-xs text-[#66635E] tabular-nums">
              {savedCount} saved
            </span>
          )}
        </div>
        {status && (
          <p className={`text-xs ${status.kind === 'ok' ? 'text-[#14532D]' : 'text-[#991B1B]'}`}>
            {status.text}
          </p>
        )}
      </form>
    </section>
  );
}
