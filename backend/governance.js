const fs = require('fs');
const path = require('path');

const WHITELIST_PATH = path.join(__dirname, 'config/whitelist.json');
const LOGS_DIR = path.join(__dirname, 'logs');
const COUNTERS_PATH = path.join(__dirname, 'data/counters.json');

const WHITELIST_DEFAULT = { personal: [], groups: [], autoReplyEnabled: true, contacts: {} };

const LIMITS = {
  MIN_DELAY_MS: 5000,
  MAX_REPLIES_PER_CONTACT_PER_DAY: 10,
  MAX_MESSAGES_PER_HOUR: 20,
  MAX_MESSAGES_PER_DAY: 50,
  MAX_PERSONAL_CONTACTS: 20,
  MAX_GROUPS: 2,
};

// Validate chatId format — must be digits@c.us, digits@g.us, or digits-digits@g.us
function isValidChatId(chatId) {
  return /^\d+@c\.us$|^\d+-\d+@g\.us$|^\d+@g\.us$/.test(chatId);
}

// ── Counter persistence ───────────────────────────────────────────
function loadCounters() {
  try {
    if (!fs.existsSync(path.join(__dirname, 'data'))) {
      fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
    }
    if (fs.existsSync(COUNTERS_PATH)) {
      return JSON.parse(fs.readFileSync(COUNTERS_PATH, 'utf8'));
    }
  } catch {}
  return {
    hourly: { count: 0, resetAt: Date.now() + 3600000 },
    daily: { count: 0, resetAt: Date.now() + 86400000 },
    perContact: {},
    lastSentAt: 0,
  };
}

function saveCounters() {
  try {
    fs.writeFileSync(COUNTERS_PATH, JSON.stringify(counters, null, 2));
  } catch {}
}

const counters = loadCounters();

function resetIfExpired() {
  const now = Date.now();
  if (now >= counters.hourly.resetAt) {
    counters.hourly = { count: 0, resetAt: now + 3600000 };
  }
  if (now >= counters.daily.resetAt) {
    counters.daily = { count: 0, resetAt: now + 86400000 };
    counters.perContact = {};
  }
}

// ── Whitelist ─────────────────────────────────────────────────────
function loadWhitelist() {
  try {
    return JSON.parse(fs.readFileSync(WHITELIST_PATH, 'utf8'));
  } catch (err) {
    console.error('[GOV] Failed to load whitelist, using safe default:', err.message);
    return { ...WHITELIST_DEFAULT };
  }
}

function saveWhitelist(data) {
  fs.writeFileSync(WHITELIST_PATH, JSON.stringify(data, null, 2));
}

function isWhitelisted(chatId) {
  const wl = loadWhitelist();
  const isPersonal = wl.personal.includes(chatId);
  const isGroup = wl.groups.includes(chatId);
  return { allowed: isPersonal || isGroup, type: isPersonal ? 'personal' : isGroup ? 'group' : null };
}

function canSendMessage(chatId, isAutoReply = false) {
  resetIfExpired();

  const { allowed, type } = isWhitelisted(chatId);
  if (!allowed) {
    log('BLOCKED', chatId, 'Not in whitelist');
    return { ok: false, reason: 'Number/group not in whitelist' };
  }

  const now = Date.now();
  const timeSinceLast = now - counters.lastSentAt;
  if (timeSinceLast < LIMITS.MIN_DELAY_MS) {
    log('BLOCKED', chatId, 'Rate limit: too fast');
    return { ok: false, reason: `Wait ${Math.ceil((LIMITS.MIN_DELAY_MS - timeSinceLast) / 1000)}s before next message` };
  }

  if (counters.hourly.count >= LIMITS.MAX_MESSAGES_PER_HOUR) {
    log('BLOCKED', chatId, 'Hourly limit reached');
    return { ok: false, reason: 'Hourly message limit reached (20/hr)' };
  }

  if (counters.daily.count >= LIMITS.MAX_MESSAGES_PER_DAY) {
    log('BLOCKED', chatId, 'Daily limit reached');
    return { ok: false, reason: 'Daily message limit reached (50/day)' };
  }

  if (isAutoReply) {
    const contactCount = counters.perContact[chatId] || 0;
    if (contactCount >= LIMITS.MAX_REPLIES_PER_CONTACT_PER_DAY) {
      log('BLOCKED', chatId, 'Per-contact daily limit reached');
      return { ok: false, reason: 'Auto-reply limit for this contact reached (10/day)' };
    }
  }

  return { ok: true };
}

function recordSent(chatId, messagePreview, trigger = 'manual') {
  resetIfExpired();
  counters.lastSentAt = Date.now();
  counters.hourly.count++;
  counters.daily.count++;
  if (trigger === 'auto') {
    counters.perContact[chatId] = (counters.perContact[chatId] || 0) + 1;
  }
  saveCounters();
  log('SENT', chatId, `[${trigger}] ${messagePreview.slice(0, 80)}`);
}

function getStats() {
  resetIfExpired();
  return {
    hourly: { used: counters.hourly.count, limit: LIMITS.MAX_MESSAGES_PER_HOUR },
    daily: { used: counters.daily.count, limit: LIMITS.MAX_MESSAGES_PER_DAY },
    perContact: counters.perContact,
    limits: LIMITS,
  };
}

function log(action, chatId, detail) {
  try {
    const entry = `${new Date().toISOString()} | ${action} | ${chatId} | ${detail}\n`;
    const logFile = path.join(LOGS_DIR, `${new Date().toISOString().slice(0, 10)}.log`);
    fs.appendFileSync(logFile, entry);
  } catch {}
}

function addToWhitelist(chatId, type) {
  if (!chatId || (type !== 'personal' && type !== 'group')) {
    return { ok: false, reason: 'Invalid chatId or type' };
  }
  if (!isValidChatId(chatId)) {
    return { ok: false, reason: 'Invalid chat ID format' };
  }
  const wl = loadWhitelist();
  if (type === 'personal') {
    if (wl.personal.length >= LIMITS.MAX_PERSONAL_CONTACTS) {
      return { ok: false, reason: `Max ${LIMITS.MAX_PERSONAL_CONTACTS} personal contacts allowed` };
    }
    if (!wl.personal.includes(chatId)) wl.personal.push(chatId);
  } else {
    if (wl.groups.length >= LIMITS.MAX_GROUPS) {
      return { ok: false, reason: `Max ${LIMITS.MAX_GROUPS} groups allowed` };
    }
    if (!wl.groups.includes(chatId)) wl.groups.push(chatId);
  }
  saveWhitelist(wl);
  return { ok: true };
}

function removeFromWhitelist(chatId) {
  const wl = loadWhitelist();
  wl.personal = wl.personal.filter(n => n !== chatId);
  wl.groups = wl.groups.filter(n => n !== chatId);
  saveWhitelist(wl);
}

function getHumanDelay() {
  return Math.floor(Math.random() * 5000) + 3000;
}

module.exports = {
  canSendMessage,
  recordSent,
  getStats,
  loadWhitelist,
  saveWhitelist,
  addToWhitelist,
  removeFromWhitelist,
  isWhitelisted,
  isValidChatId,
  getHumanDelay,
  log,
  LIMITS,
};
