# RULES.md — Engineering & Product Rulebook

This document governs **`ApnaParivar: Family Tree Maker`** (by **Pankaj Kukreti** — `https://github.com/PankajKukreti/`). All master rules and established product decisions below must be preserved strictly.

---

## Core Engineering Rules

1. **Simple & No Unrequested Extras:** Choose the easiest reliable option that works. Do not add unrequested icons, decorative clutter, or chatbots.
2. **Readable in 10 Seconds:** Clean plain-language English everywhere (no technical jargon like `JSON`, `localStorage`, `Master`, `Guest` in visible UI).
3. **Zero Repeated Controls:** Never duplicate status labels or buttons across the screen. Single top-right **Edit Mode (Pencil)** ↔ **Done Editing (Check)** toggle; top-left shows `ApnaParivar | N people` (or selected person).
4. **Smooth, Accessible Motion:** Respect `prefers-reduced-motion`; comfortable mobile tap targets (`>= 44px`); clear keyboard focus rings; `Tab` / `Enter` / `Esc` / `Ctrl+Z` / `Ctrl+Y` support disabled while typing.
5. **Zero Paid APIs & Zero Secret Leaks:**
   - **Never** add private API keys, service secrets, webhooks, or paid LLM API calls.
   - Keep only fictional example data in the public repository.
   - Keep Google OAuth access tokens **strictly in memory** (never persisted to `localStorage` or `sessionStorage`).
6. **Reversible Destructive Actions & Safe Persistence:**
   - Keep internal `STORAGE_KEYS` (`family_tree_v1_*`) stable so existing saved browser trees never break.
   - Always support **Undo** when clearing, importing, creating a starter tree, or deleting a person.
   - Confirm before overwriting backups or replacing the tree.
7. **Safe PWA Updates & Clean Assets:** Never auto-reload mid-edit; clean stale hashed bundles when copying builds into `docs/assets/`.

---

## Product Decisions (`ApnaParivar`)

- **Brand & Maker Credit:** `ApnaParivar: Family Tree Maker` — clean wordmark only (no unrequested tree icon beside the logo). Made by **Pankaj Kukreti** (`https://github.com/PankajKukreti/`).
- **Desktop vs. Mobile Separation:**
  - **Desktop (`>= 768px`):** Full-screen dot-grid canvas (`TreeCanvas`), floating pills, bottom tool dock, side drawer (`MemberDrawer`), and the **3-step Starter Tree Wizard** (`StarterTreeWizardModal`).
  - **Mobile (`< 768px`):** Dedicated vertical **Family Thread** feed (`MobileTreeView`) with horizontal generation chips, indented connector lines, spouse quote-cards, bottom-sheet profile drawer, and thumb-friendly Edit Mode pills.
- **Onboarding Flow:**
  - First-time visitors see the **3-screen photo-illustrated Quick Start** (`QuickStartModal`) one concise step at a time.
  - **Skip / Explore / ×** smoothly glides the card into the top-right **Settings** button so users immediately see where it lives.
  - **Add Family** fades out cleanly (no glide to Settings) and opens the desktop **3-step Starter Tree Wizard** (starting with 2–3 starter generations; users can add unlimited generations afterward).
- **Dummy Sample Data Only:** `SAMPLE_FAMILY_DATA` includes 24 fictional family members with 24 unique locally bundled generated portraits in `src/assets/images/`.
- **Exports & Backup:**
  - Top **Download** button opens `DownloadConfirmModal` (**Download PDF** primary with circular portraits & scannable QR code + **Save as Image (PNG)**).
  - Editable JSON backup sits cleanly under **Settings → Save Backup Copy** with inline confirmation.
  - Real private cloud sync uses **Google Sign-In + user-owned Google Sheets** (`ApnaParivar Family Trees` multi-tab workbook, least-privilege `drive.file` + `spreadsheets` scopes).
- **Discovery & Family Utilities:**
  - Search bar supports **Search-to-Add** (`+ Add “[Name]”` when not found, duplicate close-match warning, `"How connected?"` dropdown, zoom-to-card + Undo).
  - **Family Tools Modal** offers plain-English **Relationship Finder** and **Birthdays & Dates**.
- **Public Metadata & SEO:** `index.html` and `metadata.json` carry matching title, description, OpenGraph, Twitter Card, and Schema.org `WebApplication` + `FAQPage` JSON-LD. (`metadata.json` retains platform-required `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` declaration, while zero Gemini API calls exist in app code.)
