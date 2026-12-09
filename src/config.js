require('dotenv').config();
const { normalizeMiniAppUrl } = require('./telegram-webapp');

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

const config = {
  botToken: required('BOT_TOKEN'),
  adminId: required('ADMIN_ID'),
  mode: process.env.BOT_MODE || 'polling', // 'polling' | 'webhook'
  webhook: {
    domain: process.env.WEBHOOK_DOMAIN || '',
    path: process.env.WEBHOOK_PATH || '/api/telegram/webhook',
    secret: process.env.WEBHOOK_SECRET || '',
    port: parseInt(process.env.PORT || '3000', 10),
  },
  miniApp: {
    url: normalizeMiniAppUrl(
      process.env.MINI_APP_URL || process.env.WEBHOOK_DOMAIN || ''
    ),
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
