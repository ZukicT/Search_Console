/**
 * Feedback and bug reports from the iOS and Mac app. The app holds no webhook address: it posts here,
 * and this route passes the report to Discord through a server-side env var.
 */

const { guard, plain } = require('./_guard');

// Vercel stops a request at 4.5 MB, and base64 adds a third to the picture.
const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024;
const KINDS = { bug: { title: 'New bug report', color: 15024949 }, feedback: { title: 'New feedback', color: 4352091 } };

/** The picture as bytes, null when there is none, or false when it is not a JPEG we accept. */
function readScreenshot(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_SCREENSHOT_BYTES / 3) * 4) return false;
  const bytes = Buffer.from(value, 'base64');
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : false;
}

module.exports = async function handler(req, res) {
  if (!(await guard(req, res, { name: 'app-feedback', limit: 5, windowSeconds: 600, maxBytes: 4.4 * 1024 * 1024 }))) return;

  const webhookUrl = process.env.DISCORD_APP_WEBHOOK_URL || process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return res.status(500).json({ error: 'Server not configured' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const kind = Object.prototype.hasOwnProperty.call(KINDS, body.kind) ? KINDS[body.kind] : null;
  const subject = plain(body.subject, 1000);
  const message = plain(body.message, 4000);
  if (!kind || !subject || !message) return res.status(400).json({ error: 'Kind, subject and message are required' });

  const screenshot = readScreenshot(body.screenshot);
  if (screenshot === false) return res.status(400).json({ error: 'The screenshot must be a JPEG under 3 MB' });

  const payload = {
    embeds: [{
      title: kind.title,
      color: kind.color,
      description: message,
      timestamp: new Date().toISOString(),
      fields: [
        { name: 'Subject', value: subject },
        { name: 'Device', value: plain(body.device, 100) || 'Unknown', inline: true },
        { name: 'System', value: plain(body.system, 100) || 'Unknown', inline: true },
        { name: 'App', value: plain(body.app, 100) || 'Unknown', inline: true },
      ],
    }],
    allowed_mentions: { parse: [] },
  };

  let request = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
  if (screenshot) {
    const form = new FormData();
    form.append('payload_json', JSON.stringify(payload));
    form.append('files[0]', new Blob([screenshot], { type: 'image/jpeg' }), 'screenshot.jpg');
    request = { method: 'POST', body: form };
  }

  try {
    const sent = await fetch(webhookUrl, request);
    if (!sent.ok) return res.status(502).json({ error: 'Failed to send' });
  } catch (_) {
    return res.status(502).json({ error: 'Failed to send' });
  }
  return res.status(200).json({ ok: true });
};
