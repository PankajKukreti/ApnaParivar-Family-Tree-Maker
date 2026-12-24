# ApnaParivar: Family Tree Maker

> # **TRY IT LIVE — OPEN THE APP**
> # **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

**Current Version:** `v11.0 · 24 Dec 2026`  
**Made by:** Pankaj Kukreti ([GitHub Profile](https://github.com/PankajKukreti/))  
**Cost:** **100% Free** (no ads, no paid APIs, no tracking)

---

### GitHub Repo Description *(paste into GitHub → About → Description)*
> **Free interactive family tree maker for phone and laptop. Build big families easily, search with s/o or h/o hints, back up privately in Google Sheets, share password-locked view-only links, import from Excel, play a family relationship quiz, and download watermarked A4 PDFs.**

### GitHub Repo Website *(paste into GitHub → About → Website)*
> **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**

---

## Create Your Own Family Tree in 3 Easy Steps

1. **Open the live link above** on your phone or laptop — explore the built-in 24-person example family first (try tapping anyone, searching a name, or playing the quick **Quiz** inside **How Related?**).
2. **Start your family:** Tap **Edit** at the top right, then choose **Start Blank Tree** (or open **`☰` Menu → Import spreadsheet** to upload your whole family from Excel/CSV in seconds).
3. **Save & share:** Sign in with Google to save privately inside your own Google Sheet, share a password-locked **view-only link** with relatives, or tap **Download / Print** to save a neat **A4 PDF** with a short memorable password (like `PAN92`).

> **Want to add your own screenshots here?** Create a `docs/screenshots/` folder in your repo, upload phone/laptop pictures (e.g. `home.png`, `mobile.png`, `pdf.png`), and add `![ApnaParivar home](docs/screenshots/home.png)` right below this note.

---

## What's Inside `v11.0`

- **Laptop & Phone Parity:** Interactive dot-grid tree on laptop (`>= 768px`) and a smooth scrolling vertical thread on phone (`< 768px`).
- **Swipe-Down Bottom Sheets Everywhere:** Every mobile sheet (PDF, Notes, Add/Edit Person, Confirm popups, Profile) supports real swipe-down to close.
- **Simple, Memorable PDF Passwords:** **Generate** creates short 5–6 character codes from the person's name + birth year (e.g. `PAN92`, or `PAN26` with the current year) and remembers your last-used code on your own device — while keeping the internal PDF edit-lock strong.
- **Import First, Template Second:** **Upload spreadsheet** sits right at the top, **Download template** below, and **Cancel / Import** share a balanced 50/50 bottom bar.
- **Top-Row Update Check & Clean Language Switch:** Tap **↻ Update** right beside **English | हिन्दी** at the top of the **`☰` Menu**; maker credit and version stay clean at the bottom.
- **Smart Search (`100%` Readable Zoom):** Searching highlights and zooms directly to the person with short hints (`s/o`, `d/o`, `h/o`, `w/o`). Profiles open only when you tap the card.
- **Private Google Sheets & Encrypted Share Links:** Trees auto-check your Google Drive on sign-in, and view-only `?family=` links are locked with AES-256-GCM encryption in your browser before saving online.
- **Interactive Relationship Quiz:** Open **`☰` Menu → Relationship Finder → Quiz** for a fun 1-tap *"Who is X to Y?"* mini-game on any family tree.
- **Automatic 3-Day Festive Touches:** Subtle non-blocking seasonal greetings & particles turn on and off automatically for 3 days around major festivals (day before, festival day, day after — e.g. Dec 24–26 Christmas snow, Dec 31–Jan 2 New Year sparkles, Diwali glow, Holi, Eid, Independence Day). Dismissible anytime with one tap.
- **Simple `♂` / `♀` Symbols:** Cards show clean subtle line symbols beside known names. Currently ApnaParivar includes **Male** and **Female** options by default; feel free to fork and customize if you need more categories.
- **Installable Offline App (PWA):** Searches in your phone's app drawer using the full name **`ApnaParivar: Family Tree Maker`** while keeping **`ApnaParivar`** short under the icon.

---

## Privacy & Safety

- **No secret keys in code:** Zero Gemini/LLM calls, zero paid backends, zero private credentials.
- **Demo data only in this repo:** The built-in example family uses fictional names and generated portraits. Real family data stays only on your device or inside your own private Google Sheet.
- **Do NOT upload these to GitHub:**
  - `firebase-applet-config.json`
  - `public/assets/aistudio/`
  - `node_modules/`
  - `.env`

---

## How to Run Locally or Update GitHub

### Run on your computer
```bash
npm install
npm run dev
```

### Build production files
```bash
npm run build
```

### Publish on GitHub Pages
1. Open **[https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker](https://github.com/PankajKukreti/ApnaParivar-Family-Tree-Maker)**
2. Keep **Settings → Pages → Source** set to **GitHub Actions**.
3. For Google Sign-In on the live site, add your `VITE_FIREBASE_*` keys under **Settings → Secrets and variables → Actions**, and add **`pankajkukreti.github.io`** under **Firebase Console → Authentication → Settings → Authorized domains**.
4. After each push, wait ~1–2 minutes and open:
   **[https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/](https://pankajkukreti.github.io/ApnaParivar-Family-Tree-Maker/)**
5. Confirm the bottom of the **`☰` Menu** shows **`v11.0 · 24 Dec 2026`**.

---

## Documentation Map

| File | Purpose |
| --- | --- |
| **`README.md`** | Big live link, 3-step guide for new families, and setup steps |
| **`RULES.md`** | All product, style, UX, and coding rules (including `v11.0` style guide) |
| **`PROJECT_HANDOFF.md`** | File map and short release history |
| **`DESIGN.md`** | Colors, typography, spacing, and layout tokens |
