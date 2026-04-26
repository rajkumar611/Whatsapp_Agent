# WhatsApp AI Agent — Governance Rules

> These rules are the law of this agent. No feature, config change, or code update
> may override them. The agent must enforce all rules at runtime.

---

## 1. Contact Whitelist — Hard Limit

- The agent may ONLY send messages to numbers explicitly listed in `config/whitelist.json`
- Maximum **personal contacts: 20 numbers**
- Maximum **group chats: 2 groups**
- Any message to a number or group NOT in the whitelist must be **silently dropped** and logged
- Whitelist changes require manual update by the user — no dynamic additions at runtime

```json
// config/whitelist.json structure
{
  "personal": ["+91XXXXXXXXXX", "+91XXXXXXXXXX"],
  "groups": ["groupId1@g.us", "groupId2@g.us"]
}
```

---

## 2. Rate Limiting — Anti-Spam Protection

- Minimum **5 second delay** between any two outgoing messages
- Maximum **10 auto-replies per contact per day**
- Maximum **20 total outgoing messages per hour** (across all contacts + groups)
- Maximum **50 total outgoing messages per day**
- If any limit is hit, the agent must **pause and log a warning** — never queue and burst

---

## 3. Human-Like Behavior

- Always simulate **typing indicator** before sending (`client.sendPresenceAvailable()`)
- Add a **random delay of 3–8 seconds** before every auto-reply (mimic human response time)
- Never send **two messages back-to-back** to the same contact within 3 seconds
- Keep auto-reply messages **concise** (under 300 characters recommended)

---

## 4. Messaging Rules — No Cold Outreach to Strangers

- **User-initiated manual messages** via the UI are fully allowed — to whitelisted contacts and groups only
- **AI auto-replies** are triggered only when a whitelisted contact messages first (no unprompted AI outreach)
- The agent must **NEVER auto-initiate** a message to any contact without user action in the UI
- The agent must **never send broadcast messages or forward chains**
- The agent must **never add contacts to groups** programmatically
- Sending to a non-whitelisted number via UI must be **blocked with a clear error**

---

## 5. Group Chat Rules

- Only 2 groups are permitted (see whitelist)
- In groups, auto-reply triggers **only when the agent's number is @mentioned**
- The agent must **never reply to every group message** — that is spam
- The agent must **never tag/mention other group members** in auto-replies

---

## 6. Session & Number Safety

- Only **one active session** allowed at a time
- Session files are stored locally in `session/` — never uploaded or shared
- The agent must support clean **logout** that fully delinks the number
- On logout, session files must be **wiped automatically**
- The user can disconnect at any time via the UI — this must always work

---

## 7. Reporting Risk Mitigation

- Auto-replies must be **polite and relevant** — no promotional, political, or offensive content
- Claude AI prompt must be instructed to keep replies **neutral and helpful**
- Replies must never include **links to external websites** unless user explicitly configures it
- No automated replies containing **media (images/video/audio)** — text only by default

---

## 8. Logging & Audit Trail

- Every outgoing message must be logged: `timestamp | to | message_preview | trigger`
- Every dropped/blocked message must be logged: `timestamp | to | reason`
- Daily summary log: total sent, total blocked, limits hit
- Logs stored in `logs/` directory, rotated weekly
- Logs must **never be deleted automatically** — only manually by user

---

## 9. AI Reply Guardrails

- Claude API system prompt must always include:
  > "You are a polite assistant replying on behalf of the user.
  >  Keep replies short, friendly, and relevant.
  >  Never share personal information. Never include URLs.
  >  Never discuss politics, religion, or sensitive topics."
- If Claude API is unreachable, the agent must **skip auto-reply** (no fallback spam)
- User can define a **per-contact custom prompt** in the config

---

## 10. Kill Switch

- The UI must always show a **prominent Disconnect button**
- A CLI kill command must also be available: `npm run disconnect`
- Disconnecting must: stop all pending replies, logout session, wipe session files
- The agent must also **auto-stop** if daily message limits are exceeded

---

## Governance Enforcement Checklist (on every code change)

- [ ] Does this change respect the whitelist hard limit?
- [ ] Does this change respect rate limits?
- [ ] Does this change risk initiating cold contact?
- [ ] Does this change affect session safety?
- [ ] Is the kill switch still functional?

---

*Last updated: 2026-04-26*
*Owner: rajkumar.novsix@gmail.com*
