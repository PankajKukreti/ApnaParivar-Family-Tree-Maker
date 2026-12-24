import React, { useState } from 'react';
import { CheckCircle2, Copy, Mail, RotateCcw } from 'lucide-react';
import { openFeedbackEmail } from '../utils/i18n';
import { copyToClipboard, sanitizeText } from '../utils/storage';

interface FeedbackSectionProps {
  compact?: boolean;
  embedded?: boolean;
}

export function FeedbackSection({ compact = false, embedded = false }: FeedbackSectionProps) {
  const [category, setCategory] = useState<'suggestion' | 'bug' | 'general'>('suggestion');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ category: 'suggestion' | 'bug' | 'general'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (honeypot) return;
    const clean = sanitizeText(message, 400);
    if (clean.length < 5) {
      setError('Please write a short note first.');
      return;
    }
    openFeedbackEmail(category, clean);
    setSent({ category, message: clean });
    setMessage('');
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!sent) return;
    const label = sent.category.charAt(0).toUpperCase() + sent.category.slice(1);
    const ok = await copyToClipboard(`[${label}] ${sent.message}`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className={compact || embedded ? 'w-full' : 'w-full max-w-4xl mx-auto no-print py-8'}
    >
      {!compact && (
        <div className="mb-5">
          <h2 id="feedback-heading" className="font-display text-2xl font-semibold text-[#1C1917] mb-1.5">
            Feedback
          </h2>
          <p className="text-sm text-[#66635E] leading-relaxed">
            Found something confusing or have an idea? Send it straight to Pankaj.
          </p>
        </div>
      )}

      {sent ? (
        <div className="rounded-2xl bg-[#F2F8F4] border border-[#CBE0D1] p-5 sm:p-6 text-center space-y-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white border border-[#CBE0D1] text-[#14532D] flex items-center justify-center mx-auto shadow-2xs">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-[#1C1917]">
              Thank you for your feedback!
            </h3>
            <p className="text-xs sm:text-sm text-[#4F5D52] leading-relaxed max-w-md mx-auto">
              Your email app should open with your message ready to send. If it didn&rsquo;t open, copy it below.
            </p>
          </div>
          <div className="rounded-xl bg-white border border-[#DCE8E0] px-3.5 py-2.5 text-left text-xs text-[#1C1917] whitespace-pre-wrap max-w-md mx-auto">
            {sent.message}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[42px] px-4 rounded-xl bg-white border border-[#CBE0D1] hover:bg-[#FAFBF9] text-xs font-semibold text-[#14532D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied!' : 'Copy message'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(null);
                setError(null);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Write another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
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
                className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${
                  category === cat
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-[#FAF9F7] text-[#44403C] border-[#E5E5E0] hover:bg-[#F2F0EA]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <textarea
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError(null);
            }}
            maxLength={400}
            rows={4}
            placeholder="What worked well or what should we improve?"
            className="w-full px-4 py-3 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F7] focus:bg-white text-sm resize-none focus:outline-none focus:border-[#14532D]"
          />
          {error && <p className="text-xs text-[#991B1B]">{error}</p>}
          <button
            type="submit"
            disabled={message.trim().length < 5}
            className="btn-disabled-clean min-h-[44px] px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] inline-flex items-center gap-2 cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            Send feedback
          </button>
        </form>
      )}
    </section>
  );
}
