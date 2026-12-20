import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'Where is my family tree saved?',
    a: 'Everything saves automatically on this device. No account or paid service is needed. Open Settings anytime to download your tree as a safe copy or upload it on another device.',
  },
  {
    q: 'How do I highlight parents, grandparents, and great-grandparents?',
    a: 'Click any person card to light up their family line all the way to the top. The row labels and relationship tags update automatically from that person’s point of view.',
  },
  {
    q: 'How do I zoom and move around without zooming the browser?',
    a: 'Use your mouse wheel or two fingers to move across the canvas, and Ctrl + scroll (or pinch) to zoom smoothly into the tree only. You can also switch to the Hand tool (H) or hold Space while dragging.',
  },
  {
    q: 'How does printing work for a big family tree?',
    a: 'Printing uses clean, ink-friendly pages capped at 4 generations per page with crisp step-lines and generation markers on the right. Continuation pages repeat the joining row, and the saved PDF is named after the selected person.',
  },
  {
    q: 'Can I search by nickname or find Late elders?',
    a: 'Yes. Press / or click Search in the bottom bar, then type a full name, title, nickname, city, or Late to jump straight to that person.',
  },
  {
    q: 'How do View only and Edit Mode work?',
    a: 'View only lets relatives explore, search, copy details, print, and send suggested corrections without changing the tree. Switch to Edit Mode to add spouses and kids, upload photos, undo changes, and review suggestions.',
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
                  <p className="pb-4 text-sm text-[#66635E] leading-relaxed max-w-2xl">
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
