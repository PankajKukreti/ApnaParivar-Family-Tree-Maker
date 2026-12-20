# PROJECT_HANDOFF.md — ApnaParivar: Family Tree Maker

## Overview & Credits
- **App Name:** `ApnaParivar: Family Tree Maker`
- **Creator:** **Pankaj Kukreti** (`https://github.com/PankajKukreti/`)
- **Runtime:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + `firebase` (Auth only for Google Sign-In) + `jspdf` + `qrcode`.
- **Data Safety:** Strictly dummy fictional example data in the public repository (`24` people + `24` unique local generated portraits). Zero Gemini/LLM calls, zero paid backend APIs, zero secret keys in source code.

## Architecture Map
- **Data & Lineage:**
  - `src/types/family.ts` — `Person`, `Union`, `FamilyTreeData`, `Suggestion`, `FeedbackEntry`.
  - `src/data/sampleFamily.ts` & `src/assets/sampleImages.ts` — 24 fictional members wired 1-to-1 to 24 unique generated portraits in `src/assets/images/`.
  - `src/utils/lineage.ts` — Topological generations, branch color themes, card/capsule layout, rounded arrow paths, print page pagination.
  - `src/utils/relationships.ts` — Plain-English relationship finder and upcoming birthdays/dates.
  - `src/utils/storage.ts` — Browser auto-save (`family_tree_v1_*` keys preserved), image compression, sanitization, validation, backup export.
- **Google Sign-In & Sheets Backup:**
  - `src/utils/googleAuth.ts` — Client-side Firebase Auth Google Sign-In with **in-memory-only** access token caching (`drive.file` + `spreadsheets` scopes).
  - `src/utils/googleSheets.ts` — Finds/creates **`ApnaParivar Family Trees`**, supports multiple tabs (one per family tree), lossless `__UNIONS__` footer row, manual elder sheet edits, `peekTabLastUpdated` check, `GoogleAuthExpiredError` handling.
  - `src/components/GoogleSheetsModal.tsx` — Sign-in UI, animated roots SVG, tab switcher, `+ New Tab`, save/load confirmation boxes.
- **Exports:**
  - `src/utils/pdfExport.ts` & `src/components/PrintView.tsx` — Landscape multi-page PDF with circular portraits/vector silhouettes and scannable QR code.
  - `src/utils/pngExport.ts` — High-res PNG export for WhatsApp sharing.
- **UI Components:**
  - `src/App.tsx` — Responsive shell coordinating desktop canvas, mobile thread view, top bar, search-to-add, undo/redo, universal Share, and modal state.
  - `src/components/ApnaParivarLogo.tsx` — Clean wordmark only (no tree icon).
  - `src/components/TreeCanvas.tsx` & `src/components/MemberCard.tsx` — Desktop interactive dot-grid canvas (distinct Edit Mode ivory tint, reliable `fitTree()` centering, settle timer).
  - `src/components/MobileTreeView.tsx` — Purpose-built vertical Family Thread feed for screens `< 768px`.
  - `src/components/MemberDrawer.tsx` — Right-side drawer on desktop, bottom sheet on mobile.
  - `src/components/QuickStartModal.tsx` — 3-screen photo-illustrated Quick Start guide (**Skip/Explore** glides into Settings; **Add Family** fades directly into desktop Starter Wizard).
  - `src/components/StarterTreeWizardModal.tsx` — Desktop-focused 3-step Starter Tree Wizard (2–3 starter generations, unlimited expansion afterward, full Undo support).
  - `src/components/DownloadConfirmModal.tsx` — PDF vs. PNG confirmation prompt.
  - `src/components/QuickAddFromSearchModal.tsx` — Search → not found → quick add with duplicate check and relationship selector.
  - `src/components/FamilyToolsModal.tsx` — Relationship Finder & Birthdays/Dates tabs.
  - `src/components/SpreadsheetImportModal.tsx` — CSV / Excel import with template helper.
  - `src/components/Modals.tsx`, `src/components/GuidePage.tsx`, `src/components/PWAUpdateBanner.tsx`.

## Security & Pre-GitHub Audit Summary
- **No Paid APIs / Zero Billing Risk:** Audited `src/`, `index.html`, `metadata.json`, and `.env.example` — zero imports or calls to `@google/genai`, Gemini, or any paid API.
- **Public Firebase Web Config Only:** `firebase-applet-config.json` contains only standard client-side public identifiers for free Google Sign-In. After deploying to GitHub Pages/Vercel/Netlify, restrict the browser key by HTTP referrer in Google Cloud Console and add the live domain under Firebase Auth → Authorized domains.
- **Platform Metadata Note:** `metadata.json` keeps `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]` as required by the AI Studio build environment; no server-side Gemini code is used or required when self-hosting.
