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

## Update log — 20 Dec 2026 (big-family version)
Built while preparing a 249-person, 8-generation customer family (Dhyani). See RULES.md → "Decisions added 20 Dec 2026".

- `src/utils/csvImport.ts` — `No.` and `First Spouse (if married twice)` columns; links by No. for same-name people; second marriages (earlier spouse = `previous` union); new 6-row teaching template; tree title from eldest surname; `Family origin:` note → `treeSubtitle`.
- `src/utils/lineage.ts` — compact card sizes via `setCompactCards()`; `BIG_FAMILY_SIZE = 60`; wrapped rows (`planChildGroup`, `measureHeight`) for big families; "father only" children drawn under the father; married-in people never drawn as separate trees; generation labels use the top-most card.
- `src/components/TreeCanvas.tsx` — no folding UI; `With photos | Names only` switch; Figma-style zoom (5–300%, instant while scrolling); drag anywhere / click selects; faded lines in flat light grey when someone is selected; title + editable line under it; "Chart prepared for" card; generation labels only for small families.
- `src/components/MemberCard.tsx` — compact chip style (no photo, smaller padding/text).
- `src/App.tsx` — one Download / Print button → preview; Install in top bar; no Select/Hand; family name in top-left pill; search "Search a name…"; share pill; search jumps to the person.
- `src/components/Modals.tsx` — preview: A4 / A3, Save as image, no codes.
- `src/utils/pdfExport.ts` — compact 2-line list, A4/A3, generation thread + dots, "Chart prepared for" footer.
- `src/utils/pngExport.ts` — compact chips + wrapped-row lines + "Chart prepared for".
- `src/utils/googleSheets.ts` — keeps the line under the title (`treeSubtitle`, 3rd cell of the `__UNIONS__` row).
- `src/utils/storage.ts` — device-only settings: `family_tree_v1_prepared_for`, `family_tree_v1_names_only`.
- `src/components/SpreadsheetImportModal.tsx` — `No.` column in the import preview.
- `src/components/PWAUpdateBanner.tsx` — update notice only (Install moved to the top bar).

Measured on the 249-person family (Names only): whole tree 6,092 × 1,820 px (was 20,550 px wide); PDF 4 pages A4 / 2 pages A3 (was ~18).

### Known gaps
- Google sign-in needs the Firebase keys as GitHub secrets (`VITE_FIREBASE_*`) and the live domain in Firebase → Authorized domains.

### Next planned feature — private share link
- Sign in with Google once → "Share link" saves the tree online (Firebase, free tier) → link opens with the tree loaded, read-only, on any device.
- **Password protected**: the viewer enters a password; it stays valid on that device for 10–15 days, then must be entered again.
- **Reset by email** for a forgotten password.
- Only the signed-in owner can edit.

## Update log — v6 · 20 Dec 2026
- `lineage.ts` — tuck-in spacing for big families (`tuckInChildren`, keeps line bands clear); connector lines are drawn after placement from final positions (`connMeta`); compact chips 112 px; wider gap for two-wife couples; old HTML print-page builder removed.
- `TreeCanvas.tsx` — "Prev / 2nd" labels above compact cards; smaller marriage "+"; smaller hover hint; "Chart prepared for" fixed above the zoom bar; "?" Help menu; photo switch removed from the bottom bar.
- `MemberCard.tsx` — 24 px "+" buttons and smaller add-spouse ghost on compact chips.
- `App.tsx` — `APP_VERSION`; Names only for 60+ people or 5+ generations; Settings regrouped with Card style + version label; Restore moved to the data group; backup reminder after big imports; person drawer opens the preview; old print view / download box removed.
- `Modals.tsx` — Download / Print preview renders the real PDF with pdf.js; A4/A3; Full Tree / Only This Line; Save as image; Print and Download use the same file; file name and page count shown.
- `pdfExport.ts` — `buildFamilyTreePdf` (shared by preview, download, print); one family name; header link; promotional last page with QR; no small QR per page.
- `MobileTreeView.tsx` — no photo circles in Names only.
- `MemberDrawer.tsx` + `assets/sampleImages.ts` — "Download <Name>'s family PDF"; sample photos only for the example family.
- `package.json` — adds `pdfjs-dist` (PDF preview).
- Removed: `components/PrintView.tsx`, `components/DownloadConfirmModal.tsx`.

Measured (Dhyani, 249 people, Names only): whole tree 6,251 × 1,820 px with 112 px chips (6,664 px without tuck-in); PDF 5 pages A4 / 3 pages A3 including the promotional page. Tested in Chrome: import, Settings, Help menu, real-PDF preview, close-up chips and the phone view — no errors.

### Next planned (not built)
- Password-locked PDF file when downloading (type a password in the preview; the PDF file itself is locked).

## Update log — v7 · 20 Dec 2026 (private share links)
- New: `utils/shareCrypto.ts` (password lock), `utils/shareStore.ts` (Firestore: links, comments, 15-day remembered password), `components/ShareLinkModal.tsx` (owner: create / update / change password / stop sharing / read comments), `components/SharedTreeViewer.tsx` (viewer page), `firestore.rules`.
- `main.tsx` opens the viewer for `?family=` links; `App.tsx` adds Settings → "Share view-only link" and `APP_VERSION` v7; `TreeCanvas.tsx` gets `hideHelp`; `googleAuth.ts` exposes the Firebase app and signed-in id.
- Firebase setup: Firestore database (production mode, region asia-south1) + rules from `firestore.rules`.
- Tested: lock/unlock with the 249-person file (117 KB locked, names unreadable, wrong password refused); viewer page in Chrome on desktop and phone with a Firestore stand-in (password, view only, no edit, comment sent, download password required, preview). Live Firestore could not be reached from the build environment — first live test is done by the owner.
- Known limit: a viewer with the password can still take screenshots; the download lock stops normal users, not technical ones.

