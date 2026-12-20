# ApnaParivar: Family Tree Maker

A calm, free, full-screen interactive family tree maker designed so kids, parents, elders, and families can explore, build, save, and print their family history in seconds.

**Made by:** **Pankaj Kukreti** · `https://github.com/PankajKukreti/`

**GitHub Repo Description:**
`Free interactive family tree maker with a desktop dot-grid canvas, mobile vertical Family Thread view, 3-step Starter Tree Wizard, Google Sheets multi-tab backup, Excel/CSV import, Relationship Finder, and printable PDF/PNG export with QR code.`

**Live GitHub Pages URL:**
- `https://pankajkukreti.github.io/apnaparivar/`

---

## Key Features

- **Desktop Interactive Canvas (`>= 768px`):** Full-screen FigJam-style dot-grid board (`#F7F7F5` in view mode, warmer darker-ivory tint in Edit Mode) with cursor-centered zoom lock, pastel branch cards, grouped couple capsules, rounded downward arrow connectors, and floating pills.
- **Purpose-Built Mobile Family Thread (`< 768px`):** Clean vertical scrolling thread with Instagram-style horizontal generation chips, indented connector lines, spouse quote-cards, bottom-sheet person profiles, and thumb-friendly Edit Mode pills.
- **3-Screen Animated Quick Start Guide:** First-time visitors see three calm photo-illustrated screens one step at a time. Pressing **Skip / Explore** smoothly glides the card into the top-right **Settings** button so users always know where to reopen it.
- **Desktop 3-Step Starter Tree Wizard:** Clicking **Add Family** opens a guided 3-step wizard to start cleanly with 2–3 starter generations instead of deleting 24 example people. Once created, you can add **unlimited generations and branches** anytime with `+`.
- **Example Dummy Family Included:** Ships with 24 fictional example family members and 24 unique locally bundled generated portraits—zero real personal data inside the public repository.
- **Google Sign-In & Private Google Sheets Backup:** Sign in with your own Google account to save/load trees in your own private **`ApnaParivar Family Trees`** Google Sheet (multi-tab support—one tab per family branch). Access tokens stay strictly in memory (never written to `localStorage`).
- **Excel / CSV Import & Download Options:** Upload a family `.csv` spreadsheet at once, export a printable multi-page **PDF** (with circular portraits and tiny scannable QR code), save a **PNG** image for WhatsApp, or save an editable backup copy in **Settings**.
- **Search-to-Add, Relationship Finder & Dates:** Search any name, press `Enter` to add a missing relative directly with duplicate warnings, check plain-English relationships between any two people, and browse upcoming birthdays/anniversaries.
- **Universal Share Button:** One-tap Share using the device share sheet (or safe clipboard copy).

---

## Zero-Bill & Privacy Confirmation (Before Pushing to GitHub)

- **No Paid APIs or Secret Keys:** This project contains **zero** Gemini/LLM API calls, **zero** paid backend APIs, and **zero** private server secrets or credentials.
- **Only Dummy Data in GitHub:** `src/data/sampleFamily.ts` and `src/assets/images/` contain purely fictional demo data and generated portraits. Real family details belong only in your own browser or your own private Google Sheet.
- **About `firebase-applet-config.json`:** Do **not** upload this file to GitHub (it is now listed in `.gitignore` so GitHub Secret Scanning stays clean). The app loads Firebase config from `VITE_FIREBASE_*` environment variables (optional **GitHub Repository Secrets** for Google Sheets sign-in) and still works 100% locally without it.
  - **Recommended extra step:** Restrict that public browser key to your domain (`https://pankajkukreti.github.io/*`) in **Google Cloud Console → APIs & Services → Credentials**, and add your domain under **Firebase Console → Authentication → Settings → Authorized domains**.
- **Environment File Safety:** `.env.example` holds placeholder names only (`MY_GEMINI_API_KEY`, `MY_APP_URL`) with no real secrets. Never commit a `.env` file containing real keys.

---

## Click-by-Click Local Setup & GitHub Publishing Steps

1. **Run Locally (Optional)**
   - Install Node.js (LTS).
   - Open this project folder in your terminal and run:
     ```bash
     npm install
     npm run dev
     ```
2. **Build Production Files**
   - Run:
     ```bash
     npm run build
     ```
   - This creates a fresh `dist/` folder ready for GitHub Pages, Netlify, or Vercel.
3. **Publish Free on GitHub Pages Only (No Vercel / Netlify / Organization Needed)**
   - Create a normal personal repository (e.g., `apnaparivar`) at `https://github.com/PankajKukreti/`.
   - Upload all project files (`src/`, `public/`, `.github/workflows/deploy.yml`, `index.html`, `package.json`, `vite.config.ts`, `tsconfig.json`, `metadata.json`, `README.md`, `RULES.md`, `DESIGN.md`, `PROJECT_HANDOFF.md`)—skip `node_modules/`, `.aistudio/`, `.env`, and `firebase-applet-config.json`.
   - In GitHub, open **Settings → Pages → Build and deployment → Source** and pick **GitHub Actions**.
   - *(Optional for Google Sheets sign-in on your live link):* Add `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID` under **Settings → Secrets and variables → Actions**.
   - Wait ~1 minute—your live link will be ready at **`https://pankajkukreti.github.io/apnaparivar/`**.
4. **Verify After Publishing**
   - Open your live link on both desktop and phone.
   - Check the 3-screen Quick Start guide, test the desktop **Add Family** 3-step wizard, confirm **Undo** works, test **Share**, and verify **Google Sheets** sign-in on your authorized domain.
