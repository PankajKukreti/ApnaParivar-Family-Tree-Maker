import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { FamilyTreeData, Gender } from '../types/family';
import {
  ParsedSpreadsheetRow,
  buildTreeFromSpreadsheetRows,
  downloadSpreadsheetTemplate,
  parseSpreadsheetCsv,
  revalidateSpreadsheetRows,
} from '../utils/csvImport';

interface SpreadsheetImportModalProps {
  currentTitle: string;
  onImportTree: (nextTree: FamilyTreeData) => void;
  onClose: () => void;
}

export function SpreadsheetImportModal({
  currentTitle,
  onImportTree,
  onClose,
}: SpreadsheetImportModalProps) {
  const [rows, setRows] = useState<ParsedSpreadsheetRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const res = parseSpreadsheetCsv(text);
      if (res.error) {
        setError(res.error);
        setRows([]);
        return;
      }
      setFileName(file.name);
      setRows(res.rows);
    } catch {
      setError('Could not read that file. Please make sure it is saved as .csv.');
    }
  };

  const updateRow = (index: number, patch: Partial<ParsedSpreadsheetRow>) => {
    setRows((prev) =>
      revalidateSpreadsheetRows(
        prev.map((r, i) => (i === index ? { ...r, ...patch } : r))
      )
    );
  };

  const activeRows = rows.filter((r) => !r.skip);
  const validReadyCount = activeRows.filter((r) => r.name.trim().length > 0).length;
  const rowsWithIssues = activeRows.filter((r) => r.issues.length > 0).length;
  const missingNameCount = activeRows.filter((r) => !r.name.trim()).length;

  const handleConfirmImport = () => {
    if (validReadyCount === 0) return;
    const nextTree = buildTreeFromSpreadsheetRows(rows, currentTitle);
    onImportTree(nextTree);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Import from Spreadsheet"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E0] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E5E5E0]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#14532D]" />
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Spreadsheet Template &amp; Import
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#66635E] hover:bg-[#F4F0E8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Step 1 & 2 Simple Instructions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2">
              <p className="text-xs font-semibold text-[#1C1917]">Step 1 · Download template</p>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Opens directly in Excel, Google Sheets, or Numbers. Comes with 2 example rows so anyone can fill it in easily.
              </p>
              <button
                type="button"
                onClick={downloadSpreadsheetTemplate}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#D4D3CC] hover:border-[#14532D] text-xs font-semibold text-[#1C1917] flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#14532D]" />
                Download Template (.csv)
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F7F4] border border-[#E5E5E0] space-y-2">
              <p className="text-xs font-semibold text-[#1C1917]">Step 2 · Upload &amp; check</p>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Save your sheet as <strong>.csv</strong> and upload it here. We&apos;ll flag anything messy for you to fix before importing.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  if (fileRef.current) fileRef.current.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {fileName ? 'Upload Different File' : 'Upload Spreadsheet (.csv)'}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Smart Check Preview Table */}
          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF5F0] text-[#14532D] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validReadyCount} ready
                  </span>
                  {rowsWithIssues > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {rowsWithIssues} {rowsWithIssues === 1 ? 'note' : 'notes'} to review
                    </span>
                  )}
                  {fileName && <span className="text-[#78746C] truncate max-w-[180px]">{fileName}</span>}
                </div>
                <span className="text-[11px] text-[#78746C]">
                  You can edit names right here or skip a row. Undo works after import.
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E5E5E0]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#F7F7F4] text-[#57544F] font-semibold border-b border-[#E5E5E0]">
                    <tr>
                      <th className="py-2.5 px-2.5 w-10">Use</th>
                      <th className="py-2.5 px-2.5 w-14" title="Only needed when two people share a name">No.</th>
                      <th className="py-2.5 px-2.5">Name</th>
                      <th className="py-2.5 px-2.5 w-24">Gender</th>
                      <th className="py-2.5 px-2.5">Father</th>
                      <th className="py-2.5 px-2.5">Mother</th>
                      <th className="py-2.5 px-2.5">Spouse</th>
                      <th className="py-2.5 px-2.5">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {rows.map((r, idx) => {
                      const hasProblem = !r.skip && !r.name.trim();
                      const hasNote = !r.skip && r.issues.length > 0;
                      return (
                        <tr
                          key={r.rowNumber}
                          className={
                            r.skip
                              ? 'opacity-45 bg-[#FAFAFA]'
                              : hasProblem
                                ? 'bg-[#FEF2F2]/60'
                                : hasNote
                                  ? 'bg-[#FFFBEB]/45'
                                  : 'bg-white'
                          }
                        >
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="checkbox"
                              checked={!r.skip}
                              onChange={(e) => updateRow(idx, { skip: !e.target.checked })}
                              aria-label={`Include row ${r.rowNumber}`}
                              className="w-4 h-4 accent-[#14532D] mt-1.5 cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="text"
                              value={r.personNo}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { personNo: e.target.value })}
                              aria-label={`No. for row ${r.rowNumber}`}
                              className="w-12 px-1.5 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="text"
                              value={r.name}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { name: e.target.value })}
                              placeholder="Required"
                              className="w-full min-w-[120px] px-2 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <select
                              value={r.gender}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { gender: e.target.value as Gender })}
                              className="w-full px-1.5 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                            >
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                            </select>
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="text"
                              value={r.fatherName}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { fatherName: e.target.value })}
                              className="w-full min-w-[100px] px-2 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="text"
                              value={r.motherName}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { motherName: e.target.value })}
                              className="w-full min-w-[100px] px-2 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top">
                            <input
                              type="text"
                              value={r.spouseName}
                              disabled={r.skip}
                              onChange={(e) => updateRow(idx, { spouseName: e.target.value })}
                              className="w-full min-w-[100px] px-2 py-1 rounded-lg border border-[#E5E5E0] bg-white text-xs"
                            />
                          </td>
                          <td className="py-2 px-2.5 align-top text-[11px] leading-snug max-w-[180px]">
                            {r.skip ? (
                              <span className="text-[#78746C]">Skipped</span>
                            ) : r.issues.length === 0 ? (
                              <span className="text-[#14532D] font-medium">Looks good</span>
                            ) : (
                              <span className={hasProblem ? 'text-[#991B1B]' : 'text-[#92400E]'}>
                                {r.issues[0]}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-[#E5E5E0] bg-[#FAF9F7]">
          <p className="text-xs text-[#66635E]">
            {missingNameCount > 0
              ? 'Fill or uncheck rows with missing names before importing.'
              : rows.length > 0
                ? 'This replaces the current view cleanly — click Undo anytime to restore.'
                : 'Tip: Download the template, edit in Excel, and save as CSV.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl border border-[#E5E5E0] bg-white text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={validReadyCount === 0 || missingNameCount > 0}
              onClick={handleConfirmImport}
              className="min-h-[42px] px-5 rounded-xl bg-[#14532D] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
            >
              Import {validReadyCount > 0 ? `${validReadyCount} People` : 'Family Tree'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
