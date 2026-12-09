require('dotenv').config();
const { resolvePublicUrl } = require('./telegram-webapp');

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

const webhookDomain = resolvePublicUrl(
  process.env.WEBHOOK_DOMAIN,
  process.env.RENDER_EXTERNAL_URL,
  process.env.RENDER_EXTERNAL_HOSTNAME,
  process.env.DOKPLOY_DEPLOY_URL,
  process.env.RAILWAY_PUBLIC_DOMAIN,
  process.env.MINI_APP_URL
);

const config = {
  botToken: required('BOT_TOKEN'),
  adminId: required('ADMIN_ID'),
  mode: (process.env.BOT_MODE || 'polling').trim().toLowerCase(), // 'polling' | 'webhook'
  webhook: {
    domain: webhookDomain,
    path: process.env.WEBHOOK_PATH || '/api/telegram/webhook',
    secret: process.env.WEBHOOK_SECRET || '',
    port: parseInt(process.env.PORT || '3000', 10),
  },
  miniApp: {
    url: resolvePublicUrl(process.env.MINI_APP_URL, webhookDomain),
  },
  wallets: {
    btc: process.env.BTC_WALLET || '',
    xmr: process.env.XMR_WALLET || '',
  },
  adminAuth: {
    passwordHash: required('ADMIN_PASSWORD_HASH'),
    sessionSecret: required('ADMIN_SESSION_SECRET'),
  },
};

module.exports = config;
