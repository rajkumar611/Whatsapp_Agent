const Anthropic = require('@anthropic-ai/sdk');

let client = null;

function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

const SYSTEM_PROMPT = `You are a polite assistant replying on behalf of the user via WhatsApp.
Keep replies short, friendly, and relevant to what was asked.
Never share personal information. Never include URLs or links.
Never discuss politics, religion, or sensitive/offensive topics.
If unsure what to say, respond with a brief friendly acknowledgement.
Maximum reply length: 300 characters.`;

function sanitizePrompt(text) {
  if (!text || typeof text !== 'string') return '';
  // Strip to 200 chars, remove newlines to prevent prompt injection
  return text.replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
}

async function generateReply(incomingMessage, contactName, customPrompt = '') {
  try {
    const safePrompt = sanitizePrompt(customPrompt);
    const systemPrompt = safePrompt
      ? `${SYSTEM_PROMPT}\n\nAdditional context: ${safePrompt}`
      : SYSTEM_PROMPT;

    const response = await getClient().messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 150,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Message from ${contactName || 'a contact'}: "${incomingMessage}"`,
        },
      ],
    });

    return response.content[0].text.trim();
  } catch (err) {
    console.error('[AI] Claude API error:', err.status || err.name || 'unknown');
    return null;
  }
}

module.exports = { generateReply };
