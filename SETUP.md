# Setup Guide

## After cloning the repo

These files are excluded from git and must be created manually:

| Missing file | What to do |
|---|---|
| `backend/.env` | Copy from `.env.example` and add your API key |
| `backend/config/whitelist.json` | Copy from `whitelist.example.json` |
| `backend/node_modules/` | Run `npm install` inside `backend/` |
| `frontend/node_modules/` | Run `npm install` inside `frontend/` |
| `backend/session/` | Auto-created when you scan the QR code |
| `backend/logs/` | Auto-created when first message is sent |

---

## Prerequisites
- Node.js 18+
- Google Chrome or Chromium (used by Puppeteer for WhatsApp Web)
- An Anthropic API key — get one at https://console.anthropic.com

---

## Step 1 — Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

---

## Step 2 — Create your .env file

```bash
cd backend
copy .env.example .env        # Windows
# cp .env.example .env        # Mac/Linux
```

Edit `backend/.env`:
```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
PORT=3001
```

---

## Step 3 — Create your whitelist file

```bash
cd backend/config
copy whitelist.example.json whitelist.json        # Windows
# cp whitelist.example.json whitelist.json        # Mac/Linux
```

---

## Step 4 — Start the backend

```bash
cd backend
npm run dev
```

---

## Step 5 — Start the frontend (new terminal)

```bash
cd frontend
npm run dev
```

---

## Step 6 — Connect WhatsApp

Visit **http://localhost:3000**

Click **Connect WhatsApp** → scan the QR code from your phone:
> WhatsApp → Settings → Linked Devices → Link a Device

---

## Step 7 — Add contacts to whitelist

1. Click the **Settings** (gear) icon
2. Add phone numbers in international format e.g. `+919876543210`
3. For groups — use the dropdown to pick from your real WhatsApp groups
4. Click **Save & Close**

---

## Emergency Disconnect

**Via UI:** Click the logout icon in the sidebar

**Via CLI:**
```bash
cd backend
npm run disconnect
```

This wipes your session and fully delinks your WhatsApp number.
