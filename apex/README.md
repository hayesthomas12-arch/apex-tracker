# Apex — Personal Health & Habit Tracker

A dark-mode PWA for tracking diet, macros, sleep, water, weight, and habits. Uses AI to log food from plain descriptions. Syncs to GitHub Gist for free.

---

## 🚀 Deploy to GitHub Pages (free)

### Step 1 — Push to GitHub
1. Create a new GitHub repo (e.g. `apex-tracker`)
2. Upload all files from this folder to the repo root
3. Go to **Settings → Pages → Source: Deploy from branch → main → / (root)**
4. Your app will be live at `https://yourusername.github.io/apex-tracker`

### Step 2 — Install on iPhone
1. Open Safari and go to your GitHub Pages URL
2. Tap the **Share button** (box with arrow)
3. Tap **"Add to Home Screen"**
4. Done — Apex lives on your home screen like a native app

---

## ☁️ GitHub Gist Sync Setup

Apex saves data locally by default. To sync across devices:

1. Go to [github.com/settings/tokens](https://github.com/settings/tokens)
2. Click **Generate new token (classic)**
3. Give it a name (e.g. "Apex Sync")
4. Check the **gist** scope only
5. Generate and copy the token
6. Open Apex → Settings → paste token → tap "Push to GitHub"
7. The Gist ID is auto-saved — pull on any other device with the same token

---

## 🤖 AI Food Logging

Apex uses Claude AI to parse food descriptions into macros.
- Type naturally: `"2 scrambled eggs, toast with butter, and a coffee with oat milk"`
- It returns calories, protein, fat, carbs, fiber, sugar, and sodium
- Confidence indicator (high/medium/low) shown in diary

**Note:** The AI calls go through the Anthropic API. This app is intended to be hosted via Claude's artifact system which handles the API key automatically.

---

## 📱 Features

| Feature | Details |
|---|---|
| **AI food log** | Describe meals in plain English |
| **Macro tracking** | Protein, fat, carbs, fiber, sugar, sodium |
| **Water tracker** | Tap cups to log, customizable goal |
| **Sleep log** | Quick entry, goal tracking |
| **Weight tracking** | Daily log, trend chart |
| **Step counter** | Manual entry |
| **Habit streaks** | Daily check-in, streak counter, best streak |
| **Progress page** | 7-day calorie chart, weekly stats |
| **AI weekly report** | Claude analyzes your week and gives tips |
| **GitHub sync** | Free, private Gist storage |
| **Units** | Imperial (default) or metric |
| **Notifications** | Daily reminder at custom time |
| **Offline** | Service worker caches the app |

---

## 🏗 File Structure

```
apex/
├── index.html          Main app shell
├── manifest.json       PWA manifest
├── sw.js               Service worker (offline + notifications)
├── css/
│   └── style.css       Dark theme styles
├── js/
│   ├── app.js          Main app logic & all page renders
│   ├── store.js        Data model & localStorage
│   ├── ai.js           Anthropic API calls (food parse, weekly report)
│   └── github.js       GitHub Gist sync
├── icon-192.png        App icon (add your own)
├── icon-512.png        App icon (add your own)
└── README.md           This file
```

---

## 🎨 Icons

You need to add two PNG icons:
- `icon-192.png` — 192×192px
- `icon-512.png` — 512×512px

Use any image editor or [favicon.io](https://favicon.io) to generate them.

---

## 📝 Habits

Default habits are: water goal, exercise, vitamins, sleep on time.
To add/edit habits, modify `DEFAULT_HABITS` in `js/store.js` — a settings UI for habits is planned in v2.
