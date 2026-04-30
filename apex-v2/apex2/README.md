# Apex v2 — Health & Habit Tracker

## Deploy to Netlify (free, 5 minutes)

### Step 1 — Upload to GitHub
1. Create a new GitHub repo (e.g. `apex-v2`)
2. Upload all files maintaining the folder structure
3. Commit

### Step 2 — Deploy on Netlify
1. Go to **netlify.com** → Sign up free with GitHub
2. Click **"Add new site" → "Import an existing project"**
3. Connect GitHub → select your repo
4. Build settings: leave everything blank (no build command, publish = `.`)
5. Click **Deploy site**
6. Your app is live at `https://random-name.netlify.app`

### Step 3 — Add your Anthropic API key
This is what powers AI food logging:
1. In Netlify dashboard → **Site settings → Environment variables**
2. Add variable: `ANTHROPIC_API_KEY` = your key from console.anthropic.com
3. Redeploy (Deploys tab → Trigger deploy)

### Step 4 — Install on iPhone
1. Open Safari → go to your Netlify URL
2. Share button → "Add to Home Screen"
3. Done!

## File structure
```
apex-v2/
├── index.html
├── manifest.json
├── sw.js
├── netlify.toml
├── css/style.css
├── js/
│   ├── app.js       Main app
│   ├── store.js     Data layer
│   └── tdee.js      TDEE calculator
└── netlify/
    └── functions/
        └── ai.js    AI proxy (serverless)
```

## Features
- Login/signup with optional PIN
- TDEE-calculated nutrition goals from your profile
- AI food logging (describe meals in plain text)
- Donut chart: calories, protein, fat
- Water goal auto-calculated from bodyweight
- Fully customizable habits (daily or weekly with day picker)
- Progress charts
- Unit switching (imperial ↔ metric) — labels update everywhere
- PWA: installs on iPhone like a native app
- Offline support via service worker
