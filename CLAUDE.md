# WhatsApp AI Agent — Claude Code Guide

## Project Overview

A full-stack WhatsApp AI auto-reply agent. The backend connects to WhatsApp via `whatsapp-web.js` (Puppeteer), uses Claude AI (Anthropic SDK) to generate replies, and exposes a REST + Socket.io API. The frontend is React + Vite + Tailwind.

## Structure

```
backend/
  server.js        # Express + Socket.io + WhatsApp client
  ai.js            # Anthropic SDK — generateReply()
  governance.js    # Rate limiting, whitelist enforcement, logging
  config/
    whitelist.json # Runtime whitelist (personal numbers + groups)
  logs/            # Daily audit logs (auto-created)
  session/         # WhatsApp auth session (auto-created, never commit)
frontend/
  src/
    App.jsx        # Root — connects socket, routes views
    components/    # QRScreen, Sidebar, ChatView, Settings, StatsBar
    hooks/
      useSocket.js # Socket.io hook — status, chats, stats, whitelist
```

## Dev Commands

```bash
# From repo root
npm run backend     # nodemon backend/server.js  (port 3001)
npm run frontend    # vite frontend               (port 3000)
npm run disconnect  # emergency session wipe
```

## Key Dependencies

- `whatsapp-web.js` — WhatsApp Web automation (Puppeteer)
- `@anthropic-ai/sdk` — Claude API (currently claude-haiku-4-5-20251001)
- `socket.io` — real-time frontend updates
- React + Vite + Tailwind — frontend

## Governance Constraints

The full rules are in [GOVERNANCE.md](./GOVERNANCE.md). When making any code change, verify:

- **Whitelist-only**: messages must only go to contacts in `config/whitelist.json`. Never bypass `governance.isWhitelisted()`.
- **Rate limits**: all outgoing messages must pass `governance.canSendMessage()` before sending. Never skip this check.
- **No cold outreach**: AI auto-reply fires only when a whitelisted contact messages first. Never initiate.
- **Groups**: auto-reply only when the agent's number is @mentioned.
- **Kill switch**: disconnect via UI and `npm run disconnect` must always work.
- **AI fallback**: if Claude API is unreachable, skip the reply silently — never fall back to a hardcoded message.
- **Logging**: every sent or blocked message must call `governance.recordSent()` or `governance.log()`.

## Environment

Copy `backend/.env.example` to `backend/.env` and set:
```
ANTHROPIC_API_KEY=sk-ant-...
PORT=3001
```
