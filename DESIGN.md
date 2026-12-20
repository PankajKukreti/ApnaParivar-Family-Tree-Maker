# DESIGN.md — Visual & Interaction System (`ApnaParivar`)

## Aesthetic Direction
**Airy Heritage Canvas** — calm, warm, zero-learning-curve design readable in under 10 seconds across desktop boards and mobile phones.

## Color Tokens
- **Desktop Canvas Surfaces:**
  - View mode dot-grid: `#F7F7F5` with `#D4D4CE` dots (`24px` spacing)
  - Edit mode warmer darker-ivory dot-grid: `.dot-canvas-edit` tint so users instantly feel when editing is active
  - Floating pills, drawers, and modals: frosted `#FFFFFF` with `#E5E5E0` hairline borders
- **Ink & Accents:**
  - Primary ink: `#1C1917`
  - Secondary muted text: `#66635E`
  - Primary forest green accent: `#14532D` (active path, primary actions, Edit Mode toggle, `SELF` print highlight)
  - Soft forest highlight: `#EAF3EE` / `#ECFDF5`
- **Pastel Branch Themes:**
  - Root founders: **Gold** (`#FBE082` / `#E5BE42`)
  - Married-in spouses: **Warm Sand** (`#EDEAE2` / `#D8D3C7`)
  - Descendant branches: **Blue**, **Green**, **Peach**, **Lavender**, **Sky**

## Typography
- **Display & Wordmark:** `Fraunces` (`ApnaParivar` clean wordmark with zero extra icon, headings, editable family title ribbon).
- **UI, Cards & Controls:** `Plus Jakarta Sans` (`tabular-nums` on counts, zoom %, and years).

## Desktop Layout (`>= 768px`)
- **Top-Left Pill (`44px`):** Clean `ApnaParivar` wordmark + quiet `N people` count (or selected person title with clear `×`).
- **Top-Center Search Pill (`44px`):** Always visible with portrait results and `Enter` jump / **Search-to-Add**.
- **Top-Right Pill (`44px`):** Single **`Edit Mode` (Pencil)** ↔ **`Done Editing` (Check)** toggle, **Download** trigger, and **Settings** gear menu (with `.settings-landing-pulse` highlight after Quick Start glides into it).
- **Bottom-Center Floating Dock:** `Select`, `Recenter`, `Hand`, contextual `Only This Line`, and `Undo`/`Redo` (in Edit Mode).
- **Bottom-Left Credit Pill:** `Love this? Made by Pankaj Kukreti` + one-tap **Share** pill.
- **Right-Side Profile Drawer (`MemberDrawer`):** Full story, photos, relation tags, and Edit Mode quick-add actions.

## Mobile Layout (`< 768px`)
- Dedicated **`MobileTreeView`** vertical Family Thread feed:
  - Horizontal scrollable Instagram-style generation chips (`.no-scrollbar`)
  - Indented thread connector lines between parents and children
  - Quote-card style spouse grouping
  - Bottom-sheet `MemberDrawer` for comfortable thumb reading
  - Compact Edit Mode pills (`+ Parents`, `+ Spouse`, `+ Add Child`) and Share action

## Onboarding & Guided Modals
- **`QuickStartModal`:** 3 separate photo-illustrated story screens (1 concise sentence each, progress dots, animated SVG family roots on Step 1). **Skip / Explore** smoothly glides into the top-right **Settings** button; **Add Family** fades straight into the desktop Starter Wizard.
- **`StarterTreeWizardModal` (Desktop-focused):** Calm 3-step setup (`Top elders` → `1–4 children` → `Optional spouse & first grandchild`) creating 2–3 starter generations ready for unlimited expansion.
- **`GoogleSheetsModal`:** Official-style Sign in with Google, animated roots graphic, tab switcher, `+ New Tab`, and explicit confirmation prompts before saving or overwriting.
- **`DownloadConfirmModal`:** Asks before downloading (**Download PDF** primary + **Save as Image (PNG)**).

## Print / PDF & PNG Export
- **PDF (`pdfExport.ts` + `PrintView.tsx`):** Toner-friendly A4 landscape multi-page layout with circular portraits (vector silhouette fallback) and tiny scannable **QR code** in footer credited to **Pankaj Kukreti**.
- **PNG (`pngExport.ts`):** Crisp shareable image sized nicely for WhatsApp and family group chats.
