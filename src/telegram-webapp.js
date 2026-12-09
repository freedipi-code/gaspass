const crypto = require('crypto');

/**
 * Normalize a Mini App / Webhook URL so it has an explicit protocol and no trailing slash.
 */
function normalizeMiniAppUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Telegram requires HTTPS URLs for Web App / Mini App buttons.
 */
function isHttpsUrl(url) {
  return typeof url === 'string' && /^https:\/\/[^/\s]+/i.test(url) && !isTelegramDeepLink(url);
}

/**
 * Detect t.me / telegram.me deep links so they are never used as server/webhook URLs.
 */
function isTelegramDeepLink(url) {
  return typeof url === 'string' && /^https?:\/\/(t\.me|telegram\.me)\b/i.test(url.trim());
}

/**
 * Pick the first valid public server URL from a list of environment candidates.
 */
function resolvePublicUrl(...candidates) {
  for (const raw of candidates) {
    const normalized = normalizeMiniAppUrl(raw);
    if (normalized && !isTelegramDeepLink(normalized)) {
      return normalized;
    }
  }
  return '';
}

/**
 * Verify Telegram WebApp initData signature using HMAC-SHA256 with BOT_TOKEN.
 * Returns the parsed Telegram user object if valid, or null otherwise.
 */
function verifyTelegramInitData(initData, botToken, maxAgeSeconds = 86400) {
  if (!initData || !botToken || typeof initData !== 'string') return null;

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;

    if (maxAgeSeconds > 0) {
      const authDate = Number(params.get('auth_date'));
      if (!Number.isFinite(authDate) || authDate <= 0) return null;
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (nowSeconds - authDate > maxAgeSeconds) return null;
    }

    const pairs = [];
    for (const [key, value] of params.entries()) {
      if (key === 'hash') continue;
      pairs.push(`${key}=${value}`);
    }
    pairs.sort();
    const dataCheckString = pairs.join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();
    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    const left = Buffer.from(hash, 'hex');
    const right = Buffer.from(expectedHash, 'hex');
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      return null;
    }

    const userRaw = params.get('user');
    if (!userRaw) return null;
    const user = JSON.parse(userRaw);
    if (!user || !user.id) return null;

    return {
      id: String(user.id),
      username: user.username || null,
      fullName: [user.first_name, user.last_name].filter(Boolean).join(' ') || null,
    };
  } catch {
    return null;
  }
}

module.exports = {
  isHttpsUrl,
  isTelegramDeepLink,
  normalizeMiniAppUrl,
  resolvePublicUrl,
  verifyTelegramInitData,
};
