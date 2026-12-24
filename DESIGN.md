# DESIGN.md — Visual & Layout System (`ApnaParivar`)

> **Live App:** **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**  
> **Current Version:** `v10.1 · 22 Dec 2026`

## Aesthetic Direction
**Airy Heritage Canvas** — calm, warm, easy to read in 10 seconds on both laptop and phone. Plain everyday English everywhere.

## Color Tokens
- **Canvas background:** `#F7F7F5` (View mode), `#EFECE5` (Edit Mode warm tint) with subtle dot grid (`24px` spacing).
- **Cards & floating pills:** `#FFFFFF` with `#E5E5E0` hairline border.
- **Ink:** Primary `#1C1917`, muted `#57544F` / `#66635E`.
- **Primary accent (Forest Green):** `#14532D` (hover `#166534`, active path lines with `#F7F7F5` halo, primary buttons).
- **Soft highlight:** `#FFFDF5` with `#E5C97B` border (optional PDF password box).
- **Danger:** `#991B1B` on `#FEF2F2` with `#FECACA` border.
- **Branch themes:** Root = Gold, Married-in = Warm Sand, Branches = soft Blue, Green, Peach, Lavender, Sky.

## Typography
- **Wordmark & Titles:** `Fraunces` (`font-display`) — clean wordmark only (no extra icon).
- **UI, Cards & Details:** `Plus Jakarta Sans` (`font-sans`), with `tabular-nums` for counts, zoom %, and dates.

## Sizing, Grids & Motion
- **Tap targets:** Primary buttons `44–46px`, compact toolbar pills `44px` outer height (`36px` inner buttons).
- **Radii:** Modals `rounded-3xl`, drawers/cards `rounded-2xl`, buttons/inputs `rounded-xl` (floating pills `rounded-full`).
- **Action grids:** Always symmetric **2-column (`grid-cols-2`)** on both desktop and mobile.
- **Motion:** Smooth `ease-in-out` (`260ms–500ms`), instant follow-finger/cursor while dragging or zooming, respects `prefers-reduced-motion`.

## Desktop Layout (`>= 768px`)
- **Top-Left Pill:** `☰` Menu (opens floating rounded card below pill) + `ApnaParivar` + single `N people` count.
- **Top-Center Pill:** Search with live dropdown showing **`s/o` / `d/o` / `h/o` / `w/o`** hints. Search highlights only (no surprise drawer).
- **Top-Right Pill:** `Install app` (when available), `Download / Print`, and single **`Edit Mode` ↔ `Done Editing`** toggle.
- **Bottom-Left:** Share with friends pill.
- **Bottom-Center:** Contextual notices (above dock) + `Recenter` + `Only This Line` (when selected) + `Undo` / `Redo` (in Edit Mode).
- **Bottom-Right:** `With photos | Names only` quick switch + zoom bar (`–` **`100%`** `+`, where `100%` is always comfortable readable text size). Edit-Mode-only `Chart prepared for` box sits cleanly above.
- **Right Drawer (`MemberDrawer`):** Opens only when a card is clicked. Shows Family Line (with Grandparents above Parents), photos (swipe lightbox), and symmetric 2-column actions.

## Mobile Layout (`< 768px`)
- **Dedicated `MobileTreeView`** vertical Family Thread feed with edge-swipe right to open `☰` Menu.
- Horizontal generation chips (sticky while scrolling), `My line / Everyone` switch when **This is me** is pinned.
- **Unified flush bottom sheet (`MemberDrawer`)** with `peek` and `full` swipe heights.
- Floating bottom bar auto-hides while scrolling down or typing in Search.

## PDF Preview & Export
- Single **A4 landscape PDF** flow (`PrintPreviewModal`) with optional password lock box highlighted **above** **Download PDF**.
- On-screen preview uses **low-resolution protected `<canvas>` pages** (no right-click, open-in-new-tab, or Pinterest `Save` overlays). Sharp high-resolution PDF is served only when clicking **Download PDF**.
- Every PDF page footer carries a small QR code + live app link; final promo page carries a large QR code.
