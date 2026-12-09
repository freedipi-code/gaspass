const express = require('express');
const path = require('path');
const config = require('./config');
const bot = require('./bot/bot');
const adminRouter = require('./bot/admin.router');
const storefrontRouter = require('./storefront.router');
const { createAdminAuth } = require('./admin-auth');
const { isHttpsUrl } = require('./telegram-webapp');

let httpServer = null;

function setupExpressApp(app) {
  app.set('trust proxy', 1);
  app.locals.bot = bot;
  const adminAuth = createAdminAuth({
    passwordHash: config.adminAuth.passwordHash,
    sessionSecret: config.adminAuth.sessionSecret,
    loginPage: path.join(__dirname, 'public/admin/login.html'),
  });
  // Public storefront & Mini App and its API
  app.use('/api/store', storefrontRouter);
  app.use('/images', express.static(path.join(__dirname, '..', 'images')));
  app.get('/images/:file', (_req, res) => res.sendFile(path.join(__dirname, '..', 'images', 'cana.jpeg')));
  app.get('/miniapp', (_req, res) => res.sendFile(path.join(__dirname, 'public/store/index.html')));
  app.use('/', express.static(path.join(__dirname, 'public/store')));
  // Password-protected admin dashboard and API
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));
  app.get('/admin/login', adminAuth.showLogin);
  app.post('/admin/login', adminAuth.login);
  app.post('/admin/logout', adminAuth.logout);
  app.use('/api/admin', adminAuth.requireApi, adminRouter);
  app.use('/admin', adminAuth.requirePage, express.static(path.join(__dirname, 'public/admin')));
  // Health check
  app.get('/health', (_req, res) => res.json({ ok: true }));
}

async function configureTelegramMiniApp() {
  try {
    await bot.telegram.setMyCommands([
      { command: 'start', description: 'Show the storefront catalog' },
      { command: 'app', description: 'Open the Telegram Mini App' },
      { command: 'cart', description: 'View your cart' },
      { command: 'orders', description: 'View your past orders' },
      { command: 'info', description: 'Shipping, payment & returns info' },
      { command: 'support', description: 'Contact support' },
      { command: 'help', description: 'Show available commands' },
    ]);

    if (isHttpsUrl(config.miniApp.url)) {
      await bot.telegram.setChatMenuButton({
        menuButton: {
          type: 'web_app',
          text: '🛍️ Shop',
          web_app: { url: config.miniApp.url },
        },
      });
      console.log(`📱 Mini App Menu Button configuré : ${config.miniApp.url}`);
    } else {
      console.log('ℹ️  Mini App Menu Button non configuré (MINI_APP_URL ou WEBHOOK_DOMAIN HTTPS requis).');
    }
  } catch (err) {
    console.warn('⚠️  Impossible de configurer le Menu Button Mini App :', err.message);
  }
}

async function startPolling() {
  await bot.telegram.deleteWebhook({ drop_pending_updates: false }).catch(() => {});
  const me = await bot.telegram.getMe();
  console.log(`🤖 Bot lancé en mode POLLING (dev) — @${me.username}`);
  await configureTelegramMiniApp();
  
  // Start Express for admin dashboard in development/polling
  const app = express();
  setupExpressApp(app);
  const port = config.webhook.port || 3000;
  httpServer = app.listen(port, '0.0.0.0', () => {
    console.log(`📊 Admin Dashboard disponible sur http://localhost:${port}/admin`);
  });

  await bot.launch();
}

async function startWebhook() {
  if (!isHttpsUrl(config.webhook.domain)) {
    throw new Error(
      'WEBHOOK_DOMAIN (URL HTTPS valide, ex: https://mon-site.com) est requis en mode BOT_MODE=webhook'
    );
  }
  const app = express();
  const webhookPath = config.webhook.path.startsWith('/')
    ? config.webhook.path
    : `/${config.webhook.path}`;
  const url = config.webhook.domain.replace(/\/$/, '') + webhookPath;
  const me = await bot.telegram.getMe();

  // Parse and validate Telegram payloads before they reach Telegraf. Some
  // hosting probes POST an empty JSON object to the configured webhook URL.
  app.use(webhookPath, express.json({ limit: '1mb' }), (req, res, next) => {
    if (req.method !== 'POST') return res.sendStatus(405);
    const update = req.body;
    const eventTypes = update && typeof update === 'object'
      ? Object.keys(update).filter((key) => key !== 'update_id')
      : [];
    if (!Number.isInteger(update?.update_id) || eventTypes.length === 0) {
      console.warn('[telegram] ignored invalid webhook payload');
      return res.sendStatus(204);
    }
    console.log(`[telegram] webhook accepted update=${update.update_id} event=${eventTypes[0]}`);
    return next();
  });

  setupExpressApp(app);

  // Webhook Telegram avec validation par secret token
  app.use(bot.webhookCallback(webhookPath, {
    secretToken: config.webhook.secret || undefined,
  }));

  await new Promise((resolve) => {
    httpServer = app.listen(config.webhook.port, '0.0.0.0', resolve);
  });

  console.log(`🤖 Bot lancé en mode WEBHOOK sur le port ${config.webhook.port} — @${me.username}`);
  console.log(`   URL configurée : ${url}`);
  console.log(`📊 Admin Dashboard disponible sur /admin`);

  await bot.telegram.setWebhook(url, {
    secret_token: config.webhook.secret || undefined,
    drop_pending_updates: false,
  });

  await configureTelegramMiniApp();
}

function shutdown(signal) {
  try {
    bot.stop(signal);
  } catch (_) {}
  if (httpServer) {
    httpServer.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
}

(async () => {
  try {
    if (config.mode === 'webhook') {
      await startWebhook();
    } else {
      await startPolling();
    }
  } catch (e) {
    console.error('Échec du démarrage du bot :', e);
    process.exit(1);
  }
})();

// Arrêt propre
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
