require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const governance = require('./governance');
const { generateReply } = require('./ai');

const ALLOWED_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: ALLOWED_ORIGINS } });

app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json());

// In-memory chat store
const chats = {};
const lidMap = {}; // maps WA @lid/@c.us actual ID → whitelist phone@c.us ID
const pendingReplies = {}; // prevents duplicate auto-replies per chat
const MAX_MESSAGES_PER_CHAT = 200;
let waClient = null;
let connectionStatus = 'disconnected'; // disconnected | qr | connecting | connected
let currentQR = null;

function getOrCreateChat(chatId, name, type) {
  if (!chats[chatId]) {
    chats[chatId] = { id: chatId, name: name || chatId, type, messages: [], unread: 0 };
  }
  return chats[chatId];
}

function pushMessage(chatId, msg) {
  const chat = chats[chatId];
  if (!chat) return;
  chat.messages.push(msg);
  // Cap memory — keep last MAX_MESSAGES_PER_CHAT messages
  if (chat.messages.length > MAX_MESSAGES_PER_CHAT) {
    chat.messages = chat.messages.slice(-MAX_MESSAGES_PER_CHAT);
  }
  if (msg.fromMe === false) chat.unread++;
  io.emit('message', { chatId, message: msg });
  io.emit('chats', Object.values(chats));
}

// ── WhatsApp Client ──────────────────────────────────────────────
function initWhatsApp() {
  if (waClient) return;

  connectionStatus = 'connecting';
  io.emit('status', { status: 'connecting' });

  waClient = new Client({
    authStrategy: new LocalAuth({ dataPath: './session' }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] },
  });

  waClient.on('qr', async (qr) => {
    connectionStatus = 'qr';
    currentQR = await qrcode.toDataURL(qr);
    io.emit('status', { status: 'qr', qr: currentQR });
    console.log('[WA] QR code generated');
  });

  waClient.on('ready', async () => {
    currentQR = null;
    connectionStatus = 'connected';
    const info = waClient.info;
    io.emit('status', { status: 'connected', number: info.wid.user, name: info.pushname });
    console.log('[WA] Connected:', info.wid.user);
    await loadExistingChats();
  });

  waClient.on('authenticated', () => {
    connectionStatus = 'connecting';
    io.emit('status', { status: 'connecting' });
  });

  waClient.on('auth_failure', () => {
    connectionStatus = 'disconnected';
    io.emit('status', { status: 'disconnected', error: 'Auth failed' });
  });

  waClient.on('disconnected', () => {
    connectionStatus = 'disconnected';
    currentQR = null;
    waClient = null;
    io.emit('status', { status: 'disconnected' });
    console.log('[WA] Disconnected');
  });

  async function handleIncoming(msg) {
    if (msg.fromMe) return;
    try {
      const rawId = msg.from;
      const chat = await msg.getChat();
      const contact = await msg.getContact();
      const isGroup = rawId.endsWith('@g.us');

      // Resolve WA internal ID (@lid or alternate) to whitelist phone@c.us ID
      const chatId = lidMap[rawId] || rawId;
      const sendId = rawId; // always send using the actual WA ID

      const name = isGroup ? (chat.name || 'Unknown Group') : (contact.pushname || contact.number || 'Unknown');
      console.log(`[MSG] From ${chatId} (${name}): ${msg.body}`);

    const chatData = getOrCreateChat(chatId, name, isGroup ? 'group' : 'personal');
    if (rawId !== chatId) chatData.waId = rawId; // store @lid for sending

    const message = {
      id: msg.id._serialized,
      body: msg.body,
      fromMe: false,
      timestamp: msg.timestamp * 1000,
      sender: contact.pushname || contact.number,
    };
    pushMessage(chatId, message);

    // Auto-reply logic
    const wl = governance.loadWhitelist();
    if (!wl.autoReplyEnabled) { console.log('[AUTO] Skipped: global auto-reply off'); return; }

    const { allowed } = governance.isWhitelisted(chatId);
    if (!allowed) { console.log(`[AUTO] Skipped: ${chatId} not whitelisted`); return; }

    // Groups: only reply when @mentioned
    if (isGroup) {
      const myNumber = waClient.info.wid.user;
      if (!msg.body.includes(`@${myNumber}`) && !msg.mentionedIds?.includes(`${myNumber}@c.us`)) {
        console.log('[AUTO] Skipped: group message without @mention');
        return;
      }
    }

    const contactConfig = wl.contacts?.[chatId] || {};
    if (contactConfig.autoReply === false) { console.log(`[AUTO] Skipped: auto-reply disabled for ${chatId}`); return; }

    const check = governance.canSendMessage(chatId, true);
    if (!check.ok) {
      console.log(`[GOV] Blocked auto-reply to ${chatId}: ${check.reason}`);
      return;
    }

    if (pendingReplies[chatId]) { console.log(`[AUTO] Skipped: reply already pending for ${chatId}`); return; }

    console.log(`[AUTO] Triggering reply to ${chatId} in 3-8s...`);
    pendingReplies[chatId] = true;
    const delay = governance.getHumanDelay();
    setTimeout(async () => {
      try {
        await chat.sendStateTyping();
        const reply = await generateReply(msg.body, name, contactConfig.customPrompt);
        if (!reply) { console.log('[AUTO] Skipped: Claude returned null'); return; }

        await waClient.sendMessage(sendId, reply);
        governance.recordSent(chatId, reply, 'auto');
        console.log(`[AUTO] Sent reply to ${chatId}: ${reply}`);

        const outMsg = {
          id: Date.now().toString(),
          body: reply,
          fromMe: true,
          timestamp: Date.now(),
          sender: 'You (Auto)',
        };
        pushMessage(chatId, outMsg);
        io.emit('stats', governance.getStats());
      } catch (err) {
        console.error('[WA] Auto-reply failed:', err.message);
      } finally {
        delete pendingReplies[chatId];
      }
    }, delay);
    } catch (err) {
      console.error('[MSG] Handler error:', err.message);
    }
  }

  waClient.on('message', handleIncoming);

  waClient.initialize();
}

async function loadExistingChats() {
  try {
    const allChats = await waClient.getChats();
    for (const chat of allChats) {
      const messages = await chat.fetchMessages({ limit: 30 });
      const chatData = getOrCreateChat(
        chat.id._serialized,
        chat.name,
        chat.isGroup ? 'group' : 'personal'
      );
      chatData.messages = messages.map(m => ({
        id: m.id._serialized,
        body: m.body,
        fromMe: m.fromMe,
        timestamp: m.timestamp * 1000,
        sender: m.fromMe ? 'You' : (m._data?.notifyName || chat.name),
      }));
    }

    // Build lidMap: resolve each whitelisted phone number to its actual WA ID
    const wl = governance.loadWhitelist();
    for (const phoneId of [...wl.personal, ...wl.groups]) {
      try {
        const waChat = await waClient.getChatById(phoneId);
        if (waChat && waChat.id._serialized !== phoneId) {
          lidMap[waChat.id._serialized] = phoneId;
          console.log(`[MAP] ${waChat.id._serialized} → ${phoneId}`);
        }
      } catch {}
      if (!chats[phoneId]) getOrCreateChat(phoneId, phoneId.replace('@c.us', '').replace('@g.us', ''), phoneId.endsWith('@g.us') ? 'group' : 'personal');
    }

    io.emit('chats', Object.values(chats));
  } catch (err) {
    console.error('[WA] Failed to load chats:', err.message);
  }
}

// ── REST API ─────────────────────────────────────────────────────

app.get('/api/status', (req, res) => {
  res.json({ status: connectionStatus });
});

app.post('/api/connect', (req, res) => {
  initWhatsApp();
  res.json({ ok: true });
});

app.post('/api/disconnect', async (req, res) => {
  if (!waClient) return res.json({ ok: true });
  try {
    await waClient.logout();
    waClient = null;
    connectionStatus = 'disconnected';
    io.emit('status', { status: 'disconnected' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/send', async (req, res) => {
  const { chatId, message } = req.body;
  if (!chatId || !message) return res.status(400).json({ ok: false, reason: 'Missing chatId or message' });
  if (!governance.isValidChatId(chatId)) return res.status(400).json({ ok: false, reason: 'Invalid chat ID format' });
  if (typeof message !== 'string' || message.trim().length === 0) return res.status(400).json({ ok: false, reason: 'Empty message' });
  if (!waClient) return res.status(400).json({ ok: false, reason: 'WhatsApp not connected' });

  const check = governance.canSendMessage(chatId, false);
  if (!check.ok) return res.status(429).json({ ok: false, reason: check.reason });

  // Resolve @c.us chatId back to @lid if WA uses that internally
  const waChat = Object.values(chats).find(c => c.id === chatId);
  const sendId = waChat?.waId || chatId;

  try {
    await waClient.sendMessage(sendId, message);
    governance.recordSent(chatId, message, 'manual');

    const outMsg = {
      id: Date.now().toString(),
      body: message,
      fromMe: true,
      timestamp: Date.now(),
      sender: 'You',
    };
    getOrCreateChat(chatId, chatId, chatId.endsWith('@g.us') ? 'group' : 'personal');
    pushMessage(chatId, outMsg);
    io.emit('stats', governance.getStats());
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, reason: err.message });
  }
});

app.get('/api/chats', (req, res) => {
  res.json(Object.values(chats));
});

app.post('/api/refresh-chat/:chatId', async (req, res) => {
  const chatId = decodeURIComponent(req.params.chatId);
  if (!waClient) return res.status(400).json({ ok: false, reason: 'Not connected' });
  try {
    const chat = await waClient.getChatById(chatId);
    const messages = await chat.fetchMessages({ limit: 50 });
    const chatData = getOrCreateChat(chatId, chat.name, chat.isGroup ? 'group' : 'personal');
    chatData.messages = messages.map(m => ({
      id: m.id._serialized,
      body: m.body,
      fromMe: m.fromMe,
      timestamp: m.timestamp * 1000,
      sender: m.fromMe ? 'You' : (m._data?.notifyName || chat.name),
    }));
    io.emit('chats', Object.values(chats));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, reason: err.message });
  }
});

app.get('/api/groups', async (req, res) => {
  if (!waClient) return res.status(400).json({ ok: false, reason: 'WhatsApp not connected' });
  try {
    const allChats = await waClient.getChats();
    const groups = allChats
      .filter(c => c.isGroup)
      .map(c => ({ id: c.id._serialized, name: c.name }));
    res.json(groups);
  } catch (err) {
    res.status(500).json({ ok: false, reason: err.message });
  }
});

app.get('/api/stats', (req, res) => {
  res.json(governance.getStats());
});

app.get('/api/whitelist', (req, res) => {
  res.json(governance.loadWhitelist());
});

app.post('/api/whitelist/add', async (req, res) => {
  const { chatId, type } = req.body;
  const result = governance.addToWhitelist(chatId, type);
  if (result.ok) {
    io.emit('whitelist', governance.loadWhitelist());
    // Always add to sidebar so user can initiate conversation
    getOrCreateChat(chatId, chatId.replace('@c.us', '').replace('@g.us', ''), type);
    if (waClient) {
      try {
        const chat = await waClient.getChatById(chatId);
        if (chat) {
          const messages = await chat.fetchMessages({ limit: 30 });
          const chatData = getOrCreateChat(chatId, chat.name, type);
          chatData.messages = messages.map(m => ({
            id: m.id._serialized,
            body: m.body,
            fromMe: m.fromMe,
            timestamp: m.timestamp * 1000,
            sender: m.fromMe ? 'You' : (m._data?.notifyName || chat.name),
          }));
        }
      } catch (err) {
        console.error('[WA] Failed to load chat for new contact:', err.message);
      }
    }
    io.emit('chats', Object.values(chats));
  }
  res.json(result);
});

app.post('/api/whitelist/remove', (req, res) => {
  const { chatId } = req.body;
  governance.removeFromWhitelist(chatId);
  io.emit('whitelist', governance.loadWhitelist());
  res.json({ ok: true });
});

app.post('/api/whitelist/contact-config', (req, res) => {
  const { chatId, autoReply, customPrompt } = req.body;
  if (!chatId || !governance.isValidChatId(chatId)) return res.status(400).json({ ok: false, reason: 'Invalid chat ID' });
  const wl = governance.loadWhitelist();
  if (!wl.contacts) wl.contacts = {};
  const safePrompt = typeof customPrompt === 'string' ? customPrompt.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : '';
  wl.contacts[chatId] = { autoReply: autoReply !== false, customPrompt: safePrompt };
  governance.saveWhitelist(wl);
  io.emit('whitelist', wl);
  res.json({ ok: true });
});

app.post('/api/whitelist/toggle-global', (req, res) => {
  const wl = governance.loadWhitelist();
  wl.autoReplyEnabled = !wl.autoReplyEnabled;
  governance.saveWhitelist(wl);
  io.emit('whitelist', wl);
  res.json({ ok: true, autoReplyEnabled: wl.autoReplyEnabled });
});

// ── Socket.io ────────────────────────────────────────────────────
io.on('connection', (socket) => {
  const statusPayload = connectionStatus === 'qr' && currentQR
    ? { status: 'qr', qr: currentQR }
    : { status: connectionStatus };
  socket.emit('status', statusPayload);
  socket.emit('chats', Object.values(chats));
  socket.emit('stats', governance.getStats());
  socket.emit('whitelist', governance.loadWhitelist());
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`[Server] Running on http://localhost:${PORT}`));
