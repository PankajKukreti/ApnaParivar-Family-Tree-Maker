import { FamilyTreeData, MARITAL_LABELS } from '../types/family';
import {
  SelectionContext,
  buildPrintPages,
  getChildrenIdsForPerson,
  getLifespanText,
  getSpouseSummary,
} from '../utils/lineage';
import { AvatarCircle } from './AvatarCircle';

interface PrintViewProps {
  data: FamilyTreeData;
  generations: Record<string, number>;
  selection: SelectionContext;
  scope: 'full' | 'direct';
}

function toRoman(num: number): string {
  const pairs: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function PrintView({ data, generations, selection, scope }: PrintViewProps) {
  const { pdfTitle, pages } = buildPrintPages(data, generations, selection, scope);
  const totalCount =
    scope === 'direct' && selection.selectedId
      ? selection.highlightedPersonIds.size
      : Object.keys(data.people).length;
  const editionDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="print-only" aria-hidden="true">
      {pages.map((page) => (
        <section
          key={page.pageNumber}
          className="print-page p-6 font-sans text-[#1C1917] bg-white"
        >
          {/* Classic newspaper editorial masthead */}
          <header className="pb-2 mb-4 border-b-2 border-[#1C1917]">
            <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.12em] text-[#78746C] mb-1">
              <span>
                {scope === 'direct'
                  ? 'Family Archive · Direct Line Edition'
                  : 'Family Archive · Complete Edition'}
              </span>
              <span>{editionDate}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-[#1C1917] pb-1.5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917]">
                {pdfTitle}
              </h1>
              <span className="text-[11px] font-medium text-[#57534E] tabular-nums shrink-0">
                Page {page.pageNumber} of {page.totalPages}
              </span>
            </div>
          </header>

          <div className="space-y-5">
            {page.rows.map((row) => (
              <div key={`${page.pageNumber}_${row.gen}`} className="print-avoid-break">
                <div className="flex items-baseline justify-between border-b border-[#CFCBC2] pb-1 mb-2.5">
                  <h2
                    className={`font-display text-[11px] font-bold uppercase tracking-[0.08em] ${
                      row.isSelfRow ? 'text-[#14532D]' : 'text-[#1C1917]'
                    }`}
                  >
                    {toRoman(row.gen)} · {row.label}
                  </h2>
                  {row.isSelfRow && (
                    <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#3D6B50]">
                      Selected Generation
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-x-6 gap-y-2.5">
                  {row.people.map((person) => {
                    const kids = getChildrenIdsForPerson(data, person.id).length;
                    const spouseSummary = getSpouseSummary(data, person.id);
                    const life = getLifespanText(person);
                    const isSelf = person.id === selection.selectedId;
                    const prefix = [person.isLate ? 'LATE' : '', person.title ? person.title.toUpperCase() : '']
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <div
                        key={person.id}
                        className={`print-avoid-break flex items-center gap-2.5 py-2 border-b border-[#E5E3DD] ${
                          isSelf ? 'bg-[#F2F7F3] px-2 border-l-2 border-l-[#14532D]' : ''
                        }`}
                      >
                        <AvatarCircle person={person} size="sm" />
                        <div className="min-w-0">
                          {prefix && (
                            <p
                              className={`text-[8px] font-bold uppercase tracking-[0.08em] ${
                                person.isLate ? 'text-[#994B4B]' : 'text-[#78746C]'
                              }`}
                            >
                              {prefix}
                            </p>
                          )}
                          <p className="font-display text-[13px] font-bold leading-tight text-[#1C1917] truncate">
                            {person.name}
                            {person.nickname ? (
                              <span className="font-sans text-[10px] font-normal text-[#78746C] ml-1">
                                ({person.nickname})
                              </span>
                            ) : null}
                          </p>
                          {spouseSummary && (
                            <p className="text-[9.5px] text-[#44403C] truncate">{spouseSummary}</p>
                          )}
                          <p className="text-[9px] text-[#78746C] truncate tabular-nums">
                            {MARITAL_LABELS[person.maritalStatus]}
                            {person.hometown ? ` · ${person.hometown}` : ''}
                            {life && life !== 'Late' ? ` · ${life}` : ''}
                            {kids > 0 ? ` · ${kids} ${kids === 1 ? 'child' : 'children'}` : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <footer className="mt-6 pt-2 border-t border-[#D6D3CD] flex items-center justify-between text-[9px] text-[#78746C]">
            <span>
              Edition {editionDate} · {totalCount} Members
            </span>
            <span>Family Tree</span>
          </footer>
        </section>
      ))}
    </div>
  );
}
