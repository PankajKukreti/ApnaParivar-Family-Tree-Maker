import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: 'Is ApnaParivar free?',
    a: (
      <>
        <strong className="font-semibold text-[#1C1917]">Yes, free forever.</strong> No subscription, no ads, and no paid features — you can also back up privately to your own Google Sheet at zero cost.
      </>
    ),
  },
  {
    q: 'Where is my family tree saved?',
    a: (
      <>
        Everything saves <strong className="font-semibold text-[#1C1917]">automatically on this device</strong>. No account is needed. Sign in with Google inside the <strong className="font-semibold text-[#1C1917]">☰ Menu</strong> anytime to back it up to your own private Google Sheet.
      </>
    ),
  },
  {
    q: 'Is my family data private?',
    a: (
      <>
        <strong className="font-semibold text-[#1C1917]">Yes.</strong> Your family tree never goes to a public database. When you create a shared view-only link, it is <strong className="font-semibold text-[#1C1917]">locked with your password</strong> before leaving your phone, and private notes starting with “Check:” are removed automatically.
      </>
    ),
  },
  {
    q: 'How do I highlight parents, grandparents, and great-grandparents?',
    a: (
      <>
        <strong className="font-semibold text-[#1C1917]">Tap any person</strong> to highlight their family line and fade everyone else to grey. Pin yourself with <strong className="font-semibold text-[#1C1917]">This is me</strong> to see labels like <strong className="font-semibold text-[#1C1917]">Father</strong> and <strong className="font-semibold text-[#1C1917]">Your grandfather</strong>.
      </>
    ),
  },
  {
    q: 'How does PDF download work?',
    a: (
      <>
        Every download creates a clean <strong className="font-semibold text-[#1C1917]">A4 landscape PDF</strong> with a faint watermark, a QR code on every page, and an optional <strong className="font-semibold text-[#1C1917]">open password</strong>. <strong className="font-semibold text-[#1C1917]">Printing is allowed</strong> for anyone with the password, while editing and copying stay blocked.
      </>
    ),
  },
  {
    q: 'Can I search by nickname or find Late elders?',
    a: (
      <>
        <strong className="font-semibold text-[#1C1917]">Yes.</strong> Type a full name, nickname, city, or <strong className="font-semibold text-[#1C1917]">Late</strong> in the search bar to jump straight to that person.
      </>
    ),
  },
  {
    q: 'How do View only and Edit Mode work?',
    a: (
      <>
        <strong className="font-semibold text-[#1C1917]">View only</strong> lets family explore, search, and send notes without accidentally changing anything. Switch to <strong className="font-semibold text-[#1C1917]">Edit Mode</strong> to add relatives, upload photos, and undo changes anytime.
      </>
    ),
  },
];

export function FaqSection({ embedded = false }: { embedded?: boolean }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className={embedded ? 'w-full' : 'w-full max-w-4xl mx-auto no-print pt-8 pb-4'}
    >
      <h2 id="faq-heading" className="font-display text-xl font-semibold text-[#1C1917] mb-3">
        Frequently Asked Questions
      </h2>
      <div className="divide-y divide-[#E5E5E0] border-t border-b border-[#E5E5E0]">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full min-h-[48px] py-3.5 text-left flex items-center justify-between gap-4 text-sm font-medium text-[#1C1917] hover:text-[#14532D] cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-[#66635E] smooth-500 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <div className="faq-accordion" data-open={isOpen}>
                <div className="faq-accordion-inner">
                  <p className="pb-4 text-sm text-[#57544F] leading-relaxed max-w-2xl">
                    {item.a}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
