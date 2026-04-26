# Setup Guide

## Prerequisites
- Node.js 18+ installed
- An Anthropic API key (get one at console.anthropic.com)

## Step 1 — Install dependencies

```bash
cd C:\Users\QBE\whatsapp-agent\backend
npm install

cd C:\Users\QBE\whatsapp-agent\frontend
npm install
```

## Step 2 — Add your API key

```bash
cd C:\Users\QBE\whatsapp-agent\backend
copy .env.example .env
```

Edit `.env` and paste your Anthropic API key:
```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
PORT=3001
```

## Step 3 — Start the backend

```bash
cd C:\Users\QBE\whatsapp-agent\backend
npm run dev
```

## Step 4 — Start the frontend (new terminal)

```bash
cd C:\Users\QBE\whatsapp-agent\frontend
npm run dev
```

## Step 5 — Open the UI

Visit: http://localhost:3000

Click **Connect WhatsApp**, then scan the QR code from your phone:
- WhatsApp → Settings → Linked Devices → Link a Device

## Step 6 — Add your contacts

1. Click the **Settings** icon (gear) in the top-left
2. Add phone numbers to the whitelist (e.g. `+919876543210`)
3. Add group IDs if needed (find group ID from WhatsApp Web URL)
4. Toggle auto-reply per contact as desired

---

## Emergency Disconnect

**Via UI:** Click the logout icon in the sidebar header

**Via CLI:**
```bash
cd C:\Users\QBE\whatsapp-agent\backend
npm run disconnect
```

This wipes your session and fully delinks your number.

---

## Finding WhatsApp Group IDs

1. Open WhatsApp Web (web.whatsapp.com) in a browser
2. Open the group
3. Copy the ID from the URL — it looks like `120363XXXXXXXXXX@g.us`
4. Paste that into Settings → Add to Whitelist (Group)
