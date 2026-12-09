const { Markup } = require('telegraf');
const shop = require('../../shop.config');
const config = require('../../config');
const { isHttpsUrl } = require('../../telegram-webapp');
const { showCatalog } = require('./catalog');

const HELP_TEXT = [
  '*Available commands*',
  '',
  '/start — Show the storefront catalog',
  '/app — Open the Telegram Mini App',
  '/menu — Same as /start',
  '/cart — View your cart',
  '/orders — View your past orders',
  '/info — Information (shipping, payment, returns)',
  '/support — Contact support',
  '/help — Show this list',
].join('\n');

async function showHelp(ctx) {
  await ctx.reply(HELP_TEXT, { parse_mode: 'Markdown' });
}

async function showMiniApp(ctx) {
  if (!isHttpsUrl(config.miniApp.url)) {
    return ctx.reply(
      '⚠️ La Mini App nécessite une URL HTTPS (`MINI_APP_URL` ou `WEBHOOK_DOMAIN` dans les variables d’environnement).',
      { parse_mode: 'Markdown' }
    );
  }

  return ctx.reply(
    `🛍️ *${shop.name}*\n\nAppuyez sur le bouton ci-dessous pour ouvrir la Mini App directement dans Telegram :`,
    {
      parse_mode: 'Markdown',
      ...Markup.inlineKeyboard([
        [Markup.button.webApp('📱 Ouvrir la Mini App', config.miniApp.url)],
      ]),
    }
  );
}

function register(bot) {
  // Le point d'entrée redirige vers le catalogue (page 0, toutes catégories)
  bot.start((ctx) => showCatalog(ctx, 0, 'all'));
  bot.command('menu', (ctx) => showCatalog(ctx, 0, 'all'));
  bot.command('app', showMiniApp);
  bot.command('miniapp', showMiniApp);
  
  // Rétrocompatibilité : l'ancien /shop redirige aussi vers le catalogue
  bot.command('shop', (ctx) => showCatalog(ctx, 0, 'all'));
  bot.action('shop', (ctx) => showCatalog(ctx, 0, 'all'));
  
  // Home button action redirige vers le catalogue
  bot.action('home', (ctx) => showCatalog(ctx, 0, 'all'));
  
  bot.command('help', (ctx) => showHelp(ctx));
}

module.exports = { register };
