# PROJECT_HANDOFF.md — ApnaParivar: Family Tree Maker

> ## **LIVE WORKING LINK**
> # **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

- **Current Version:** `v11.0 · 24 Dec 2026`
- **Creator:** Pankaj Kukreti (`https://github.com/PankajKukreti/`)
- **Repository:** `https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker`
- **Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `lucide-react` + Firebase (Google Sign-In + encrypted Firestore share links) + `jspdf` + `pdfjs-dist` + `qrcode`.
- **Cost & Safety:** 100% free tier. Zero paid APIs, zero Gemini/LLM calls, zero hardcoded secrets. Only fictional demo data (`24` people + `24` generated portraits) is stored in the public repo.

---

## Simple File Map

### Core Data & Helpers (`src/utils/`)
- `lineage.ts` — Generations, branch colors, compact/full card sizing (`setCompactCards`), wrapped rows for big families, selection highlighting, **`getSearchRelationHint`** (`s/o`, `d/o`, `h/o`, `w/o`).
- `csvImport.ts` — Excel/CSV parser with `No.` + `First Spouse (if married twice)` columns, duplicate warnings, and separate `"Not Known"` placeholders (never merged).
- `relationships.ts` — Plain-English relationship finder & birthdays/dates.
- `storage.ts` — Browser auto-save (`family_tree_v1_*`), image compression, JSON backup export (delayed URL revoke), `clearPrivateStorageKeys()`.
- `googleAuth.ts` — Client-side Google Sign-In, in-memory-only access token (`drive.file` + `spreadsheets`), redirect fallback + hostname-aware error messages.
- `googleSheets.ts` — Multi-tab **`ApnaParivar Family Trees`** workbook sync, `peekTabLastUpdated()`, `clearSavedSheetLink()`.
- `shareCrypto.ts` & `shareStore.ts` — AES-256-GCM password lock (PBKDF2 210k) and Firestore storage for private `?family=` links, comments, and copy requests.
- `pdfExport.ts` — Shared A4 landscape PDF generator (watermark, QR code in every footer + promo last page, optional password lock with print allowed).
- `pngExport.ts` — High-resolution PNG chart helper.
- `i18n.ts` — Offline **English | हिन्दी** strings and click-only feedback email helper.

### Main Screens & Components (`src/components/`)
- `src/App.tsx` — App shell (`APP_VERSION = 'v11.0 · 24 Dec 2026'`), desktop/mobile routing, search dropdown, `desktopProfileOpen` guard, `treeResetKey`, auto-check Drive prompt on all sign-ins, centered Blank/Reset confirms, undo/redo, safe sign-out cleanup.
- `TreeCanvas.tsx` — Desktop interactive dot-grid canvas, **text-readability `100%` baseline zoom**, 2-pass SVG connector layering, top title bar clearance, bottom-right `With photos | Names only` toggle, Edit Mode `Chart prepared for` box.
- `MemberCard.tsx` — Normal photo card and compact names-only chip.
- `MobileTreeView.tsx` — Vertical scrolling Family Thread view for phones (`< 768px`), edge-swipe to open Menu, generation chips, `My line / Everyone` switch.
- `MemberDrawer.tsx` — Desktop right-side drawer / mobile unified flush bottom sheet (`peek` & `full`), symmetric 2-column actions, Grandparents above Parents, swipeable photo lightbox.
- `MobileMenuDrawer.tsx` — Unified **`☰` Menu** with top-row **`↻ Update`** beside **`English | हिन्दी`** and clean credit/version footer.
- `FestivalOverlay.tsx` — Lightweight auto-dated 3-day seasonal overlay (Christmas snow, New Year sparkles, Diwali glow, Holi, Eid, Independence Day) with 1-tap dismiss.
- `GoogleSheetsModal.tsx` — Clean dropdown workbook selector, inline hostname-aware auth errors, redirect/copy-link fallbacks.
- `ShareLinkModal.tsx` — Owner setup for private view-only share links, comments inbox, and copy requests.
- `SharedTreeViewer.tsx` — Read-only viewer for `?family=` links (desktop & mobile parity, search-only highlight + `s/o` hints).
- `Modals.tsx` — All dialogs with real swipe-down-to-close on mobile (`ModalFrame`), plus **`PrintPreviewModal`** (scope-synced title, compact inline **Generate** memorable 5–6 char code, remembered on-device, low-res protected `<canvas>` previews).
- `QuickStartModal.tsx`, `StarterTreeWizardModal.tsx`, `FamilyToolsModal.tsx` (now includes **`Quiz`** tab), `SpreadsheetImportModal.tsx` (Upload first, Template second, 50/50 bottom bar), `QuickAddFromSearchModal.tsx`, `GuidePage.tsx`, `PWAUpdateBanner.tsx`, `ErrorBoundary.tsx`.

---

## Recent Release Summary

### `v11.0 · 24 Dec 2026` *(Current Live Target)*
- **Dynamic PDF title & memorable codes:** Modal header and rendered PDF title match **Full Tree** vs **Only This Line**; **Generate** creates short 5–6 char codes (`PAN92` / `PAN26`) remembered locally (`family_tree_v1_last_pdf_pw`) while keeping internal edit-lock strong; inline password bar + keyboard blur on Done + autofill-suppression hints.
- **Clean screens & real sheet swipes:** Real touch swipe-down on every `ModalFrame` mobile sheet; Import puts **Upload spreadsheet** first, **Download template** second, and 50/50 **Cancel / Import** buttons; Menu removes `"Language"` word and moves compact **`↻ Update`** beside **`English | हिन्दी`**; Share Link trims duplicate helper lines; Quick Start uses `"Tap"`.
- **3-day Festival Overlay & 1-tap Quiz:** Auto on/off seasonal particles & dismissible greeting (`FestivalOverlay.tsx`, Christmas live Dec 24–26); added **`Quiz`** tab in `FamilyToolsModal`; updated `README.md`, `RULES.md` (with 1-page style guide), `vite.config.ts`, and `apnaparivar-cache-v14`.

### `v10.3 · 23 Dec 2026`
- **Clarity & neutral disabled buttons:** Added `.btn-disabled-clean` (`#E7E5E0`, no half-faded green) with short inline hints on Share, Import, PDF Download, and Feedback.
- **Feedback, Family Notes & PDF security:** Standalone Feedback card below FAQ with honest **Send feedback** email flow + **Thank you!** screen (`Copy message` / `Write another`). Empty Family Notes now offers **+ Add a note** and **Share link for feedback**. PDF downloads now require a 4+ char password (or **Generate**).
- **Clear modals, Edit mode & Drive check:** Simplified `ShareLinkModal` (`Copy link` + `Share`, `Update` + `Messages`, clear `Delete link`), trimmed `SpreadsheetImportModal`, merged Quick Start Step 3 into **Get started**, centered **Start Blank Tree** / **Reset to Example** popups, clear **`Edit`** vs **`● Editing`** + **`Done editing`** labels, fixed Gen 1 2+ word family naming, and Drive auto-check on all sign-ins (with calm *"no saved tree yet — syncing hasn't started"* notice).
- **Mobile polish & update-loop safety:** Search blurs keyboard before scrolling with retries, smooth tab glide & sheet slide-up/swipe-down, clean profile cover clearance, hidden 0-children row, flat grey inactive mobile branch rails, `44px` red **Sign out**, and update/crash-loop protection banner (`apnaparivar-cache-v13`).

### `v10.2 · 22 Dec 2026`
- **Always-centered tree rule:** `TreeCanvas` clamps against actual visible card bounds and auto-recenters via `treeResetKey` on sign-out/reset, Drive load, imports, blank tree, starter tree, large tree-size jumps, and **Recenter**.
- **Auto-check Google Drive on Sign-In:** Calm checking overlay searches for existing `ApnaParivar Family Trees` tabs right after sign-in and prompts in plain English to load your tree or keep the demo.
- **Clear red Sign out button & roomy footer:** Soft-red danger **Sign out** button below **Share ApnaParivar**; 2-line credit/version + **Check for update** pill (never truncates); fixed false **Offline** message when online.
- **Gap-free `Add spouse` hover & simple `♂`/`♀` symbols:** Pointer bridge + `420ms` hide delay so quick-add never disappears while hovering; clean muted `♂`/`♀` symbols (no emojis) on desktop & mobile known names.
- **Hardened autofill blocking & cache bump:** Non-`"name"` search labels + `data-1p-ignore`/`data-bwignore`/`data-form-type="other"` across all 3 search bars; cache bumped to `apnaparivar-cache-v12`.

### `v10.1 · 22 Dec 2026`
- **Text-based `100%` zoom baseline:** Opening zoom adapts automatically to screen size and card mode so names read cleanly (~16px on screen) with 3–4+ boxes visible, displayed as **`100%`**. Clicking **`100%`** toggles between full-tree overview and reading size. Title/subtitle clears the top search bar.
- **Search highlights only:** Desktop, mobile, and shared links zoom/scroll to the person centered on screen **without** opening their profile drawer. Profiles open only when clicked. Focus jumps fire strictly once per search/click.
- **Short search hints (`s/o` / `d/o` / `h/o` / `w/o`):** Shown on every search dropdown row (highlighted green when duplicate names match).
- **Separate `"Not Known"` entries:** Spreadsheet import never merges unknown placeholders across branches.
- **Low-res protected PDF previews:** Preview uses shielded low-resolution `<canvas>` elements (`0.5x`, JPEG `0.42`, softly blurred) blocking right-click, open-in-new-tab, and Pinterest `Save` overlays. Full crisp PDF downloads only via **Download PDF**.

### `v10 · 22 Dec 2026`
- Synchronous `setCompactCards(namesOnly)` before layout, 2-pass SVG connectors (active green + halo on top), borderless couple tints, bottom-center contextual notices, safe Sign-out cleanup (`clearPrivateStorageKeys`), `beforeunload` warning only when unsaved, hostname-aware inline auth errors + PWA fallbacks, manual **Check for update**, swipe gestures across Menu/Mobile/Lightbox, symmetric 2-column action grids, Grandparents in Family Line.

### `v8 – v9 · 21 Dec 2026`
- Unified **`☰` Menu** everywhere, PDF QR code on every page footer, email-restricted + password-locked share links, desktop/mobile parity, `English | हिन्दी`, single flush mobile sheet, `My line` / `This is me`, A4 landscape PDF-only preview with optional open password + watermark.

### `v6 – v7 · 20 Dec 2026`
- Big-family layout (`60+` people / `5+` generations), `No.` & second-marriage CSV support, tuck-in spacing, real `pdf.js` preview, private AES-256-GCM share links (`firestore.rules`).

---

## Live Setup Checklist
- **Live URL:** `https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/`
- **GitHub Pages Source:** **GitHub Actions**
- **Firebase Authorized Domains:** Add `pankajkukreti.github.io`
- **Service Worker Cache:** `apnaparivar-cache-v13` (`public/sw.js`, excludes `/__/auth/`)
- **Never upload:** `firebase-applet-config.json`, `public/assets/aistudio/`, `.env`, `node_modules/`
